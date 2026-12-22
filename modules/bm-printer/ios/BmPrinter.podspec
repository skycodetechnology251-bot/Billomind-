Pod::Spec.new do |s|
  s.name           = 'BmPrinter'
  s.version        = '1.0.0'
  s.summary        = 'Bluetooth (BLE) receipt printing for BilloMind'
  s.description    = 'Sends ESC/POS bytes to BLE receipt printers.'
  s.author         = 'Skycode Technology'
  s.homepage       = 'https://billing.crazyshoppe.com'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CoreBluetooth'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
