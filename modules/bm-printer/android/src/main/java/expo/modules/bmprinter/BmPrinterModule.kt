package expo.modules.bmprinter

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.BluetoothSocket
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanResult
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.IOException
import java.util.UUID

class PrinterException(message: String) : CodedException("ERR_PRINTER", message, null)

/**
 * Bluetooth receipt printing for BilloMind: raw ESC/POS bytes to a Classic (SPP) printer,
 * the usual kind of 58/80 mm printer, or to a BLE printer.
 */
@SuppressLint("MissingPermission") // permissions are asked from JavaScript before any call
class BmPrinterModule : Module() {
  private val spp: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
  private val main = Handler(Looper.getMainLooper())

  private val context: Context
    get() = appContext.reactContext ?: throw PrinterException("The app is not ready yet.")

  private val adapter: BluetoothAdapter
    get() = (context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter
      ?: throw PrinterException("This phone has no Bluetooth.")

  override fun definition() = ModuleDefinition {
    Name("BmPrinter")

    AsyncFunction("isEnabled") {
      try { adapter.isEnabled } catch (e: SecurityException) { throw PrinterException("Allow Bluetooth for BilloMind in the phone's settings.") }
    }

    AsyncFunction("pairedDevices") {
      try {
        adapter.bondedDevices.orEmpty().map {
          mapOf(
            "name" to (it.name ?: it.address),
            "address" to it.address,
            "kind" to if (it.type == BluetoothDevice.DEVICE_TYPE_LE) "ble" else "classic"
          )
        }
      } catch (e: SecurityException) {
        throw PrinterException("Allow Bluetooth for BilloMind in the phone's settings.")
      }
    }

    AsyncFunction("scanBle") { timeoutMs: Int, promise: Promise ->
      val scanner = adapter.bluetoothLeScanner ?: throw PrinterException("Turn on Bluetooth first.")
      val found = LinkedHashMap<String, Map<String, Any?>>()
      val callback = object : ScanCallback() {
        override fun onScanResult(callbackType: Int, result: ScanResult) {
          val d = result.device
          val name = result.scanRecord?.deviceName ?: d.name ?: return
          found[d.address] = mapOf("name" to name, "address" to d.address, "kind" to "ble", "rssi" to result.rssi)
        }
      }
      try {
        scanner.startScan(callback)
      } catch (e: SecurityException) {
        throw PrinterException("Allow nearby devices for BilloMind in the phone's settings.")
      }
      main.postDelayed({
        try { scanner.stopScan(callback) } catch (_: Exception) {}
        promise.resolve(found.values.toList())
      }, timeoutMs.coerceIn(1000, 20000).toLong())
    }

    AsyncFunction("printClassic") { address: String, base64: String ->
      val bytes = Base64.decode(base64, Base64.DEFAULT)
      val device = try { adapter.getRemoteDevice(address) } catch (e: IllegalArgumentException) { throw PrinterException("Unknown printer address.") }
      var socket: BluetoothSocket? = null
      try {
        try { adapter.cancelDiscovery() } catch (_: SecurityException) {}
        socket = device.createRfcommSocketToServiceRecord(spp)
        try {
          socket.connect()
        } catch (first: IOException) {
          // Some cheap printers only accept an insecure connection.
          try { socket.close() } catch (_: IOException) {}
          socket = device.createInsecureRfcommSocketToServiceRecord(spp)
          socket.connect()
        }
        val out = socket!!.outputStream
        var i = 0
        while (i < bytes.size) {
          val end = minOf(i + 512, bytes.size)
          out.write(bytes, i, end - i)
          out.flush()
          i = end
          Thread.sleep(20) // let the printer's small buffer keep up
        }
        Thread.sleep(300)
      } catch (e: SecurityException) {
        throw PrinterException("Allow Bluetooth for BilloMind in the phone's settings.")
      } catch (e: IOException) {
        throw PrinterException("Could not reach the printer. Switch it on, keep it near the phone, and pair it in Bluetooth settings.")
      } finally {
        try { socket?.close() } catch (_: IOException) {}
      }
    }

    AsyncFunction("printBle") { address: String, base64: String, promise: Promise ->
      val bytes = Base64.decode(base64, Base64.DEFAULT)
      val device = try { adapter.getRemoteDevice(address) } catch (e: IllegalArgumentException) { throw PrinterException("Unknown printer address.") }
      BleJob(context, device, bytes, promise, main).start()
    }
  }
}

/** One BLE print: connect, find a writable characteristic, write in chunks, disconnect. */
@SuppressLint("MissingPermission")
private class BleJob(
  private val context: Context,
  private val device: BluetoothDevice,
  private val data: ByteArray,
  private val promise: Promise,
  private val main: Handler
) : BluetoothGattCallback() {
  // Services most BLE receipt printers use; any writable characteristic is tried after these.
  private val preferred = listOf("000018f0", "0000ff00", "0000fee7", "49535343", "e7810a71")
  private var gatt: BluetoothGatt? = null
  private var target: BluetoothGattCharacteristic? = null
  private var chunk = 20
  private var offset = 0
  private var done = false
  private val timeout = Runnable { finish("The printer did not answer. Switch it on and try again.") }

  fun start() {
    main.postDelayed(timeout, 20000)
    gatt = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      device.connectGatt(context, false, this, BluetoothDevice.TRANSPORT_LE)
    } else {
      device.connectGatt(context, false, this)
    }
  }

