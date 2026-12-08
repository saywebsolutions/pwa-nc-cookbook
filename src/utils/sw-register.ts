// Registers the service worker (public/sw.js) and reloads the page once when a
// new version of it takes over, so people see the new app after a publish
// instead of an old cached copy.

export interface ServiceWorkerRegisterOptions {
  // Base URL the app is served from; sw.js is loaded from it and scoped to it.
  base?: string;
  // Injected in tests; defaults to navigator.serviceWorker.
  container?: ServiceWorkerContainer;
  // Injected in tests; defaults to window.location.reload().
  reload?: () => void;
}

export function registerServiceWorker(
  options: ServiceWorkerRegisterOptions = {}
): Promise<ServiceWorkerRegistration | undefined> {
  const container =
    options.container ??
    (typeof navigator !== 'undefined' && 'serviceWorker' in navigator
      ? navigator.serviceWorker
      : undefined);
  if (!container) return Promise.resolve(undefined);

  const base = options.base ?? (import.meta.env.BASE_URL || '/');
  const reload = options.reload ?? (() => window.location.reload());

  // On a first visit no service worker controls the page yet; the first one
  // taking control is not an update, so it must not cause a reload.
  let hadController = !!container.controller;
  let reloading = false;
  container.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    // Reload only once, so a new controller can never cause a loop.
    if (reloading) return;
    reloading = true;
    reload();
  });

  return container.register(`${base}sw.js`, { scope: base });
}
