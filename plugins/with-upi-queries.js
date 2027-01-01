// Android 11+: lets the app see and open UPI apps (Google Pay, PhonePe, Paytm, BHIM…) for Razorpay UPI payments.
const { withAndroidManifest } = require('expo/config-plugins');

const PACKAGES = [
  'com.google.android.apps.nbu.paisa.user', // Google Pay
  'com.phonepe.app',
  'net.one97.paytm',
  'in.org.npci.upiapp', // BHIM
  'in.amazon.mShop.android.shopping',
  'com.dreamplug.androidapp', // CRED
];

module.exports = function withUpiQueries(config) {
  return withAndroidManifest(config, (c) => {
    const m = c.modResults.manifest;
    const q = (m.queries = m.queries || [{}]);
    const block = q[0];
    block.package = [
      ...(block.package || []).filter((p) => !PACKAGES.includes(p.$['android:name'])),
      ...PACKAGES.map((p) => ({ $: { 'android:name': p } })),
    ];
    block.intent = (block.intent || []).filter((i) => !(i.data || []).some((d) => d.$['android:scheme'] === 'upi'));
    block.intent.push({ action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }], data: [{ $: { 'android:scheme': 'upi' } }] });
    return c;
  });
};
