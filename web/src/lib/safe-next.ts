/** A same-site path safe to redirect to after sign-in. Anything else becomes the fallback. */
export function safeNext(value: string | null | undefined, fallback = "/") {
  if (!value) return fallback;
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return fallback;
  }
  // Browsers drop tabs and line breaks inside an address, so "/<tab>/evil.com" would become "//evil.com".
  if (/[\u0000-\u001f\u007f]/.test(decoded)) return fallback;
  if (!decoded.startsWith("/") || decoded.startsWith("//") || decoded.startsWith("/\\") || decoded.includes("\\") || decoded.includes("://")) {
    return fallback;
  }
  return decoded;
}
