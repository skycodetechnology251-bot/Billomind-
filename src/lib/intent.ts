/**
 * Opens a link in its own app. Razorpay's UPI buttons send intent:// links (intent://pay?…#Intent;scheme=upi;
 * package=com.phonepe.app;end), which React Native cannot open as they are: turn them into upi://pay?… for that app,
 * then try the fallback web address if the app is not installed.
 */
export function intentToUrl(raw: string): { url: string; fallback?: string; packageName?: string } {
  if (!raw.startsWith('intent:')) return { url: raw };
  const hash = raw.indexOf('#Intent;');
  const body = raw.slice('intent:'.length, hash < 0 ? undefined : hash).replace(/^\/\//, '');
  const parts = hash < 0 ? [] : raw.slice(hash + 8).split(';');
  const get = (k: string) => parts.find((p) => p.startsWith(k + '='))?.slice(k.length + 1);
  const scheme = get('scheme') || 'upi';
  const fb = get('S.browser_fallback_url');
  const pkg = get('package');
  return { url: `${scheme}://${body}`, ...(fb ? { fallback: decodeURIComponent(fb) } : {}), ...(pkg ? { packageName: pkg } : {}) };
}
