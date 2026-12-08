import { describe, expect, it } from 'vitest';
import '../src/pages/recipe-detail';
import type { RecipeDetail } from '../src/pages/recipe-detail';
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

const ID = '42';
const RECIPE_URL = `${API_URL}/api/v1/recipes/${ID}`;
const IMAGE_URL = `${API_URL}/api/v1/recipes/${ID}/image?size=full`;

const RECIPE = {
  id: ID,
  name: 'Pancakes',
  description: 'Fluffy breakfast',
  prepTime: 'PT0H15M',
  totalTime: 'PT1H5M',
  recipeYield: 4,
  recipeCategory: 'Breakfast',
  keywords: 'sweet, quick',
  recipeIngredient: ['2 eggs', '200 g flour'],
  recipeInstructions: ['Mix everything', 'Fry in a pan'],
};

function texts(el: RecipeDetail, selector: string): string[] {
  return [...el.shadowRoot!.querySelectorAll(selector)].map(n => n.textContent!.trim());
}

async function mountDetail() {
  return mount<RecipeDetail>('recipe-detail', { recipeId: ID });
}

describe('recipe-detail', () => {
  it('requests the recipe and its full image with the stored token', async () => {
    expectRequest(RECIPE_URL, jsonResponse(RECIPE));
    expectRequest(IMAGE_URL, blobResponse(new Blob(['png'], { type: 'image/png' })));
    const el = await mountDetail();

    await settle(el, () => expect(el.isLoading).toBe(false));
    expect(apiCalls()).toEqual([
      [RECIPE_URL, jsonGetInit()],
      [IMAGE_URL, imageInit()],
    ]);
  });

  it('shows the recipe fields and the blob image on a good answer', async () => {
    const blob = new Blob(['png'], { type: 'image/png' });
    expectRequest(RECIPE_URL, jsonResponse(RECIPE));
    expectRequest(IMAGE_URL, blobResponse(blob));
    const el = await mountDetail();

    await settle(el, () => expect(texts(el, 'h1')).toEqual(['Pancakes']));
    const text = shadowText(el);
    expect(text).toContain('Fluffy breakfast');
    expect(text).toContain('Prep: 15m');
    expect(text).toContain('Total: 1h 5m');
    expect(text).toContain('Serves: 4');
    expect(texts(el, '.recipe-tags sl-tag')).toEqual(['Breakfast', 'sweet', 'quick']);
    expect(
      [...el.shadowRoot!.querySelectorAll('.recipe-tags a')].map(a => a.getAttribute('href'))
    ).toEqual(['/category/Breakfast', '/tag/sweet', '/tag/quick']);
    expect(texts(el, '.ingredients li')).toEqual(['2 eggs', '200 g flour']);
    expect(texts(el, '.instructions li')).toEqual(['Mix everything', 'Fry in a pan']);

    // The image is shown through an object URL of whatever blob the server sends.
    // The README notes the server currently sends its default picture; the app
    // shows that picture as-is.
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    const img = el.shadowRoot!.querySelector('.recipe-header img')!;
    expect(img.getAttribute('src')).toBe('blob:test/1');
    expect(img.getAttribute('alt')).toBe('Pancakes');

    el.remove();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test/1');
  });

  it('shows "Failed to load recipe" when the server answers 500', async () => {
    expectRequest(RECIPE_URL, textResponse('Internal Server Error', 500));
    const el = await mountDetail();

    await settle(el, () => expect(shadowText(el)).toBe('Failed to load recipe'));
    expect(apiCalls()).toEqual([[RECIPE_URL, jsonGetInit()]]);
  });

  it('shows "Failed to load recipe" when the server cannot be reached', async () => {
    expectRequest(RECIPE_URL, networkError());
    const el = await mountDetail();

    await settle(el, () => expect(shadowText(el)).toBe('Failed to load recipe'));
    expect(fetchStub()).toHaveBeenCalledWith(RECIPE_URL, jsonGetInit());
  });

  it('shows the recipe without a picture when the image answers 500', async () => {
    expectRequest(RECIPE_URL, jsonResponse(RECIPE));
    expectRequest(IMAGE_URL, textResponse('Internal Server Error', 500));
    const el = await mountDetail();

    await settle(el, () => expect(texts(el, 'h1')).toEqual(['Pancakes']));
    expect(el.shadowRoot!.querySelector('img')).toBeNull();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(fetchStub()).toHaveBeenCalledWith(IMAGE_URL, imageInit());
  });

  it('shows the recipe without a picture when the image cannot be reached', async () => {
    expectRequest(RECIPE_URL, jsonResponse(RECIPE));
    expectRequest(IMAGE_URL, networkError());
    const el = await mountDetail();

    await settle(el, () => expect(texts(el, 'h1')).toEqual(['Pancakes']));
    expect(el.shadowRoot!.querySelector('img')).toBeNull();
    expect(shadowText(el)).not.toContain('Failed to load recipe');
    expect(fetchStub()).toHaveBeenCalledWith(IMAGE_URL, imageInit());
  });
});
