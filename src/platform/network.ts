/** Connection hints from the device. "online" only means there may be a connection: requests can still fail. */
export function watchNetwork(onOnline: () => void, onOffline: () => void) {
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") onOnline();
  });
}
