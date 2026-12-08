import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'lit';
import { router } from '../src/router';
import { API_URL, configureApi, findCall, jsonResponse, mockFetch, resetDom } from './helpers';

// Follows a link the way the app does (router + page) and checks the request
// the page sends, so the text typed by the user reaches the server encoded once.
async function open(path: string) {
  await router.navigate(path);
  const host = document.createElement('div');
  document.body.append(host);
  render(router.render(), host);
  const page = host.querySelector('search-results, tag-recipes') as HTMLElement & {
    updateComplete: Promise<unknown>;
    isLoading: boolean;
  };
  await page.updateComplete;
  await vi.waitFor(() => expect(page.isLoading).toBe(false));
  return page;
}

describe('search and tag addresses are encoded once', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    configureApi();
  });
  afterEach(resetDom);

  const cases: [string, string, string][] = [
    ['search "tomato soup"', `/search/${encodeURIComponent('tomato soup')}`, '/api/v1/search/tomato%20soup'],
    ['search "salt & pepper"', `/search/${encodeURIComponent('salt & pepper')}`, '/api/v1/search/salt%20%26%20pepper'],
    ['search "a/b"', `/search/${encodeURIComponent('a/b')}`, '/api/v1/search/a%2Fb'],
    ['tag "quick meals"', `/tag/${encodeURIComponent('quick meals')}`, '/api/v1/tags/quick%20meals'],
    ['tag "salt & pepper"', `/tag/${encodeURIComponent('salt & pepper')}`, '/api/v1/tags/salt%20%26%20pepper'],
    ['tag "a/b"', `/tag/${encodeURIComponent('a/b')}`, '/api/v1/tags/a%2Fb'],
  ];

  it.each(cases)('%s is sent as typed', async (_name, path, apiPath) => {
    const url = `${API_URL}${apiPath}`;
    const fetchMock = mockFetch({ [url]: () => jsonResponse([]) });
    await open(path);
    findCall(fetchMock, url);
  });
});
