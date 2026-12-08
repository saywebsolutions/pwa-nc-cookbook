import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/components/random-recipe';
import { loadIngredientStore, type RandomRecipe } from '../src/components/random-recipe';
import { API_URL, configureApi, jsonResponse, mockFetch, mount, resetDom, shadow } from './helpers';

const LIST_URL = `${API_URL}/api/v1/recipes`;
const detailUrl = (id: string) => `${API_URL}/api/v1/recipes/${id}`;

const LIST = [
  { recipe_id: '1', name: 'Chicken rice', dateModified: '2026-01-01T10:00:00+0000' },
  { recipe_id: '2', name: 'Chicken soup', dateModified: null },
  { recipe_id: '3', name: 'Chicken salad', dateModified: '2026-01-03T10:00:00+0000' },
];
const DETAILS: Record<string, unknown> = {
  '1': { id: '1', recipeIngredient: ['500 g chicken thighs', '200 g rice'] },
  '2': { id: '2', recipeIngredient: ['1 chicken', '1 onion'] },
  '3': { id: '3', recipeIngredient: ['1 chicken breast', 'lettuce'] },
};

function server(overrides: Record<string, () => Response | Promise<Response>> = {}) {
  return mockFetch({
    [LIST_URL]: () => jsonResponse(LIST),
    ...Object.fromEntries(Object.keys(DETAILS).map((id) => [detailUrl(id), () => jsonResponse(DETAILS[id])])),
    ...overrides,
  });
}

const message = (el: RandomRecipe) => shadow(el).querySelector('.message')?.textContent?.trim() ?? '';
const urlsOf = (fetchMock: ReturnType<typeof server>) => fetchMock.mock.calls.map(([u]) => String(u)).sort();

describe('random-recipe re-reads and failed recipe reads (#22)', () => {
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
    (shadow(el).querySelector('sl-button') as HTMLElement).click();
    await vi.waitFor(() => expect(el.isWorking).toBe(true));
    await vi.waitFor(() => expect(el.isWorking).toBe(false));
  }

  it('does not read a recipe with no change date again once its lines are saved', async () => {
    server();
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el);
    expect(loadIngredientStore()['2']).toEqual({ dateModified: '', ingredients: ['1 chicken', '1 onion'] });

    const fetchMock = server();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await press(el, 'onion');
    expect(urlsOf(fetchMock)).toEqual([LIST_URL]);
    expect(location.href).toBe('/recipe/2');
  });

  it('leaves out a recipe that cannot be read, still picks among the others, and reads it again next press', async () => {
    server({ [detailUrl('3')]: () => jsonResponse({ message: 'nope' }, 500) });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const el = await mount<RandomRecipe>('random-recipe');
    await press(el);

    expect(message(el)).toBe('');
    expect(['/recipe/1', '/recipe/2']).toContain(location.href);
    expect(loadIngredientStore()['3']).toBeUndefined();

    const fetchMock = server();
    await press(el);
    expect(urlsOf(fetchMock)).toEqual([LIST_URL, detailUrl('3')].sort());
    expect(location.href).toBe('/recipe/3');
  });
});
