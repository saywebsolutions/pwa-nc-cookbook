import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/components/random-recipe';
import { ERROR_TEXT, loadIngredientStore, type RandomRecipe } from '../src/components/random-recipe';
import { API_URL, configureApi, jsonResponse, mockFetch, mount, resetDom, shadow } from './helpers';

const LIST_URL = `${API_URL}/api/v1/recipes`;
const detailUrl = (id: string) => `${API_URL}/api/v1/recipes/${id}`;

const LIST = [
  { recipe_id: '1', name: 'Chicken rice', dateModified: '2026-01-01T10:00:00+0000' },
  { recipe_id: '2', name: 'Tomato soup', dateModified: null },
  { recipe_id: '3', name: 'Chicken salad', dateModified: null },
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

const button = (el: RandomRecipe) => shadow(el).querySelector('sl-button') as HTMLElement;
const message = (el: RandomRecipe) => shadow(el).querySelector('.message')?.textContent?.trim() ?? '';

describe('random-recipe undated and failing recipes', () => {
  let location: { href: string };

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    configureApi();
    location = { href: '' };
    vi.stubGlobal('location', location);
  });
  afterEach(resetDom);

  async function press(el: RandomRecipe, ingredients = 'chicken') {
    location.href = '';
    const input = shadow(el).querySelector('sl-input') as HTMLElement & { value: string };
    input.value = ingredients;
    input.dispatchEvent(new Event('sl-input'));
    await el.updateComplete;
    button(el).click();
    await vi.waitFor(() => expect(el.isWorking).toBe(true));
    await vi.waitFor(() => expect(el.isWorking).toBe(false));
  }

  it('does not read undated recipes again once their ingredients are saved', async () => {
    server();
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el);

    const fetchMock = server();
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    await press(el, 'tomato');
    expect(fetchMock.mock.calls.map(([u]) => String(u))).toEqual([LIST_URL]);
    expect(location.href).toBe('/recipe/3');
  });

  it('leaves out a recipe the server cannot read and still picks among the rest', async () => {
    server({ [detailUrl('3')]: () => jsonResponse({ message: 'nope' }, 500) });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el, 'chicken');

    expect(message(el)).not.toBe(ERROR_TEXT);
    expect(location.href).toBe('/recipe/1');
    expect(loadIngredientStore()['3']).toBeUndefined();

    const fetchMock = server();
    await press(el, 'chicken');
    expect(fetchMock.mock.calls.map(([u]) => String(u))).toContain(detailUrl('3'));
    expect(location.href).toBe('/recipe/3');
  });
});
