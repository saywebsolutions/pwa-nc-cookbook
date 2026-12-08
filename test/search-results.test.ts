import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/pages/search-results';
import type { SearchResults } from '../src/pages/search-results';
import { SETTINGS_PROMPT_TEXT } from '../src/components/settings-prompt';
import {
  API_URL,
  TOKEN,
  USERNAME,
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

const SEARCH_URL = `${API_URL}/api/v1/search/soup`;

const text = (el: SearchResults) => shadow(el).textContent ?? '';
const cards = (el: SearchResults) =>
  [...shadow(el).querySelectorAll<HTMLAnchorElement>('a.recipe-card')].map((a) => ({
    href: a.getAttribute('href'),
    name: a.querySelector('h3')?.textContent?.trim(),
  }));

describe('search-results', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    configureApi();
  });
  afterEach(resetDom);

  it('sends GET to /api/v1/search/<query> with the Basic token', async () => {
    const fetchMock = mockFetch({ [SEARCH_URL]: () => jsonResponse([]) });
    const el = await mount<SearchResults>('search-results', { query: 'soup' });
    await vi.waitFor(() => expect(el.isLoading).toBe(false));

    const [, init] = findCall(fetchMock, SEARCH_URL);
    expect(init.method ?? 'GET').toBe('GET');
    const headers = headersOf(init);
    expect(headers['authorization']).toBe(`Basic ${TOKEN}`);
    expect(headers['accept']).toBe('application/json');
    expect(init.mode).toBe('cors');
    expect(init.credentials).toBe('omit');
  });

  it('encodes the plain query it is given once', async () => {
    // The router decodes the path segment, so the page gets "tomato soup".
    const encoded = `${API_URL}/api/v1/search/tomato%20soup`;
    const fetchMock = mockFetch({ [encoded]: () => jsonResponse([]) });
    const el = await mount<SearchResults>('search-results', { query: 'tomato soup' });
    await vi.waitFor(() => expect(el.isLoading).toBe(false));

    findCall(fetchMock, encoded);
    expect(shadow(el).querySelector('h2')?.textContent).toBe('Search Results for "tomato soup"');
  });

  it('encodes / and & once and shows them as typed', async () => {
    const encoded = `${API_URL}/api/v1/search/a%2Fb%20%26%20100%25`;
    const fetchMock = mockFetch({ [encoded]: () => jsonResponse([]) });
    const el = await mount<SearchResults>('search-results', { query: 'a/b & 100%' });
    await vi.waitFor(() => expect(el.isLoading).toBe(false));

    findCall(fetchMock, encoded);
    expect(shadow(el).querySelector('h2')?.textContent).toBe('Search Results for "a/b & 100%"');
  });

  it('shows the results from a good answer', async () => {
    mockFetch({
      [SEARCH_URL]: () =>
        jsonResponse([
          { id: '1', name: 'Tomato Soup', description: 'Red' },
          { id: '2', name: 'Onion Soup' },
        ]),
    });
    const el = await mount<SearchResults>('search-results', { query: 'soup' });
    await vi.waitFor(() => expect(cards(el)).toHaveLength(2));

    expect(cards(el)).toEqual([
      { href: '/recipe/1', name: 'Tomato Soup' },
      { href: '/recipe/2', name: 'Onion Soup' },
    ]);
    expect(text(el)).toContain('Red');
  });

  it('shows "No recipes found" for an empty answer', async () => {
    mockFetch({ [SEARCH_URL]: () => jsonResponse([]) });
    const el = await mount<SearchResults>('search-results', { query: 'soup' });
    await vi.waitFor(() => expect(text(el)).toContain('No recipes found'));
  });

  it('shows "Failed to search recipes" on a non-OK answer', async () => {
    mockFetch({ [SEARCH_URL]: () => jsonResponse({ message: 'nope' }, 500) });
    const el = await mount<SearchResults>('search-results', { query: 'soup' });
    await vi.waitFor(() => expect(text(el)).toContain('Failed to search recipes'));
    expect(cards(el)).toHaveLength(0);
  });

  it('shows "Failed to search recipes" when the server cannot be reached', async () => {
    mockFetch({ [SEARCH_URL]: networkError });
    const el = await mount<SearchResults>('search-results', { query: 'soup' });
    await vi.waitFor(() => expect(text(el)).toContain('Failed to search recipes'));
    expect(cards(el)).toHaveLength(0);
  });
});

describe('search-results served from a folder', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('BASE_URL', '/pwa-nc-cookbook/');
    configureApi();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    resetDom();
  });

  it('links each recipe under the folder', async () => {
    mockFetch({
      [SEARCH_URL]: () => jsonResponse([{ id: '1', name: 'Tomato Soup' }, { id: '2', name: 'Onion Soup' }]),
    });
    const el = await mount<SearchResults>('search-results', { query: 'soup' });
    await vi.waitFor(() => expect(cards(el)).toHaveLength(2));

    expect(cards(el).map((c) => c.href)).toEqual(['/pwa-nc-cookbook/recipe/1', '/pwa-nc-cookbook/recipe/2']);
  });
});

describe('search-results without settings', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    clearApi();
  });
  afterEach(resetDom);

  it.each([
    ['a search', 'soup'],
    ['a category', 'category:Soups'],
  ])('shows the settings prompt and calls no server for %s', async (_name, query) => {
    const fetchMock = mockFetch({});
    const el = await mount<SearchResults>('search-results', { query });
    await el.updateComplete;

    expect(fetchMock).not.toHaveBeenCalled();
    expect(shadow(el).querySelector('.setup-prompt')?.textContent?.trim()).toBe(SETTINGS_PROMPT_TEXT);
    expect(shadow(el).querySelector('sl-spinner')).toBeNull();
    expect(text(el)).not.toContain('Failed to search recipes');
  });

  it('shows the settings prompt when the app password is missing', async () => {
    configureApi(API_URL, USERNAME, '');
    const fetchMock = mockFetch({});
    const el = await mount<SearchResults>('search-results', { query: 'soup' });
    await el.updateComplete;

    expect(fetchMock).not.toHaveBeenCalled();
    expect(shadow(el).querySelector('.setup-prompt')?.textContent?.trim()).toBe(SETTINGS_PROMPT_TEXT);
  });
});
