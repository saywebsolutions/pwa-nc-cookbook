import { vi, type Mock } from 'vitest';

/** Settings used by every test (saved through ApiConfig.save in tests/setup.ts). */
export const API_URL = 'https://cloud.test/apps/cookbook';
/** Dummy placeholder value (not a real credential), sent as-is by the app. */
export const TOKEN = 'PLACEHOLDER';

/** Base path given to Shoelace so its icon requests are recognisable. */
export const SHOELACE_BASE = '/shoelace-test';

export interface FakeResponse {
  ok: boolean;
  status: number;
  statusText: string;
  json: () => Promise<unknown>;
  text: () => Promise<string>;
  blob: () => Promise<Blob>;
}

type Reply = FakeResponse | Error;

function fakeResponse(
  status: number,
  body: { json?: unknown; text?: string; blob?: Blob }
): FakeResponse {
  const text = body.text ?? (body.json !== undefined ? JSON.stringify(body.json) : '');
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status >= 200 && status < 300 ? 'OK' : 'Error',
    json: async () => (body.json !== undefined ? body.json : JSON.parse(text)),
    text: async () => text,
    blob: async () => body.blob ?? new Blob([text]),
  };
}

export function jsonResponse(body: unknown, status = 200): FakeResponse {
  return fakeResponse(status, { json: body });
}

export function textResponse(text: string, status = 200): FakeResponse {
  return fakeResponse(status, { text });
}

export function blobResponse(blob: Blob, status = 200): FakeResponse {
  return fakeResponse(status, { blob });
}

/** What the browser does when the server cannot be reached. */
export function networkError(): Error {
  return new TypeError('Failed to fetch');
}

/** Init the app sends today for JSON GET requests. */
export function jsonGetInit() {
  return {
    headers: {
      'Authorization': `Basic ${TOKEN}`,
      'Accept': 'application/json',
    },
    mode: 'cors',
    credentials: 'omit',
  };
}

/** Init the app sends today for image requests. */
export function imageInit() {
  return {
    headers: {
      'Authorization': `Basic ${TOKEN}`,
    },
    mode: 'cors',
    credentials: 'omit',
  };
}

const routes = new Map<string, Reply>();
let unexpected: string[] = [];
let fetchMock: Mock;

function urlOf(input: unknown): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return String((input as { url?: string })?.url ?? input);
}

/** Shoelace icons: the default library under the base path, and its built-in data: URL icons. */
function isShoelaceIcon(url: string): boolean {
  return (
    (url.startsWith(`${SHOELACE_BASE}/assets/icons/`) && url.endsWith('.svg')) ||
    url.startsWith('data:image/svg+xml,')
  );
}

async function router(input: unknown): Promise<FakeResponse> {
  const url = urlOf(input);
  if (routes.has(url)) {
    const reply = routes.get(url)!;
    if (reply instanceof Error) throw reply;
    return reply;
  }
  if (isShoelaceIcon(url)) {
    return textResponse('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  }
  unexpected.push(url);
  throw new Error(`Unexpected fetch: ${url}`);
}

/** Replaces global fetch with a strict router. Called from tests/setup.ts. */
export function installFetchStub(): Mock {
  routes.clear();
  unexpected = [];
  fetchMock = vi.fn(router);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Registers the reply for one exact URL. */
export function expectRequest(url: string, reply: Reply): void {
  routes.set(url, reply);
}

/** URLs fetched that no test registered. */
export function unexpectedCalls(): string[] {
  return [...unexpected];
}

/** The fetch mock, without the Shoelace icon requests. */
export function apiCalls(): unknown[][] {
  return fetchMock.mock.calls.filter(([input]) => !isShoelaceIcon(urlOf(input)));
}

export function fetchStub(): Mock {
  return fetchMock;
}
