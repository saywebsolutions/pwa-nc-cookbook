import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/pages/recipe-create';
import type { RecipeCreate } from '../src/pages/recipe-create';
import { SETTINGS_PROMPT_TEXT } from '../src/components/settings-prompt';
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
} from './helpers';

const CREATE_URL = `${API_URL}/api/v1/recipes`;
const RECIPE_JSON = '{\n  "name": "Pancakes",\n  "recipeIngredient": ["flour", "milk"]\n}';

async function mountCreate(): Promise<RecipeCreate> {
  const el = await mount<RecipeCreate>('recipe-create');
  // firstUpdated awaits ApiConfig.load() before the page accepts a submit.
  await vi.waitFor(() => expect((el as unknown as { apiReady: boolean }).apiReady).toBe(true));
  return el;
}

async function submit(el: RecipeCreate, json: string): Promise<void> {
  const textarea = shadow(el).querySelector('sl-textarea') as HTMLElement & { value: string };
  textarea.value = json;
  (shadow(el).querySelector('sl-button') as HTMLElement).click();
}

const responseText = (el: RecipeCreate) => shadow(el).querySelector('.response')?.textContent ?? '';

describe('recipe-create', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    configureApi();
  });
  afterEach(resetDom);

  it('sends POST to /api/v1/recipes with the token, JSON headers and the textarea JSON', async () => {
    const fetchMock = mockFetch({ [CREATE_URL]: () => new Response('42', { status: 200 }) });
    const el = await mountCreate();
    await submit(el, RECIPE_JSON);
    await vi.waitFor(() => expect(responseText(el)).toBe('42'));

    const [, init] = findCall(fetchMock, CREATE_URL);
    expect(init.method).toBe('POST');
    const headers = headersOf(init);
    expect(headers['authorization']).toBe(`Basic ${TOKEN}`);
    expect(headers['content-type']).toBe('application/json');
    expect(headers['accept']).toBe('application/json');
    expect(init.mode).toBe('cors');
    expect(init.credentials).toBe('omit');
    // The JSON is parsed and stringified again, so whitespace is dropped.
    expect(init.body).toBe(JSON.stringify(JSON.parse(RECIPE_JSON)));
  });

  it('shows the response text in .response', async () => {
    mockFetch({ [CREATE_URL]: () => new Response('1234', { status: 200 }) });
    const el = await mountCreate();
    await submit(el, RECIPE_JSON);
    await vi.waitFor(() => expect(responseText(el)).toBe('1234'));
  });

  it('shows an error answer as a failure with the status and the server message', async () => {
    mockFetch({ [CREATE_URL]: () => jsonResponse({ msg: 'Recipe name is missing' }, 422) });
    const el = await mountCreate();
    await submit(el, RECIPE_JSON);
    await vi.waitFor(() => {
      const text = responseText(el);
      expect(text).toMatch(/^Error/);
      expect(text).toContain('422');
      expect(text).toContain('Recipe name is missing');
    });
  });

  it('shows "Error: <message>" when the server cannot be reached', async () => {
    mockFetch({ [CREATE_URL]: networkError });
    const el = await mountCreate();
    await submit(el, RECIPE_JSON);
    await vi.waitFor(() => expect(responseText(el)).toBe('Error: Failed to fetch'));
  });

  it('shows a parse error and sends nothing when the textarea is not JSON', async () => {
    const fetchMock = mockFetch({ [CREATE_URL]: () => new Response('1', { status: 200 }) });
    const el = await mountCreate();
    await submit(el, 'not json');
    await vi.waitFor(() => expect(responseText(el)).toMatch(/^Error: /));

    expect(fetchMock.mock.calls.some(([input]) => String(input) === CREATE_URL)).toBe(false);
  });

  it('shows the form when settings are saved', async () => {
    mockFetch({});
    const el = await mountCreate();

    expect(shadow(el).querySelector('sl-textarea')).not.toBeNull();
    expect(shadow(el).querySelector('sl-button')).not.toBeNull();
    expect(shadow(el).querySelector('.setup-prompt')).toBeNull();
  });

  it('shows the settings prompt instead of the form and sends nothing when no settings are saved', async () => {
    clearApi();
    const fetchMock = mockFetch({});
    const el = await mountCreate();
    await el.updateComplete;

    expect(shadow(el).querySelector('h2')?.textContent).toBe('Create Recipe');
    expect(shadow(el).querySelector('.setup-prompt')?.textContent?.trim()).toBe(SETTINGS_PROMPT_TEXT);
    expect(shadow(el).querySelector('sl-textarea')).toBeNull();
    expect(shadow(el).querySelector('sl-button')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
