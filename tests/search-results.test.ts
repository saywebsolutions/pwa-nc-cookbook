import { describe, expect, it } from 'vitest';
import '../src/pages/search-results';
import type { SearchResults } from '../src/pages/search-results';
import {
  API_URL,
  apiCalls,
  expectRequest,
  fetchStub,
  jsonGetInit,
  jsonResponse,
  networkError,
  textResponse,
} from './helpers/fetch-stub';
import { mount, settle, shadowText } from './helpers/mount';

const searchUrl = (q: string) => `${API_URL}/api/v1/search/${q}`;

function cards(el: SearchResults) {
  return [...el.shadowRoot!.querySelectorAll('a.recipe-card')].map(a => ({
    href: a.getAttribute('href'),
    name: a.querySelector('h3')!.textContent!.trim(),
    description: a.querySelector('p')?.textContent!.trim() ?? null,
  }));
}

describe('search-results', () => {
  it('requests /api/v1/search/{q} with the query URL-encoded and the stored token', async () => {
    expectRequest(searchUrl('tomato%20soup'), jsonResponse([]));
    const el = await mount<SearchResults>('search-results', { query: 'tomato soup' });

    await settle(el, () => expect(el.isLoading).toBe(false));
    expect(apiCalls()).toEqual([[searchUrl('tomato%20soup'), jsonGetInit()]]);
  });

  it('sends a category route query as category:{name}', async () => {
    expectRequest(searchUrl('category%3ABreakfast'), jsonResponse([]));
    const el = await mount<SearchResults>('search-results', { query: 'category:Breakfast' });

    await settle(el, () => expect(el.isLoading).toBe(false));
    expect(fetchStub()).toHaveBeenCalledWith(searchUrl('category%3ABreakfast'), jsonGetInit());
  });

  it('shows the matching recipes on a good answer', async () => {
    expectRequest(
      searchUrl('soup'),
      jsonResponse([
        { id: 7, name: 'Tomato Soup', description: 'Warming' },
        { id: 8, name: 'Pea Soup' },
      ])
    );
    const el = await mount<SearchResults>('search-results', { query: 'soup' });

    await settle(el, () => expect(cards(el)).toHaveLength(2));
    expect(cards(el)).toEqual([
      { href: '/recipe/7', name: 'Tomato Soup', description: 'Warming' },
      { href: '/recipe/8', name: 'Pea Soup', description: null },
    ]);
    expect(shadowText(el)).toContain('Search Results for "soup"');
  });

  it('shows "No recipes found" for an empty answer', async () => {
    expectRequest(searchUrl('nothing'), jsonResponse([]));
    const el = await mount<SearchResults>('search-results', { query: 'nothing' });

    await settle(el, () => expect(shadowText(el)).toContain('No recipes found'));
  });

  it('shows "Failed to search recipes" when the server answers 500', async () => {
    expectRequest(searchUrl('soup'), textResponse('Internal Server Error', 500));
    const el = await mount<SearchResults>('search-results', { query: 'soup' });

    await settle(el, () => expect(shadowText(el)).toContain('Failed to search recipes'));
    expect(cards(el)).toEqual([]);
    expect(fetchStub()).toHaveBeenCalledWith(searchUrl('soup'), jsonGetInit());
  });

  it('shows "Failed to search recipes" when the server cannot be reached', async () => {
    expectRequest(searchUrl('soup'), networkError());
    const el = await mount<SearchResults>('search-results', { query: 'soup' });

    await settle(el, () => expect(shadowText(el)).toContain('Failed to search recipes'));
    expect(fetchStub()).toHaveBeenCalledWith(searchUrl('soup'), jsonGetInit());
  });
});
