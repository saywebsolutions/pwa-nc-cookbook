import { describe, expect, it } from 'vitest';
import '../src/pages/tag-recipes';
import type { TagRecipes } from '../src/pages/tag-recipes';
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

const tagUrl = (tag: string) => `${API_URL}/api/v1/tags/${tag}`;

function cards(el: TagRecipes) {
  return [...el.shadowRoot!.querySelectorAll('a.recipe-card')].map(a => ({
    href: a.getAttribute('href'),
    name: a.querySelector('h3')!.textContent!.trim(),
    meta: a.querySelector('.recipe-meta')!.textContent!.replace(/\s+/g, ' ').trim(),
  }));
}

describe('tag-recipes', () => {
  it('requests /api/v1/tags/{tag} with the tag URL-encoded and the stored token', async () => {
    expectRequest(tagUrl('quick%20meals'), jsonResponse([]));
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'quick meals' });

    await settle(el, () => expect(el.isLoading).toBe(false));
    expect(apiCalls()).toEqual([[tagUrl('quick%20meals'), jsonGetInit()]]);
  });

  it('shows the tagged recipes on a good answer', async () => {
    const created = '2024-01-02T10:00:00Z';
    const modified = '2024-03-04T10:00:00Z';
    expectRequest(
      tagUrl('sweet'),
      jsonResponse([
        { id: 1, name: 'Pancakes', dateCreated: created, dateModified: created },
        { id: 2, name: 'Waffles', dateCreated: created, dateModified: modified },
      ])
    );
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'sweet' });

    await settle(el, () => expect(cards(el)).toHaveLength(2));
    const createdText = new Date(created).toLocaleDateString();
    const modifiedText = new Date(modified).toLocaleDateString();
    expect(cards(el)).toEqual([
      { href: '/recipe/1', name: 'Pancakes', meta: `Added ${createdText}` },
      { href: '/recipe/2', name: 'Waffles', meta: `Added ${createdText} • Updated ${modifiedText}` },
    ]);
    expect(el.shadowRoot!.querySelector('h1 sl-tag')!.textContent!.trim()).toBe('sweet');
  });

  it('shows "No recipes found with this tag" for an empty answer', async () => {
    expectRequest(tagUrl('none'), jsonResponse([]));
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'none' });

    await settle(el, () => expect(shadowText(el)).toContain('No recipes found with this tag'));
  });

  it('shows "Failed to load recipes" when the server answers 500', async () => {
    expectRequest(tagUrl('sweet'), textResponse('Internal Server Error', 500));
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'sweet' });

    await settle(el, () => expect(shadowText(el)).toContain('Failed to load recipes'));
    expect(cards(el)).toEqual([]);
    expect(fetchStub()).toHaveBeenCalledWith(tagUrl('sweet'), jsonGetInit());
  });

  it('shows "Failed to load recipes" when the server cannot be reached', async () => {
    expectRequest(tagUrl('sweet'), networkError());
    const el = await mount<TagRecipes>('tag-recipes', { tag: 'sweet' });

    await settle(el, () => expect(shadowText(el)).toContain('Failed to load recipes'));
    expect(fetchStub()).toHaveBeenCalledWith(tagUrl('sweet'), jsonGetInit());
  });
});
