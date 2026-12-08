import { describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from '../src/utils/sw-register';

// A small stand-in for navigator.serviceWorker.
function fakeContainer(controller: object | null) {
  const target = new EventTarget();
  const container = {
    controller,
    register: vi.fn(() => Promise.resolve({} as ServiceWorkerRegistration)),
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    changeController() {
      container.controller = {};
      target.dispatchEvent(new Event('controllerchange'));
    },
  };
  return container;
}

function setup(controller: object | null, base = '/pwa-nc-cookbook/') {
  const container = fakeContainer(controller);
  const reload = vi.fn();
  registerServiceWorker({
    base,
    container: container as unknown as ServiceWorkerContainer,
    reload,
  });
  return { container, reload };
}

describe('registerServiceWorker', () => {
  it('registers sw.js under the base URL with the base URL as scope', () => {
    const { container } = setup({});
    expect(container.register).toHaveBeenCalledWith('/pwa-nc-cookbook/sw.js', {
      scope: '/pwa-nc-cookbook/',
    });
  });

  it('uses navigator.serviceWorker and the site root by default', () => {
    const container = fakeContainer(null);
    vi.stubGlobal('navigator', { serviceWorker: container });
    vi.stubEnv('BASE_URL', '/');
    try {
      registerServiceWorker({ reload: vi.fn() });
    } finally {
      vi.unstubAllEnvs();
    }
    expect(container.register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
  });

  it('does nothing when service workers are not supported', async () => {
    vi.stubGlobal('navigator', {});
    await expect(registerServiceWorker()).resolves.toBeUndefined();
  });

  it('reloads the page once when a new service worker takes control', () => {
    const { container, reload } = setup({});
    container.changeController();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload again on a second controllerchange', () => {
    const { container, reload } = setup({});
    container.changeController();
    container.changeController();
    container.changeController();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload on a first install with no previous controller', () => {
    const { container, reload } = setup(null);
    container.changeController();
    expect(reload).not.toHaveBeenCalled();
  });

  it('reloads once if a later version replaces the first one in the same page', () => {
    const { container, reload } = setup(null);
    container.changeController();
    container.changeController();
    container.changeController();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
