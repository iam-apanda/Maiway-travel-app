/** Registers public/sw.js, which opens the app's screens without a connection. */
const enabled = () => process.env.NODE_ENV === "production" && "serviceWorker" in navigator;

let asked = false;

/** Call once signed in: the screens are behind the login, so they cannot be saved before that. */
export async function saveOfflineShell() {
  if (!enabled() || asked) return;
  asked = true;
  try {
    await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
    const registration = await navigator.serviceWorker.ready;
    registration.active?.postMessage({ type: "save-shell" });
  } catch (e) {
    asked = false;
    console.warn("Offline mode is unavailable", e);
  }
}
