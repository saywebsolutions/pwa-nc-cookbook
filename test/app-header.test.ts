import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/components/app-header';
import type { AppHeader } from '../src/components/app-header';
import {
  API_URL,
  TOKEN,
  clearApi,
  configureApi,
  findCall,
  headersOf,
  jsonResponse,
  mockFetch,
  mount,
  networkError,
  resetDom,
  shadow,
} from './helpers';

const VERSION_URL = `${API_URL}/api/version`;

function statusOf(el: AppHeader): HTMLElement {
  const status = shadow(el).querySelector<HTMLElement>('.status');
  if (!status) throw new Error('no .status element');
  return status;
}

describe('app-header checkConnection (version check)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    configureApi();
  });
  afterEach(resetDom);

  it('sends GET to /api/version with the Basic token and JSON Accept header', async () => {
    const fetchMock = mockFetch({ [VERSION_URL]: () => jsonResponse({ cookbook_version: '0.11.2' }) });
    const el = await mount<AppHeader>('app-header');
    await vi.waitFor(() => expect(el.connectionStatus).toBe('connected'));

    const [, init] = findCall(fetchMock, VERSION_URL);
    expect(init.method).toBe('GET');
    const headers = headersOf(init);
    expect(headers['authorization']).toBe(`Basic ${TOKEN}`);
    expect(headers['accept']).toBe('application/json');
    expect(init.mode).toBe('cors');
    expect(init.credentials).toBe('omit');
  });

  it('shows the cookbook version and fires api-connected on success', async () => {
    mockFetch({ [VERSION_URL]: () => jsonResponse({ cookbook_version: '0.11.2' }) });
    const connected = vi.fn();
    window.addEventListener('api-connected', connected);
    try {
      const el = await mount<AppHeader>('app-header');
      await vi.waitFor(() => expect(el.connectionStatus).toBe('connected'));
      await el.updateComplete;

      expect(el.apiVersion).toBe('0.11.2');
      expect(statusOf(el).classList.contains('connected')).toBe(true);
      expect(statusOf(el).textContent).toContain('v0.11.2');
      expect(connected).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener('api-connected', connected);
    }
  });

  it('shows "Unknown" when the answer has no cookbook_version', async () => {
    mockFetch({ [VERSION_URL]: () => jsonResponse({}) });
    const el = await mount<AppHeader>('app-header');
    await vi.waitFor(() => expect(el.connectionStatus).toBe('connected'));
    await el.updateComplete;
    expect(statusOf(el).textContent).toContain('vUnknown');
  });

  it('sets status to error on a non-OK answer', async () => {
    mockFetch({ [VERSION_URL]: () => jsonResponse({ message: 'boom' }, 500) });
    const connected = vi.fn();
    window.addEventListener('api-connected', connected);
    try {
      const el = await mount<AppHeader>('app-header');
      await vi.waitFor(() => expect(el.connectionStatus).toBe('error'));
      await el.updateComplete;

      expect(statusOf(el).classList.contains('error')).toBe(true);
      expect(statusOf(el).textContent).toContain('Connection Error');
      expect(connected).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('api-connected', connected);
    }
  });

  it('sets status to error when the server cannot be reached', async () => {
    mockFetch({ [VERSION_URL]: networkError });
    const el = await mount<AppHeader>('app-header');
    await vi.waitFor(() => expect(el.connectionStatus).toBe('error'));
    await el.updateComplete;

    expect(statusOf(el).textContent).toContain('Connection Error');
  });

  it('sends no request and stays disconnected when no settings are saved', async () => {
    clearApi();
    const fetchMock = mockFetch({ [VERSION_URL]: () => jsonResponse({ cookbook_version: '0.11.2' }) });
    const el = await mount<AppHeader>('app-header');
    await el.checkConnection();
    await el.updateComplete;

    expect(el.connectionStatus).toBe('disconnected');
    expect(statusOf(el).textContent).toContain('Not Connected');
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith('/api/version'))).toBe(false);
  });
});

describe('app-header served from a folder', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('BASE_URL', '/pwa-nc-cookbook/');
    clearApi();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    resetDom();
  });

  it('links home to the folder', async () => {
    const el = await mount<AppHeader>('app-header');
    expect(shadow(el).querySelector('a.home-link')?.getAttribute('href')).toBe('/pwa-nc-cookbook/');
  });

  it('opens create under the folder', async () => {
    const el = await mount<AppHeader>('app-header');
    const location = { href: '' };
    vi.stubGlobal('location', location);
    (shadow(el).querySelector('sl-icon[name="plus-lg"]') as HTMLElement).click();

    expect(location.href).toBe('/pwa-nc-cookbook/create');
  });

  it('searches under the folder', async () => {
    const el = await mount<AppHeader>('app-header');
    const location = { href: '' };
    vi.stubGlobal('location', location);
    const input = shadow(el).querySelector('sl-dialog[label="Search Recipes"] sl-input') as HTMLInputElement;
    input.value = 'tomato soup';
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' }));

    expect(location.href).toBe('/pwa-nc-cookbook/search/tomato%20soup');
  });
});
