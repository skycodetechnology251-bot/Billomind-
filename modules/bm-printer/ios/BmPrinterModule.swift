import CoreBluetooth
import ExpoModulesCore

internal final class PrinterException: GenericException<String>, @unchecked Sendable {
  override var reason: String { param }
}

/**
 * Bluetooth receipt printing for BilloMind on iOS: BLE printers only
 * (iPhones cannot talk to Classic "SPP" printers without Apple's MFi programme).
 */
public class BmPrinterModule: Module {
  private lazy var ble = BleCentral()

  public func definition() -> ModuleDefinition {
    Name("BmPrinter")

    AsyncFunction("isEnabled") { (promise: Promise) in
      self.ble.whenReady { state in promise.resolve(state == .poweredOn) }
    }

    AsyncFunction("pairedDevices") { () -> [[String: Any]] in
      return []
    }

    AsyncFunction("scanBle") { (timeoutMs: Int, promise: Promise) in
      self.ble.scan(timeout: Double(max(1000, min(timeoutMs, 20000))) / 1000.0) { result in
        switch result {
        case .success(let list): promise.resolve(list)
        case .failure(let message): promise.reject(PrinterException(message))
        }
      }
    }

    AsyncFunction("printClassic") { (_: String, _: String, promise: Promise) in
      promise.reject(PrinterException("iPhone can print only to Bluetooth LE printers. Pick a BLE printer."))
    }

    AsyncFunction("printBle") { (address: String, base64: String, promise: Promise) in
      guard let data = Data(base64Encoded: base64) else {
        promise.reject(PrinterException("Nothing to print."))
        return
      }
      self.ble.print(identifier: address, data: data) { error in
        if let error = error { promise.reject(PrinterException(error)) } else { promise.resolve(nil) }
      }
    }
  }
}

enum BleResult {
  case success([[String: Any]])
  case failure(String)
}

/** One CoreBluetooth central, kept for the life of the module; jobs run one at a time. */
final class BleCentral: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
  private var central: CBCentralManager!
  private var readyWaiters: [(CBManagerState) -> Void] = []
  private var found: [UUID: (CBPeripheral, [String: Any])] = [:]
  private var scanDone: ((BleResult) -> Void)?

  // Current print job
  private var peripheral: CBPeripheral?
  private var target: CBCharacteristic?
  private var payload = Data()
  private var offset = 0
  private var printDone: ((String?) -> Void)?
  private var timeoutItem: DispatchWorkItem?
  private let preferred = ["18F0", "FF00", "FEE7", "49535343", "E7810A71"]

  override init() {
    super.init()
    central = CBCentralManager(delegate: self, queue: .main)
  }

  func whenReady(_ cb: @escaping (CBManagerState) -> Void) {
    if central.state == .unknown || central.state == .resetting { readyWaiters.append(cb) } else { cb(central.state) }
  }

  func centralManagerDidUpdateState(_ central: CBCentralManager) {
    let waiters = readyWaiters
    readyWaiters = []
    waiters.forEach { $0(central.state) }
  }

  func scan(timeout: Double, done: @escaping (BleResult) -> Void) {
    whenReady { state in
      guard state == .poweredOn else {
        done(.failure(state == .unauthorized ? "Allow Bluetooth for BilloMind in Settings." : "Turn on Bluetooth first."))
        return
      }
      self.found = [:]
      self.scanDone = done
      self.central.scanForPeripherals(withServices: nil, options: [CBCentralManagerScanOptionAllowDuplicatesKey: false])
      DispatchQueue.main.asyncAfter(deadline: .now() + timeout) {
        self.central.stopScan()
        let list = self.found.values.map { $0.1 }
        self.scanDone?(.success(list))
        self.scanDone = nil
      }
    }
  }

  func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral, advertisementData: [String: Any], rssi RSSI: NSNumber) {
    guard let name = peripheral.name ?? (advertisementData[CBAdvertisementDataLocalNameKey] as? String) else { return }
    found[peripheral.identifier] = (peripheral, ["name": name, "address": peripheral.identifier.uuidString, "kind": "ble", "rssi": RSSI.intValue])
  }

  func print(identifier: String, data: Data, done: @escaping (String?) -> Void) {
    whenReady { state in
      guard state == .poweredOn else { done("Turn on Bluetooth first."); return }
      guard self.printDone == nil else { done("Another bill is printing."); return }
      guard let uuid = UUID(uuidString: identifier),
            let p = self.found[uuid]?.0 ?? self.central.retrievePeripherals(withIdentifiers: [uuid]).first else {
        done("Printer not found. Search for printers again.")
        return
      }
      self.payload = data
      self.offset = 0
      self.target = nil
      self.printDone = done
      self.peripheral = p
      p.delegate = self
      let item = DispatchWorkItem { [weak self] in self?.finish("The printer did not answer. Switch it on and try again.") }
      self.timeoutItem = item
      DispatchQueue.main.asyncAfter(deadline: .now() + 20, execute: item)
      self.central.connect(p, options: nil)
    }
  }

  func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
    peripheral.discoverServices(nil)
  }

  func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
    finish("Could not connect to the printer.")
  }

  func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
    guard let services = peripheral.services, !services.isEmpty else { finish("This Bluetooth device is not a printer BilloMind can use."); return }
    services.forEach { peripheral.discoverCharacteristics(nil, for: $0) }
  }

  func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
    guard target == nil else { return }
    let writable = (service.characteristics ?? []).filter { $0.properties.contains(.write) || $0.properties.contains(.writeWithoutResponse) }
    guard let c = writable.first else {
      // Wait for the other services; give up when the last one had nothing.
      if service == peripheral.services?.last { finish("This Bluetooth device is not a printer BilloMind can use.") }
      return
    }
    let isPreferred = preferred.contains { service.uuid.uuidString.uppercased().hasPrefix($0) }
    if isPreferred || service == peripheral.services?.last || target == nil {
      target = c
      writeNext()
    }
  }

  private func writeNext() {
    guard let p = peripheral, let c = target else { return }
    if offset >= payload.count {
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { self.finish(nil) }
      return
    }
    let withResponse = c.properties.contains(.write) && !c.properties.contains(.writeWithoutResponse)
    let type: CBCharacteristicWriteType = withResponse ? .withResponse : .withoutResponse
    let size = max(20, min(180, p.maximumWriteValueLength(for: type)))
    let end = min(offset + size, payload.count)
    let part = payload.subdata(in: offset..<end)
    offset = end
    p.writeValue(part, for: c, type: type)
    if !withResponse {
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.015) { self.writeNext() }
    }
  }

  func peripheral(_ peripheral: CBPeripheral, didWriteValueFor characteristic: CBCharacteristic, error: Error?) {
    if error != nil { finish("Printing failed while sending.") } else { writeNext() }
  }

  private func finish(_ error: String?) {
    guard let done = printDone else { return }
    printDone = nil
    timeoutItem?.cancel()
    if let p = peripheral { central.cancelPeripheralConnection(p) }
    peripheral = nil
    target = nil
    done(error)
  }
}
