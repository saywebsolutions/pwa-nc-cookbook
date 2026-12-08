import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

// Runs public/sw.js against fake service worker globals and records the
// calls it makes to workbox.
function loadServiceWorker(manifest?: unknown[]) {
  const calls: string[] = [];
  const workbox = {
    core: {
      skipWaiting: vi.fn(() => calls.push('skipWaiting')),
      clientsClaim: vi.fn(() => calls.push('clientsClaim')),
    },
    precaching: {
      cleanupOutdatedCaches: vi.fn(() => calls.push('cleanupOutdatedCaches')),
      precacheAndRoute: vi.fn(() => calls.push('precacheAndRoute')),
    },
  };
  const self = {
    __WB_MANIFEST: manifest,
    addEventListener: vi.fn(),
  };
  const importScripts = vi.fn();
  const source = readFileSync(resolve(__dirname, '../public/sw.js'), 'utf8');
  new Function('self', 'importScripts', 'workbox', source)(self, importScripts, workbox);
  return { workbox, self, importScripts, calls, source };
}

describe('public/sw.js', () => {
  it('loads workbox', () => {
    const { importScripts } = loadServiceWorker();
    expect(importScripts).toHaveBeenCalledWith(
      expect.stringContaining('workbox-sw.js')
    );
  });

  it('takes over right away and controls open pages', () => {
    const { workbox } = loadServiceWorker();
    expect(workbox.core.skipWaiting).toHaveBeenCalledTimes(1);
    expect(workbox.core.clientsClaim).toHaveBeenCalledTimes(1);
  });

  it('removes outdated caches and still precaches the app for offline use', () => {
    const entries = [{ url: 'index.html', revision: '1' }];
    const { workbox, calls } = loadServiceWorker(entries);
    expect(workbox.precaching.cleanupOutdatedCaches).toHaveBeenCalledTimes(1);
    expect(workbox.precaching.precacheAndRoute).toHaveBeenCalledWith(entries);
    expect(calls[calls.length - 1]).toBe('precacheAndRoute');
  });

  it('precaches an empty list when no manifest was injected', () => {
    const { workbox } = loadServiceWorker();
    expect(workbox.precaching.precacheAndRoute).toHaveBeenCalledWith([]);
  });

  it('ends with the precacheAndRoute line the build injects the manifest into', () => {
    const { source } = loadServiceWorker();
    expect(source.trimEnd().endsWith(
      'workbox.precaching.precacheAndRoute(self.__WB_MANIFEST || []);'
    )).toBe(true);
  });
});
