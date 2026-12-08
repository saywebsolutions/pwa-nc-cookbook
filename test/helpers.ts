import { vi, type Mock } from 'vitest';
import { ApiConfig } from '../src/utils/api-config';

export const API_URL = 'https://nc.example/apps/cookbook';
export const USERNAME = 'cook';
export const APP_PASSWORD = 'app-pass';
/** The Basic value the app builds from USERNAME and APP_PASSWORD. */
/** A ready-made Basic value saved the old way. */
export const OLD_TOKEN = 'b2xk';
export const TOKEN = btoa(`${USERNAME}:${APP_PASSWORD}`);

export type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;
export type FetchMock = Mock<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>;

/** Stores the server address, username and app password the same way the settings dialog does. */
export function configureApi(url = API_URL, username = USERNAME, appPassword = APP_PASSWORD): void {
  localStorage.clear();
  ApiConfig.saveUrl(url);
  ApiConfig.saveCredentials(username, appPassword);
}

/** Stores settings the old way: an address and a ready-made token, written straight to storage. */
export function configureLegacyApi(url = API_URL, token = OLD_TOKEN): void {
  localStorage.clear();
  localStorage.setItem('nextcloud-api-url', url);
  localStorage.setItem('nextcloud-api-token', token);
  ApiConfig.load();
}

/** Forgets any saved settings. */
export function clearApi(): void {
  localStorage.clear();
  ApiConfig.load();
}

/**
 * Replaces global fetch with a fake server. Routes are matched by exact URL;
 * anything else (for example Shoelace icon SVGs) gets a 404.
 */
export function mockFetch(routes: Record<string, Handler>): FetchMock {
  const fn: FetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const handler = routes[url];
    if (!handler) return new Response('not found', { status: 404 });
    return handler(url, init);
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function imageResponse(status = 200): Response {
  return new Response(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' }), {
    status,
    headers: { 'Content-Type': 'image/png' },
  });
}

export const networkError = (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch'));

/** Returns [url, init] of the first call to the given URL, failing if there is none. */
export function findCall(fetchMock: FetchMock, url: string): [string, RequestInit] {
  const call = fetchMock.mock.calls.find(([input]) => String(input) === url);
  if (!call) {
    const seen = fetchMock.mock.calls.map(([input]) => String(input)).join(', ');
    throw new Error(`No fetch call to ${url}; calls were: ${seen}`);
  }
  return [String(call[0]), call[1] ?? {}];
}

/** The headers the page passed to fetch, with lower-case names. The app passes plain objects. */
export function headersOf(init: RequestInit): Record<string, string> {
  const raw = init.headers ?? {};
  const pairs: [string, string][] =
    raw instanceof Headers
      ? [...raw.entries()]
      : Array.isArray(raw)
        ? (raw as [string, string][])
        : Object.entries(raw);
  return Object.fromEntries(pairs.map(([k, v]) => [k.toLowerCase(), v]));
}

/** Creates the element, sets its inputs, attaches it to the page and waits for the first render. */
export async function mount<T extends HTMLElement>(
  tag: string,
  props: Record<string, unknown> = {},
  listeners: Record<string, (e: Event) => void> = {}
): Promise<T> {
  const el = document.createElement(tag) as T;
  Object.assign(el, props);
  for (const [name, fn] of Object.entries(listeners)) el.addEventListener(name, fn);
  document.body.append(el);
  await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
  return el;
}

export function shadow(el: HTMLElement): ShadowRoot {
  if (!el.shadowRoot) throw new Error('element has no shadow root');
  return el.shadowRoot;
}

/** Makes URL.createObjectURL return 'blob:fake-N' and revokeObjectURL do nothing. */
export function stubObjectUrls() {
  let n = 0;
  const create = vi.fn((_blob: Blob | MediaSource) => `blob:fake-${++n}`);
  const revoke = vi.fn((_url: string) => {});
  vi.spyOn(URL, 'createObjectURL').mockImplementation(create);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revoke);
  return { create, revoke };
}

export function resetDom(): void {
  document.body.innerHTML = '';
}
