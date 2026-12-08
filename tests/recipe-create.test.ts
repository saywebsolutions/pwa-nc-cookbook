import { describe, expect, it } from 'vitest';
import '../src/pages/recipe-create';
import type { RecipeCreate } from '../src/pages/recipe-create';
import {
  API_URL,
  TOKEN,
  apiCalls,
  expectRequest,
  fetchStub,
  networkError,
  textResponse,
} from './helpers/fetch-stub';
import { mount, settle } from './helpers/mount';

const CREATE_URL = `${API_URL}/api/v1/recipes`;

const FORM_RECIPE = {
  name: 'Pancakes',
  recipeIngredient: ['2 eggs', '200 g flour'],
  recipeInstructions: ['Mix everything', 'Fry in a pan'],
};

function createInit(body: string) {
  return {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${TOKEN}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body,
    mode: 'cors',
    credentials: 'omit',
  };
}

async function submit(el: RecipeCreate, value: string) {
  const textarea = el.shadowRoot!.querySelector('sl-textarea') as HTMLElement & { value: string };
  textarea.value = value;
  (el.shadowRoot!.querySelector('sl-button') as HTMLElement).click();
}

function responseText(el: RecipeCreate): string {
  return el.shadowRoot!.querySelector('.response')!.textContent!;
}

describe('recipe-create', () => {
  it('posts the pasted JSON as the request body with the stored token', async () => {
    expectRequest(CREATE_URL, textResponse('123'));
    const el = await mount<RecipeCreate>('recipe-create');
    await el.updateComplete;

    // Pasted with extra whitespace: the app re-serialises it with JSON.stringify.
    await submit(el, JSON.stringify(FORM_RECIPE, null, 2));

    await settle(el, () => expect(responseText(el)).toBe('123'));
    expect(apiCalls()).toEqual([[CREATE_URL, createInit(JSON.stringify(FORM_RECIPE))]]);
  });

  it('shows the server answer (the new recipe id) after a successful response', async () => {
    expectRequest(CREATE_URL, textResponse('123'));
    const el = await mount<RecipeCreate>('recipe-create');
    await el.updateComplete;

    await submit(el, JSON.stringify(FORM_RECIPE));

    await settle(el, () => expect(responseText(el)).toBe('123'));
    // The form is left as it is; there is no navigation.
    expect((el.shadowRoot!.querySelector('sl-textarea') as any).value).toBe(
      JSON.stringify(FORM_RECIPE)
    );
  });

  it('shows the raw error body when the server answers 500 (status is not checked today)', async () => {
    expectRequest(CREATE_URL, textResponse('{"msg":"Recipe could not be saved"}', 500));
    const el = await mount<RecipeCreate>('recipe-create');
    await el.updateComplete;

    await submit(el, JSON.stringify(FORM_RECIPE));

    await settle(el, () =>
      expect(responseText(el)).toBe('{"msg":"Recipe could not be saved"}')
    );
    expect(fetchStub()).toHaveBeenCalledWith(CREATE_URL, createInit(JSON.stringify(FORM_RECIPE)));
  });

  it('shows "Error: Failed to fetch" when the server cannot be reached', async () => {
    expectRequest(CREATE_URL, networkError());
    const el = await mount<RecipeCreate>('recipe-create');
    await el.updateComplete;

    await submit(el, JSON.stringify(FORM_RECIPE));

    await settle(el, () => expect(responseText(el)).toBe('Error: Failed to fetch'));
    expect(fetchStub()).toHaveBeenCalledWith(CREATE_URL, createInit(JSON.stringify(FORM_RECIPE)));
  });

  it('shows a parse error and sends nothing when the pasted text is not JSON', async () => {
    const el = await mount<RecipeCreate>('recipe-create');
    await el.updateComplete;

    await submit(el, 'not json');

    await settle(el, () => expect(responseText(el)).toMatch(/^Error: /));
    expect(apiCalls()).toEqual([]);
  });
});
