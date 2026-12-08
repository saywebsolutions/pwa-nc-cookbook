import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/components/random-recipe';
import '../src/pages/app-home';
import {
  ERROR_TEXT,
  NO_MATCH_TEXT,
  ingredientStoreKey,
  loadIngredientStore,
  parseIngredients,
  recipeMatches,
  type RandomRecipe,
} from '../src/components/random-recipe';
import type { AppHome } from '../src/pages/app-home';
import { ApiConfig } from '../src/utils/api-config';
import {
  API_URL,
  TOKEN,
  clearApi,
  configureApi,
  configureLegacyApi,
  findCall,
  headersOf,
  jsonResponse,
  mockFetch,
  mount,
  networkError,
  resetDom,
  shadow,
  stubObjectUrls,
} from './helpers';

const LIST_URL = `${API_URL}/api/v1/recipes`;
const detailUrl = (id: string) => `${API_URL}/api/v1/recipes/${id}`;

const LIST = [
  { recipe_id: '1', name: 'Chicken rice', dateModified: '2026-01-01T10:00:00+0000' },
  { recipe_id: '2', name: 'Tomato soup', dateModified: '2026-01-02T10:00:00+0000' },
  { recipe_id: '3', name: 'Chicken salad', dateModified: '2026-01-03T10:00:00+0000' },
];
const DETAILS: Record<string, unknown> = {
  '1': { id: '1', recipeIngredient: ['500 g Chicken thighs', '200 g basmati rice'] },
  '2': { id: '2', recipeIngredient: ['2 ripe tomatoes, chopped', '1 onion'] },
  '3': { id: '3', recipeIngredient: ['1 chicken breast', 'lettuce', '1 tomato'] },
};

function server(overrides: Record<string, () => Response | Promise<Response>> = {}) {
  return mockFetch({
    [LIST_URL]: () => jsonResponse(LIST),
    ...Object.fromEntries(Object.keys(DETAILS).map((id) => [detailUrl(id), () => jsonResponse(DETAILS[id])])),
    ...overrides,
  });
}

const button = (el: RandomRecipe) => shadow(el).querySelector('sl-button') as HTMLElement & {
  loading: boolean;
  disabled: boolean;
};
const message = (el: RandomRecipe) => shadow(el).querySelector('.message')?.textContent?.trim() ?? '';

function typeIngredients(el: RandomRecipe, value: string) {
  const input = shadow(el).querySelector('sl-input') as HTMLElement & { value: string };
  input.value = value;
  input.dispatchEvent(new Event('sl-input'));
}

describe('parseIngredients', () => {
  it('splits on commas, trims and drops empty entries', () => {
    expect(parseIngredients('chicken, rice')).toEqual(['chicken', 'rice']);
    expect(parseIngredients('  tomato ')).toEqual(['tomato']);
    expect(parseIngredients(' , chicken,, rice , ')).toEqual(['chicken', 'rice']);
    expect(parseIngredients('')).toEqual([]);
    expect(parseIngredients('  ,  ')).toEqual([]);
  });
});

describe('recipeMatches', () => {
  it('matches an ingredient inside a line, ignoring case', () => {
    expect(recipeMatches(['2 ripe tomatoes, chopped'], ['tomato'])).toBe(true);
    expect(recipeMatches(['2 Ripe TOMATOES'], ['tomato'])).toBe(true);
    expect(recipeMatches(['1 onion'], ['TOMATO'])).toBe(false);
  });

  it('needs every ingredient to match', () => {
    const lines = ['500 g chicken', '200 g rice'];
    expect(recipeMatches(lines, ['chicken', 'rice'])).toBe(true);
    expect(recipeMatches(lines, ['chicken', 'potato'])).toBe(false);
  });

  it('treats missing ingredient lines as no match', () => {
    expect(recipeMatches(undefined, ['chicken'])).toBe(false);
    expect(recipeMatches([], ['chicken'])).toBe(false);
  });
});

