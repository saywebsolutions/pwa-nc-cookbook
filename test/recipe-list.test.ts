import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/components/recipe-list';
import type { RecipeList } from '../src/components/recipe-list';
import { SETTINGS_PROMPT_TEXT } from '../src/components/settings-prompt';
import {
  API_URL,
  TOKEN,
  clearApi,
  configureApi,
  findCall,
  headersOf,
  imageResponse,
  jsonResponse,
  mockFetch,
  mount,
  networkError,
  resetDom,
  shadow,
  stubObjectUrls,
} from './helpers';

const LIST_URL = `${API_URL}/api/v1/recipes`;
const thumbUrl = (id: string) => `${API_URL}/api/v1/recipes/${id}/image?size=thumb`;

const RECIPES = [
  { recipe_id: '1', name: 'Soup', description: 'Hot soup' },
  { recipe_id: '2', name: 'Bread' },
];

function names(el: RecipeList): string[] {
  return [...shadow(el).querySelectorAll('h3')].map((h) => h.textContent?.trim() ?? '');
}

function imageFor(el: RecipeList, name: string): HTMLImageElement | null {
  return shadow(el).querySelector<HTMLImageElement>(`img.recipe-image[alt="${name}"]`);
}

describe('recipe-list', () => {
  let fetchError: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    configureApi();
    stubObjectUrls();
    fetchError = vi.fn();
  });
  afterEach(resetDom);

  const mountList = () =>
    mount<RecipeList>('recipe-list', {}, { 'fetch-error': (e) => fetchError((e as CustomEvent).detail) });

  describe('recipe list call', () => {
    it('sends GET to /api/v1/recipes with the Basic token', async () => {
      const fetchMock = mockFetch({ [LIST_URL]: () => jsonResponse(RECIPES) });
      const el = await mountList();
      await vi.waitFor(() => expect(names(el)).toEqual(['Soup', 'Bread']));

      const [, init] = findCall(fetchMock, LIST_URL);
      expect(init.method ?? 'GET').toBe('GET');
      const headers = headersOf(init);
      expect(headers['authorization']).toBe(`Basic ${TOKEN}`);
      expect(headers['accept']).toBe('application/json');
      expect(init.mode).toBe('cors');
      expect(init.credentials).toBe('omit');
    });

    it('shows the recipes from a good answer', async () => {
      mockFetch({ [LIST_URL]: () => jsonResponse(RECIPES) });
      const el = await mountList();
      await vi.waitFor(() => expect(names(el)).toEqual(['Soup', 'Bread']));

      expect(shadow(el).textContent).toContain('Hot soup');
      expect(fetchError).not.toHaveBeenCalled();
    });

    it('fires fetch-error on a non-OK answer', async () => {
      mockFetch({ [LIST_URL]: () => jsonResponse({ message: 'nope' }, 500) });
      const el = await mountList();
      await vi.waitFor(() => expect(fetchError).toHaveBeenCalledWith('Failed to fetch recipes'));
      await el.updateComplete;

      expect(names(el)).toEqual([]);
    });

    it('fires fetch-error when the server cannot be reached', async () => {
      mockFetch({ [LIST_URL]: networkError });
      const el = await mountList();
      await vi.waitFor(() => expect(fetchError).toHaveBeenCalledWith('Failed to fetch recipes'));
      await el.updateComplete;

      expect(names(el)).toEqual([]);
    });
  });

  describe('thumbnail images', () => {
    it('requests each thumbnail with the Basic token', async () => {
      const fetchMock = mockFetch({
        [LIST_URL]: () => jsonResponse(RECIPES),
        [thumbUrl('1')]: () => imageResponse(),
        [thumbUrl('2')]: () => imageResponse(),
      });
      const el = await mountList();
      await vi.waitFor(() => expect(imageFor(el, 'Bread')).not.toBeNull());

      for (const id of ['1', '2']) {
        const [, init] = findCall(fetchMock, thumbUrl(id));
        expect(headersOf(init)['authorization']).toBe(`Basic ${TOKEN}`);
        expect(init.mode).toBe('cors');
        expect(init.credentials).toBe('omit');
      }
    });

    it('shows an image returned by the server as the card image', async () => {
      // The README notes the server currently answers with its default PNG;
      // the app shows whatever image comes back.
      mockFetch({
        [LIST_URL]: () => jsonResponse(RECIPES),
        [thumbUrl('1')]: () => imageResponse(),
        [thumbUrl('2')]: () => imageResponse(),
      });
      const el = await mountList();
      await vi.waitFor(() => expect(imageFor(el, 'Soup')).not.toBeNull());
      await vi.waitFor(() => expect(imageFor(el, 'Bread')).not.toBeNull());

      expect(imageFor(el, 'Soup')!.getAttribute('src')).toMatch(/^blob:fake-\d+$/);
      expect(imageFor(el, 'Soup')!.getAttribute('slot')).toBe('image');
      expect(URL.createObjectURL).toHaveBeenCalledTimes(2);
    });

    it('still shows the cards without image when the image answer is not OK', async () => {
      mockFetch({
        [LIST_URL]: () => jsonResponse(RECIPES),
        [thumbUrl('1')]: () => new Response('error', { status: 500 }),
        [thumbUrl('2')]: () => imageResponse(),
      });
      const el = await mountList();
      await vi.waitFor(() => expect(imageFor(el, 'Bread')).not.toBeNull());

      expect(names(el)).toEqual(['Soup', 'Bread']);
      expect(imageFor(el, 'Soup')).toBeNull();
      expect(fetchError).not.toHaveBeenCalled();
    });

    it('still shows the cards without images when the image call fails', async () => {
      const fetchMock = mockFetch({
        [LIST_URL]: () => jsonResponse(RECIPES),
        [thumbUrl('1')]: networkError,
        [thumbUrl('2')]: networkError,
      });
      const el = await mountList();
      await vi.waitFor(() => expect(names(el)).toEqual(['Soup', 'Bread']));
      await vi.waitFor(() => findCall(fetchMock, thumbUrl('2')));
      await el.updateComplete;

      expect(shadow(el).querySelectorAll('img')).toHaveLength(0);
      expect(fetchError).not.toHaveBeenCalled();
    });
  });
});

describe('recipe-list served from a folder', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('BASE_URL', '/pwa-nc-cookbook/');
    configureApi();
    stubObjectUrls();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    resetDom();
  });

  it('opens a clicked recipe under the folder', async () => {
    mockFetch({ [LIST_URL]: () => jsonResponse(RECIPES) });
    const el = await mount<RecipeList>('recipe-list');
    await vi.waitFor(() => expect(names(el)).toEqual(['Soup', 'Bread']));

    const location = { href: '' };
    vi.stubGlobal('location', location);
    (shadow(el).querySelector('sl-card') as HTMLElement).click();

    expect(location.href).toBe('/pwa-nc-cookbook/recipe/1');
  });
});

describe('recipe-list without settings', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    clearApi();
  });
  afterEach(resetDom);

  it('shows the welcome heading and the shared settings prompt and calls no server', async () => {
    const fetchMock = mockFetch({});
    const el = await mount<RecipeList>('recipe-list');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(shadow(el).querySelector('.setup-prompt h2')?.textContent).toBe('Welcome to Nextcloud Cookbook');
    expect(shadow(el).querySelector('.setup-prompt p')?.textContent).toBe(SETTINGS_PROMPT_TEXT);
    expect(SETTINGS_PROMPT_TEXT).toBe('Please configure your API credentials in settings to get started.');
  });
});
