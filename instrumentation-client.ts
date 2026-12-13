import { captureInstallPrompt, clearInstallPrompt } from "./lib/install";

// The browser can offer installation before hydration or during login.
// Keep the one-use prompt available across client-side navigation to /vault.
window.addEventListener("beforeinstallprompt", captureInstallPrompt);
window.addEventListener("appinstalled", clearInstallPrompt);
