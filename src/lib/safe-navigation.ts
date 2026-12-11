/** Reject browser URL normalization tricks as well as explicit external URLs. */
export function safeInternalDestination(value?: string): string | null {
  if (!value || value.length > 2000 || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(value)) return null;
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(decoded)) return null;
    const url = new URL(value, "https://navigation.invalid");
    return url.origin === "https://navigation.invalid" ? url.pathname + url.search + url.hash : null;
  } catch { return null; }
}