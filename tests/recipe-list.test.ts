import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/components/recipe-list';
import type { RecipeList } from '../src/components/recipe-list';
import { ApiConfig } from '../src/utils/api-config';
import {
  API_URL,
  apiCalls,
  blobResponse,
  expectRequest,
  fetchStub,
  imageInit,
  jsonGetInit,
  jsonResponse,
  networkError,
  textResponse,
} from './helpers/fetch-stub';
import { mount, settle, shadowText } from './helpers/mount';

const LIST_URL = `${API_URL}/api/v1/recipes`;
const thumbUrl = (id: string) => `${API_URL}/api/v1/recipes/${id}/image?size=thumb`;

const RECIPES = [
  { recipe_id: '11', name: 'Pancakes', description: 'Fluffy breakfast' },
  { recipe_id: '22', name: 'Tomato Soup' },
];

function names(el: RecipeList): string[] {
  return [...el.shadowRoot!.querySelectorAll('sl-card h3')].map(h => h.textContent!.trim());
}

function images(el: RecipeList): Array<{ src: string | null; alt: string | null }> {
  return [...el.shadowRoot!.querySelectorAll('img.recipe-image')].map(img => ({
    src: img.getAttribute('src'),
    alt: img.getAttribute('alt'),
  }));
}

describe('recipe-list', () => {
  let fetchErrors: CustomEvent[];
  const onFetchError = (e: Event) => fetchErrors.push(e as CustomEvent);

  beforeEach(() => {
    fetchErrors = [];
    document.addEventListener('fetch-error', onFetchError);
  });

  afterEach(() => {
    document.removeEventListener('fetch-error', onFetchError);
  });

  it('requests the list and each thumbnail with the stored token', async () => {
    expectRequest(LIST_URL, jsonResponse(RECIPES));
    expectRequest(thumbUrl('11'), blobResponse(new Blob(['png-11'], { type: 'image/png' })));
    expectRequest(thumbUrl('22'), blobResponse(new Blob(['png-22'], { type: 'image/png' })));
    const el = await mount<RecipeList>('recipe-list');

    await settle(el, () => expect(images(el)).toHaveLength(2));
    expect(apiCalls()).toEqual([
      [LIST_URL, jsonGetInit()],
      [thumbUrl('11'), imageInit()],
      [thumbUrl('22'), imageInit()],
    ]);
  });

  it('shows recipe names, descriptions and blob thumbnails on a good answer', async () => {
    const blob11 = new Blob(['png-11'], { type: 'image/png' });
    const blob22 = new Blob(['png-22'], { type: 'image/png' });
    expectRequest(LIST_URL, jsonResponse(RECIPES));
    expectRequest(thumbUrl('11'), blobResponse(blob11));
    expectRequest(thumbUrl('22'), blobResponse(blob22));
    const el = await mount<RecipeList>('recipe-list');

    await settle(el, () => expect(images(el)).toHaveLength(2));
    expect(names(el)).toEqual(['Pancakes', 'Tomato Soup']);
    expect(shadowText(el)).toContain('Fluffy breakfast');
    expect(el.shadowRoot!.querySelector('sl-spinner')).toBeNull();
    // Whatever blob the server sends is shown through an object URL. The README
    // notes that the server currently sends its default picture; the app has no
    // way to tell and shows it as-is.
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob11);
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob22);
    const srcs = images(el).map(i => i.src).sort();
    expect(srcs).toEqual(['blob:test/1', 'blob:test/2']);
    expect(images(el).map(i => i.alt).sort()).toEqual(['Pancakes', 'Tomato Soup']);
    expect(fetchErrors).toEqual([]);
  });

  it('revokes the thumbnail object URLs when removed', async () => {
    expectRequest(LIST_URL, jsonResponse([RECIPES[0]]));
    expectRequest(thumbUrl('11'), blobResponse(new Blob(['png'])));
    const el = await mount<RecipeList>('recipe-list');
    await settle(el, () => expect(images(el)).toHaveLength(1));

    el.remove();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test/1');
  });

  it('dispatches fetch-error and shows no recipes when the server answers 500', async () => {
    expectRequest(LIST_URL, textResponse('Internal Server Error', 500));
    const el = await mount<RecipeList>('recipe-list');

    await vi.waitFor(() => expect(fetchErrors).toHaveLength(1));
    await el.updateComplete;
    expect(fetchErrors[0].detail).toBe('Failed to fetch recipes');
    expect(fetchErrors[0].bubbles).toBe(true);
    expect(fetchErrors[0].composed).toBe(true);
    expect(names(el)).toEqual([]);
    expect(el.shadowRoot!.querySelector('.recipe-grid')).not.toBeNull();
    expect(fetchStub()).toHaveBeenCalledWith(LIST_URL, jsonGetInit());
    expect(apiCalls()).toHaveLength(1);
  });

  it('dispatches fetch-error when the server cannot be reached', async () => {
    expectRequest(LIST_URL, networkError());
    const el = await mount<RecipeList>('recipe-list');

    await vi.waitFor(() => expect(fetchErrors).toHaveLength(1));
    await el.updateComplete;
    expect(fetchErrors[0].detail).toBe('Failed to fetch recipes');
    expect(names(el)).toEqual([]);
    expect(el.shadowRoot!.querySelector('sl-spinner')).toBeNull();
    expect(fetchStub()).toHaveBeenCalledWith(LIST_URL, jsonGetInit());
  });

  it('shows the recipe without a picture when the thumbnail answers 500', async () => {
    expectRequest(LIST_URL, jsonResponse([RECIPES[0]]));
    expectRequest(thumbUrl('11'), textResponse('Internal Server Error', 500));
    const el = await mount<RecipeList>('recipe-list');

    await settle(el, () => expect(names(el)).toEqual(['Pancakes']));
    expect(images(el)).toEqual([]);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(fetchErrors).toEqual([]);
    expect(fetchStub()).toHaveBeenCalledWith(thumbUrl('11'), imageInit());
  });

  it('shows the recipe without a picture when the thumbnail cannot be reached', async () => {
    expectRequest(LIST_URL, jsonResponse([RECIPES[0]]));
    expectRequest(thumbUrl('11'), networkError());
    const el = await mount<RecipeList>('recipe-list');

    await settle(el, () => expect(names(el)).toEqual(['Pancakes']));
    expect(images(el)).toEqual([]);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(fetchErrors).toEqual([]);
    expect(fetchStub()).toHaveBeenCalledWith(thumbUrl('11'), imageInit());
  });

  it('asks for settings and makes no request when none are saved', async () => {
    localStorage.clear();
    ApiConfig.load();
    const el = await mount<RecipeList>('recipe-list');

    expect(shadowText(el)).toContain('Please configure your API credentials');
    expect(apiCalls()).toEqual([]);
  });
});