  override fun onConnectionStateChange(g: BluetoothGatt, status: Int, newState: Int) {
    if (newState == BluetoothProfile.STATE_CONNECTED) {
      if (!g.requestMtu(185)) g.discoverServices()
    } else if (newState == BluetoothProfile.STATE_DISCONNECTED && !done) {
      finish("The printer disconnected.")
    }
  }

  override fun onMtuChanged(g: BluetoothGatt, mtu: Int, status: Int) {
    if (status == BluetoothGatt.GATT_SUCCESS) chunk = (mtu - 3).coerceIn(20, 180)
    g.discoverServices()
  }

  override fun onServicesDiscovered(g: BluetoothGatt, status: Int) {
    val writable = g.services.flatMap { s -> s.characteristics.map { s.uuid.toString() to it } }
      .filter { (_, c) -> c.properties and (BluetoothGattCharacteristic.PROPERTY_WRITE or BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0 }
    target = (writable.firstOrNull { (s, _) -> preferred.any { s.startsWith(it) } } ?: writable.firstOrNull())?.second
    if (target == null) finish("This Bluetooth device is not a printer BilloMind can use.") else writeNext(g)
  }

  override fun onCharacteristicWrite(g: BluetoothGatt, c: BluetoothGattCharacteristic, status: Int) {
    if (status != BluetoothGatt.GATT_SUCCESS) finish("Printing failed (error $status).") else writeNext(g)
  }

  @Suppress("DEPRECATION")
  private fun writeNext(g: BluetoothGatt) {
    val c = target ?: return
    if (offset >= data.size) {
      main.postDelayed({ finish(null) }, 400)
      return
    }
    val end = minOf(offset + chunk, data.size)
    val part = data.copyOfRange(offset, end)
    offset = end
    val noResponse = c.properties and BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE != 0
    val type = if (noResponse) BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE else BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
    val ok = if (Build.VERSION.SDK_INT >= 33) {
      g.writeCharacteristic(c, part, type) == BluetoothGatt.GATT_SUCCESS
    } else {
      c.writeType = type
      c.value = part
      g.writeCharacteristic(c)
    }
    if (!ok) {
      finish("Printing failed while sending.")
    } else if (noResponse) {
      // No write callback for "without response": pace the chunks ourselves.
      main.postDelayed({ writeNext(g) }, 15)
    }
  }

  private fun finish(error: String?) {
    if (done) return
    done = true
    main.removeCallbacks(timeout)
    try { gatt?.disconnect(); gatt?.close() } catch (_: Exception) {}
    if (error == null) promise.resolve(null) else promise.reject(PrinterException(error))
  }
}
