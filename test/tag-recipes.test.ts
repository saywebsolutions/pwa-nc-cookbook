import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/pages/tag-recipes';
import type { TagRecipes } from '../src/pages/tag-recipes';
import { SETTINGS_PROMPT_TEXT } from '../src/components/settings-prompt';
import {
  API_URL,
  TOKEN,
  USERNAME,
  APP_PASSWORD,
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

const TAG_URL = `${API_URL}/api/v1/tags/easy`;

const text = (el: TagRecipes) => shadow(el).textContent ?? '';
const cards = (el: TagRecipes) =>
  [...shadow(el).querySelectorAll<HTMLAnchorElement>('a.recipe-card')].map((a) => ({
    href: a.getAttribute('href'),
    name: a.querySelector('h3')?.textContent?.trim(),
  }));

describe('tag-recipes', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    configureApi();
  });
  afterEach(resetDom);

  it('sends GET to /api/v1/tags/<tag> with the Basic token', async () => {
    const fetchMock = mockFetch({ [TAG_URL]: () => jsonResponse([]) });
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'easy' });
    await vi.waitFor(() => expect(el.isLoading).toBe(false));

    const [, init] = findCall(fetchMock, TAG_URL);
    expect(init.method ?? 'GET').toBe('GET');
    const headers = headersOf(init);
    expect(headers['authorization']).toBe(`Basic ${TOKEN}`);
    expect(headers['accept']).toBe('application/json');
    expect(init.mode).toBe('cors');
    expect(init.credentials).toBe('omit');
  });

  it('encodes the plain tag it is given once', async () => {
    // The router decodes the path segment, so the page gets "quick meals".
    const encoded = `${API_URL}/api/v1/tags/quick%20meals`;
    const fetchMock = mockFetch({ [encoded]: () => jsonResponse([]) });
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'quick meals' });
    await vi.waitFor(() => expect(el.isLoading).toBe(false));

    findCall(fetchMock, encoded);
    expect(shadow(el).querySelector('h1 sl-tag')?.textContent).toBe('quick meals');
  });

  it('encodes / and & once and shows them as typed', async () => {
    const encoded = `${API_URL}/api/v1/tags/a%2Fb%20%26%20c`;
    const fetchMock = mockFetch({ [encoded]: () => jsonResponse([]) });
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'a/b & c' });
    await vi.waitFor(() => expect(el.isLoading).toBe(false));

    findCall(fetchMock, encoded);
    expect(shadow(el).querySelector('h1 sl-tag')?.textContent).toBe('a/b & c');
  });

  it('shows the recipes from a good answer', async () => {
    mockFetch({
      [TAG_URL]: () =>
        jsonResponse([
          { id: '1', name: 'Toast', dateCreated: '2024-01-02T10:00:00Z', dateModified: '2024-01-02T10:00:00Z' },
          { id: '2', name: 'Salad', dateCreated: '2024-01-02T10:00:00Z', dateModified: '2024-03-04T10:00:00Z' },
        ]),
    });
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'easy' });
    await vi.waitFor(() => expect(cards(el)).toHaveLength(2));

    expect(cards(el)).toEqual([
      { href: '/recipe/1', name: 'Toast' },
      { href: '/recipe/2', name: 'Salad' },
    ]);
    const metas = [...shadow(el).querySelectorAll('.recipe-meta')].map((m) => m.textContent ?? '');
    expect(metas[0]).toContain('Added');
    expect(metas[0]).not.toContain('Updated');
    expect(metas[1]).toContain('Updated');
  });

  it('shows "No recipes found with this tag" for an empty answer', async () => {
    mockFetch({ [TAG_URL]: () => jsonResponse([]) });
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'easy' });
    await vi.waitFor(() => expect(text(el)).toContain('No recipes found with this tag'));
  });

  it('shows "Failed to load recipes" on a non-OK answer', async () => {
    mockFetch({ [TAG_URL]: () => jsonResponse({ message: 'nope' }, 500) });
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'easy' });
    await vi.waitFor(() => expect(text(el)).toContain('Failed to load recipes'));
    expect(cards(el)).toHaveLength(0);
  });

  it('shows "Failed to load recipes" when the server cannot be reached', async () => {
    mockFetch({ [TAG_URL]: networkError });
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'easy' });
    await vi.waitFor(() => expect(text(el)).toContain('Failed to load recipes'));
    expect(cards(el)).toHaveLength(0);
  });
});

describe('tag-recipes served from a folder', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.stubEnv('BASE_URL', '/pwa-nc-cookbook/');
    configureApi();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    resetDom();
  });

  it('links each recipe under the folder', async () => {
    mockFetch({
      [TAG_URL]: () =>
        jsonResponse([
          { id: '1', name: 'Toast', dateCreated: '2024-01-02T10:00:00Z', dateModified: '2024-01-02T10:00:00Z' },
          { id: '2', name: 'Salad', dateCreated: '2024-01-02T10:00:00Z', dateModified: '2024-01-02T10:00:00Z' },
        ]),
    });
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'easy' });
    await vi.waitFor(() => expect(cards(el)).toHaveLength(2));

    expect(cards(el).map((c) => c.href)).toEqual(['/pwa-nc-cookbook/recipe/1', '/pwa-nc-cookbook/recipe/2']);
  });
});

describe('tag-recipes without settings', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    clearApi();
  });
  afterEach(resetDom);

  it('shows the settings prompt and calls no server', async () => {
    const fetchMock = mockFetch({});
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'easy' });
    await el.updateComplete;

    expect(fetchMock).not.toHaveBeenCalled();
    expect(shadow(el).querySelector('.setup-prompt')?.textContent?.trim()).toBe(SETTINGS_PROMPT_TEXT);
    expect(shadow(el).querySelector('sl-spinner')).toBeNull();
    expect(text(el)).not.toContain('Failed to load recipes');
  });

  it.each([
    ['address', '', USERNAME, APP_PASSWORD],
    ['username', API_URL, '', APP_PASSWORD],
    ['app password', API_URL, USERNAME, ''],
  ])('shows the settings prompt when only the %s is missing', async (_name, url, username, appPassword) => {
    configureApi(url, username, appPassword);
    const fetchMock = mockFetch({});
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'easy' });
    await el.updateComplete;

    expect(fetchMock).not.toHaveBeenCalled();
    expect(shadow(el).querySelector('.setup-prompt')?.textContent?.trim()).toBe(SETTINGS_PROMPT_TEXT);
    expect(shadow(el).querySelector('sl-spinner')).toBeNull();
  });
});