describe('random-recipe', () => {
  let location: { href: string };

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    configureApi();
    location = { href: '' };
    vi.stubGlobal('location', location);
  });
  afterEach(() => {
    resetDom();
  });

  it('opens a recipe that has every ingredient, loading details with the Basic token', async () => {
    const fetchMock = server();
    const el = await mount<RandomRecipe>('random-recipe');
    typeIngredients(el, 'Chicken, RICE');
    await el.updateComplete;
    button(el).click();

    await vi.waitFor(() => expect(location.href).toBe('/recipe/1'));
    for (const url of [LIST_URL, detailUrl('1'), detailUrl('2'), detailUrl('3')]) {
      const [, init] = findCall(fetchMock, url);
      expect(headersOf(init)['authorization']).toBe(`Basic ${TOKEN}`);
      expect(init.mode).toBe('cors');
      expect(init.credentials).toBe('omit');
    }
    expect(message(el)).toBe('');
  });

  it('picks at random among the matching recipes and can pick again', async () => {
    server();
    const el = await mount<RandomRecipe>('random-recipe');
    typeIngredients(el, 'tomato');
    await el.updateComplete;

    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    button(el).click();
    await vi.waitFor(() => expect(location.href).toBe('/recipe/2'));
    await vi.waitFor(() => expect(el.isWorking).toBe(false));

    random.mockReturnValue(0.99);
    button(el).click();
    await vi.waitFor(() => expect(location.href).toBe('/recipe/3'));
  });

  it('picks any recipe from the list without loading details when no ingredient is entered', async () => {
    const fetchMock = server();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const el = await mount<RandomRecipe>('random-recipe');
    typeIngredients(el, ' , ');
    await el.updateComplete;
    button(el).click();

    await vi.waitFor(() => expect(location.href).toBe('/recipe/2'));
    expect(fetchMock.mock.calls.map(([u]) => String(u))).toEqual([LIST_URL]);
  });

  it('says so plainly and opens nothing when no recipe has all ingredients', async () => {
    server();
    const el = await mount<RandomRecipe>('random-recipe');
    typeIngredients(el, 'chicken, tomato, potato');
    await el.updateComplete;
    button(el).click();

    await vi.waitFor(() => expect(message(el)).toBe(NO_MATCH_TEXT));
    expect(location.href).toBe('');
    expect(button(el).disabled).toBe(false);
  });

  it('shows a plain error when the recipe list answers with an error, and works again after', async () => {
    server({ [LIST_URL]: () => jsonResponse({ message: 'nope' }, 500) });
    const el = await mount<RandomRecipe>('random-recipe');
    typeIngredients(el, 'chicken');
    await el.updateComplete;
    button(el).click();

    await vi.waitFor(() => expect(message(el)).toBe(ERROR_TEXT));
    expect(location.href).toBe('');
    expect(button(el).disabled).toBe(false);
    expect(button(el).loading).toBe(false);

    server();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    button(el).click();
    await vi.waitFor(() => expect(location.href).toBe('/recipe/1'));
  });

  it('still picks among the other recipes when one recipe answers with an error', async () => {
    server({ [detailUrl('1')]: () => jsonResponse({ message: 'nope' }, 500) });
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const el = await mount<RandomRecipe>('random-recipe');
    typeIngredients(el, 'chicken');
    await el.updateComplete;
    button(el).click();

    await vi.waitFor(() => expect(location.href).toBe('/recipe/3'));
    expect(message(el)).toBe('');
  });

  it('shows a plain error when the server cannot be reached', async () => {
    server({ [LIST_URL]: networkError });
    const el = await mount<RandomRecipe>('random-recipe');
    button(el).click();

    await vi.waitFor(() => expect(message(el)).toBe(ERROR_TEXT));
    expect(button(el).disabled).toBe(false);
  });

  it('shows that it is working and cannot be pressed again meanwhile', async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const fetchMock = server({
      [LIST_URL]: async () => {
        await held;
        return jsonResponse(LIST);
      },
    });
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const el = await mount<RandomRecipe>('random-recipe');
    button(el).click();
    await el.updateComplete;

    expect(button(el).loading).toBe(true);
    expect(button(el).disabled).toBe(true);
    await el.pickRecipe();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    release();
    await vi.waitFor(() => expect(location.href).toBe('/recipe/1'));
    await el.updateComplete;
    expect(button(el).loading).toBe(false);
    expect(button(el).disabled).toBe(false);
  });
});

