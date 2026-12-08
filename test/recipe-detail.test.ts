import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/pages/recipe-detail';
import type { RecipeDetail } from '../src/pages/recipe-detail';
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

const RECIPE_URL = `${API_URL}/api/v1/recipes/42`;
const IMAGE_URL = `${API_URL}/api/v1/recipes/42/image?size=full`;

const RECIPE = {
  id: '42',
  name: 'Tomato Soup',
  description: 'A warm soup',
  prepTime: 'PT0H15M',
  totalTime: 'PT1H30M',
  recipeYield: 4,
  recipeCategory: 'Soups',
  keywords: 'tomato, easy',
  recipeIngredient: ['4 tomatoes', '1 onion'],
  recipeInstructions: ['Chop', 'Cook'],
};

const text = (el: RecipeDetail) => shadow(el).textContent ?? '';

describe('recipe-detail', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    configureApi();
    stubObjectUrls();
  });
  afterEach(resetDom);

  const mountDetail = () => mount<RecipeDetail>('recipe-detail', { recipeId: '42' });

  describe('recipe call', () => {
    it('sends GET to /api/v1/recipes/<id> with the Basic token', async () => {
      const fetchMock = mockFetch({ [RECIPE_URL]: () => jsonResponse(RECIPE) });
      const el = await mountDetail();
      await vi.waitFor(() => expect(el.isLoading).toBe(false));

      const [, init] = findCall(fetchMock, RECIPE_URL);
      expect(init.method ?? 'GET').toBe('GET');
      const headers = headersOf(init);
      expect(headers['authorization']).toBe(`Basic ${TOKEN}`);
      expect(headers['accept']).toBe('application/json');
      expect(init.mode).toBe('cors');
      expect(init.credentials).toBe('omit');
    });

    it('shows the recipe name and content from a good answer', async () => {
      mockFetch({ [RECIPE_URL]: () => jsonResponse(RECIPE) });
      const el = await mountDetail();
      await vi.waitFor(() => expect(shadow(el).querySelector('h1')?.textContent).toBe('Tomato Soup'));

      const root = shadow(el);
      expect(text(el)).toContain('A warm soup');
      expect(text(el)).toContain('Prep: 15m');
      expect(text(el)).toContain('Total: 1h 30m');
      expect(text(el)).toContain('Serves: 4');
      expect([...root.querySelectorAll('.ingredients li')].map((li) => li.textContent?.trim())).toEqual([
        '4 tomatoes',
        '1 onion',
      ]);
      expect([...root.querySelectorAll('.instructions li')].map((li) => li.textContent?.trim())).toEqual([
        'Chop',
        'Cook',
      ]);
      const links = [...root.querySelectorAll('.recipe-tags a')].map((a) => a.getAttribute('href'));
      expect(links).toEqual(['/category/Soups', '/tag/tomato', '/tag/easy']);
    });

    it('shows "Failed to load recipe" on a non-OK answer', async () => {
      const fetchMock = mockFetch({ [RECIPE_URL]: () => jsonResponse({ message: 'nope' }, 404) });
      const el = await mountDetail();
      await vi.waitFor(() => expect(text(el)).toContain('Failed to load recipe'));

      expect(shadow(el).querySelector('h1')).toBeNull();
      expect(fetchMock.mock.calls.some(([input]) => String(input) === IMAGE_URL)).toBe(false);
    });

    it('shows "Failed to load recipe" when the server cannot be reached', async () => {
      mockFetch({ [RECIPE_URL]: networkError });
      const el = await mountDetail();
      await vi.waitFor(() => expect(text(el)).toContain('Failed to load recipe'));

      expect(shadow(el).querySelector('h1')).toBeNull();
    });
  });

  describe('full image', () => {
    it('requests the full image with the Basic token', async () => {
      const fetchMock = mockFetch({
        [RECIPE_URL]: () => jsonResponse(RECIPE),
        [IMAGE_URL]: () => imageResponse(),
      });
      const el = await mountDetail();
      await vi.waitFor(() => expect(el.isLoading).toBe(false));

      const [, init] = findCall(fetchMock, IMAGE_URL);
      expect(headersOf(init)['authorization']).toBe(`Basic ${TOKEN}`);
      expect(init.mode).toBe('cors');
      expect(init.credentials).toBe('omit');
    });

    it('shows an image returned by the server in the header', async () => {
      // The README notes the server currently answers with its default PNG;
      // the app shows whatever image comes back.
      mockFetch({
        [RECIPE_URL]: () => jsonResponse(RECIPE),
        [IMAGE_URL]: () => imageResponse(),
      });
      const el = await mountDetail();
      await vi.waitFor(() => expect(shadow(el).querySelector('.recipe-header img')).not.toBeNull());

      const img = shadow(el).querySelector('.recipe-header img')!;
      expect(img.getAttribute('src')).toMatch(/^blob:fake-\d+$/);
      expect(img.getAttribute('alt')).toBe('Tomato Soup');
    });

    it('shows the recipe without image when the image answer is not OK', async () => {
      mockFetch({
        [RECIPE_URL]: () => jsonResponse(RECIPE),
        [IMAGE_URL]: () => new Response('error', { status: 500 }),
      });
      const el = await mountDetail();
      await vi.waitFor(() => expect(shadow(el).querySelector('h1')?.textContent).toBe('Tomato Soup'));

      expect(shadow(el).querySelector('img')).toBeNull();
      expect(text(el)).not.toContain('Failed to load recipe');
    });

    it('shows the recipe without image when the image call fails', async () => {
      mockFetch({
        [RECIPE_URL]: () => jsonResponse(RECIPE),
        [IMAGE_URL]: networkError,
      });
      const el = await mountDetail();
      await vi.waitFor(() => expect(shadow(el).querySelector('h1')?.textContent).toBe('Tomato Soup'));

      expect(shadow(el).querySelector('img')).toBeNull();
      expect(text(el)).not.toContain('Failed to load recipe');
    });
  });
});

describe('recipe-detail served from a folder', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.stubEnv('BASE_URL', '/pwa-nc-cookbook/');
    configureApi();
    stubObjectUrls();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    resetDom();
  });

  it('links the category and tags under the folder', async () => {
    mockFetch({ [RECIPE_URL]: () => jsonResponse({ ...RECIPE, recipeCategory: 'Main dishes' }) });
    const el = await mount<RecipeDetail>('recipe-detail', { recipeId: '42' });
    await vi.waitFor(() => expect(shadow(el).querySelector('h1')?.textContent).toBe('Tomato Soup'));

    const links = [...shadow(el).querySelectorAll('.recipe-tags a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual([
      '/pwa-nc-cookbook/category/Main%20dishes',
      '/pwa-nc-cookbook/tag/tomato',
      '/pwa-nc-cookbook/tag/easy',
    ]);
  });
});

describe('recipe-detail without settings', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    clearApi();
    stubObjectUrls();
  });
  afterEach(resetDom);

  it('requests neither the recipe nor the image and shows the settings prompt', async () => {
    const fetchMock = mockFetch({
      [RECIPE_URL]: () => jsonResponse(RECIPE),
      [IMAGE_URL]: () => imageResponse(),
    });
    const el = await mount<RecipeDetail>('recipe-detail', { recipeId: '42' });
    await el.updateComplete;

    expect(fetchMock).not.toHaveBeenCalled();
    expect(shadow(el).querySelector('.setup-prompt')?.textContent?.trim()).toBe(SETTINGS_PROMPT_TEXT);
    expect(shadow(el).querySelector('sl-spinner')).toBeNull();
    expect(text(el)).not.toContain('Failed to load recipe');
  });
});
