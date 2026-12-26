/** Small values kept on the device. Reads and writes never throw (private windows may refuse storage). */
export const LAST_EMAIL = "maiway:last-email";

export function readValue(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function writeValue(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function removeValue(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}
