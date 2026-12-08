import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveRouterPath } from '../src/utils/paths';

const FOLDER = '/pwa-nc-cookbook/';

describe('resolveRouterPath', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('builds paths from the site root by default', () => {
    vi.stubEnv('BASE_URL', '/');
    expect(resolveRouterPath()).toBe('/');
    expect(resolveRouterPath('recipe/1')).toBe('/recipe/1');
  });

  it('builds paths under the folder the app is served from', () => {
    vi.stubEnv('BASE_URL', FOLDER);
    expect(resolveRouterPath()).toBe('/pwa-nc-cookbook/');
    expect(resolveRouterPath('recipe/1')).toBe('/pwa-nc-cookbook/recipe/1');
    expect(resolveRouterPath('/about')).toBe('/pwa-nc-cookbook/about');
  });
});

describe('router served from a folder', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    window.history.replaceState(null, '', '/');
  });

  it('puts every route under the folder', async () => {
    vi.stubEnv('BASE_URL', FOLDER);
    // The router matches the current page when it starts, so open the app's folder.
    window.history.replaceState(null, '', FOLDER);
    vi.resetModules();
    const { router } = await import('../src/router');
    const paths = (router as any).routes.map((r: { path: string }) => r.path) as string[];

    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) expect(path.startsWith(FOLDER)).toBe(true);
    expect(paths).toEqual(
      expect.arrayContaining([
        '/pwa-nc-cookbook/',
        '/pwa-nc-cookbook/about',
        '/pwa-nc-cookbook/recipe/:id',
        '/pwa-nc-cookbook/search/:query',
        '/pwa-nc-cookbook/category/:category',
        '/pwa-nc-cookbook/tag/:tag',
        '/pwa-nc-cookbook/create',
      ])
    );
  });
});