describe('random-recipe saved ingredients', () => {
  let location: { href: string };

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    configureApi();
    location = { href: '' };
    vi.stubGlobal('location', location);
  });
  afterEach(resetDom);

  const urlsOf = (fetchMock: ReturnType<typeof server>) => fetchMock.mock.calls.map(([u]) => String(u)).sort();

  async function press(el: RandomRecipe, ingredients = 'chicken') {
    location.href = '';
    typeIngredients(el, ingredients);
    await el.updateComplete;
    button(el).click();
    await vi.waitFor(() => expect(el.isWorking).toBe(true));
    await vi.waitFor(() => expect(el.isWorking).toBe(false));
  }

  it('the first press loads every recipe and saves its lines with the change date', async () => {
    const fetchMock = server();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el);

    expect(location.href).toBe('/recipe/1');
    expect(urlsOf(fetchMock)).toEqual([LIST_URL, detailUrl('1'), detailUrl('2'), detailUrl('3')].sort());
    expect(loadIngredientStore()).toEqual({
      '1': { dateModified: LIST[0].dateModified, ingredients: DETAILS['1'].recipeIngredient },
      '2': { dateModified: LIST[1].dateModified, ingredients: DETAILS['2'].recipeIngredient },
      '3': { dateModified: LIST[2].dateModified, ingredients: DETAILS['3'].recipeIngredient },
    });
  });

  it('a second press with no changes loads only the list and still matches', async () => {
    server();
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el);

    const fetchMock = server();
    await press(el, 'TOMATO');
    expect(fetchMock.mock.calls.map(([u]) => String(u))).toEqual([LIST_URL]);
    expect(location.href).toBe('/recipe/3');
  });

  it('a press after one recipe changes or is added loads only that recipe', async () => {
    server();
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el);

    const changedList = [
      LIST[0],
      { ...LIST[1], dateModified: '2026-02-01T10:00:00+0000' },
      LIST[2],
      { recipe_id: '4', name: 'Potato bake', dateModified: '2026-02-02T10:00:00+0000' },
    ];
    const fetchMock = server({
      [LIST_URL]: () => jsonResponse(changedList),
      [detailUrl('2')]: () => jsonResponse({ id: '2', recipeIngredient: ['3 potatoes', 'chicken stock'] }),
      [detailUrl('4')]: () => jsonResponse({ id: '4', recipeIngredient: ['1 kg potatoes'] }),
    });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    await press(el, 'potato');

    expect(urlsOf(fetchMock)).toEqual([LIST_URL, detailUrl('2'), detailUrl('4')].sort());
    expect(location.href).toBe('/recipe/4');
    const saved = loadIngredientStore();
    expect(saved['2']).toEqual({ dateModified: '2026-02-01T10:00:00+0000', ingredients: ['3 potatoes', 'chicken stock'] });
    expect(saved['4'].ingredients).toEqual(['1 kg potatoes']);
  });

  it('drops a deleted recipe from the saved data and never picks it', async () => {
    server();
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el);

    const fetchMock = server({ [LIST_URL]: () => jsonResponse([LIST[0], LIST[1]]) });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    await press(el, 'chicken');

    expect(fetchMock.mock.calls.map(([u]) => String(u))).toEqual([LIST_URL]);
    expect(location.href).toBe('/recipe/1');
    expect(Object.keys(loadIngredientStore()).sort()).toEqual(['1', '2']);
  });

  it('keeps the saved data after a reload', async () => {
    server();
    const first = await mount<RandomRecipe>('random-recipe');
    await press(first);
    resetDom();

    // A reload: settings are read again from storage and a fresh element is made.
    ApiConfig.load();
    const fetchMock = server();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el, 'tomato');

    expect(fetchMock.mock.calls.map(([u]) => String(u))).toEqual([LIST_URL]);
    expect(location.href).toBe('/recipe/2');
  });

  it('keeps saved data apart for each server address and username', async () => {
    server();
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el);
    const firstKey = ingredientStoreKey();

    ApiConfig.saveCredentials('baker', 'app-pass');
    expect(ingredientStoreKey()).not.toBe(firstKey);
    expect(loadIngredientStore()).toEqual({});
    let fetchMock = server();
    await press(el);
    expect(fetchMock).toHaveBeenCalledTimes(4);

    ApiConfig.saveUrl('https://other.example/apps/cookbook');
    expect(loadIngredientStore()).toEqual({});

    ApiConfig.saveUrl(API_URL);
    ApiConfig.saveCredentials('cook', 'app-pass');
    expect(ingredientStoreKey()).toBe(firstKey);
    fetchMock = server();
    await press(el);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses the username inside an old-style token', async () => {
    configureLegacyApi(API_URL, btoa('cook:x'));
    const legacyKey = ingredientStoreKey();
    configureApi();
    expect(ingredientStoreKey()).toBe(legacyKey);
  });

  it('saves the reads that worked, leaves out a failed one, and reads it again on the next press', async () => {
    server();
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el);

    const list = [{ ...LIST[0], dateModified: 'changed' }, LIST[1], { recipe_id: '9', dateModified: 'x' }];
    server({
      [LIST_URL]: () => jsonResponse(list),
      [detailUrl('1')]: () => jsonResponse({ id: '1', recipeIngredient: ['1 chicken leg'] }),
      [detailUrl('9')]: () => jsonResponse({ message: 'nope' }, 500),
    });
    await press(el);
    expect(message(el)).toBe('');
    expect(location.href).toBe('/recipe/1');
    const store = loadIngredientStore();
    expect(Object.keys(store).sort()).toEqual(['1', '2']);
    expect(store['1']).toEqual({ dateModified: 'changed', ingredients: ['1 chicken leg'] });

    const fetchMock = server({
      [LIST_URL]: () => jsonResponse(list),
      [detailUrl('9')]: () => jsonResponse({ id: '9', recipeIngredient: ['1 chicken wing'] }),
    });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    await press(el);
    expect(fetchMock.mock.calls.map(([u]) => String(u))).toEqual([LIST_URL, detailUrl('9')]);
    expect(location.href).toBe('/recipe/9');
    expect(message(el)).toBe('');
  });

  it('leaves the saved data unchanged when the list fails', async () => {
    server();
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el);
    const before = localStorage.getItem(ingredientStoreKey());

    server({ [LIST_URL]: networkError });
    await press(el);
    expect(message(el)).toBe(ERROR_TEXT);
    expect(location.href).toBe('');
    expect(localStorage.getItem(ingredientStoreKey())).toBe(before);
  });

  it('reads details again when the saved data is broken', async () => {
    localStorage.setItem(ingredientStoreKey(), '{not json');
    const fetchMock = server();
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(Object.keys(loadIngredientStore()).sort()).toEqual(['1', '2', '3']);
  });
});

describe('app-home random recipe', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    stubObjectUrls();
  });
  afterEach(resetDom);

  it('shows the ingredient box and button above the recipe list when set up', async () => {
    configureApi();
    mockFetch({ [LIST_URL]: () => jsonResponse([]) });
    const el = await mount<AppHome>('app-home');

    const main = shadow(el).querySelector('main')!;
    const children = [...main.children].map((c) => c.tagName.toLowerCase());
    expect(children.indexOf('random-recipe')).toBeGreaterThanOrEqual(0);
    expect(children.indexOf('random-recipe')).toBeLessThan(children.indexOf('recipe-list'));
    const picker = main.querySelector('random-recipe') as RandomRecipe;
    await picker.updateComplete;
    expect(shadow(picker).querySelector('sl-input')).not.toBeNull();
    expect(button(picker).textContent?.trim()).toBe('Random recipe');
  });

  it('hides it when the server or login is not set up', async () => {
    clearApi();
    mockFetch({});
    const el = await mount<AppHome>('app-home');

    expect(shadow(el).querySelector('random-recipe')).toBeNull();
  });
});
