type InstallPrompt = Event & { prompt(): Promise<unknown> };

let pending: InstallPrompt | null = null;
const listeners = new Set<() => void>();

function update(prompt: InstallPrompt | null) {
  pending = prompt;
  listeners.forEach((listener) => listener());
}

export function captureInstallPrompt(event: Event) {
  if (!("prompt" in event) || typeof event.prompt !== "function") return;
  event.preventDefault();
  update(event as InstallPrompt);
}

export function clearInstallPrompt() {
  update(null);
}

const standalone = "(display-mode: standalone)";

export function subscribeToInstall(listener: () => void) {
  const mode = window.matchMedia(standalone);
  listeners.add(listener);
  mode.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    mode.removeEventListener("change", listener);
  };
}

export function getInstallOffer() {
  const device = window.navigator as Navigator & { standalone?: boolean };
  if (!window.isSecureContext || device.standalone || window.matchMedia(standalone).matches) return null;
  if (pending) return "prompt";
  // iPadOS can identify as a Mac when requesting desktop sites.
  const ios = /iPhone|iPad|iPod/.test(device.userAgent) ||
    (/Macintosh/.test(device.userAgent) && device.maxTouchPoints > 1);
  return ios ? "ios" : null;
}

export async function promptInstall() {
  const offer = pending;
  if (!offer) return;
  clearInstallPrompt();
  await offer.prompt();
}
