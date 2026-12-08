import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/components/random-recipe';
import '../src/pages/app-home';
import {
  ERROR_TEXT,
  NO_MATCH_TEXT,
  parseIngredients,
  recipeMatches,
  type RandomRecipe,
} from '../src/components/random-recipe';
import type { AppHome } from '../src/pages/app-home';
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
  stubObjectUrls,
} from './helpers';

const LIST_URL = `${API_URL}/api/v1/recipes`;
const detailUrl = (id: string) => `${API_URL}/api/v1/recipes/${id}`;

const LIST = [
  { recipe_id: '1', name: 'Chicken rice' },
  { recipe_id: '2', name: 'Tomato soup' },
  { recipe_id: '3', name: 'Chicken salad' },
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

  it('shows a plain error when the server answers with an error, and works again after', async () => {
    server({ [detailUrl('2')]: () => jsonResponse({ message: 'nope' }, 500) });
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
