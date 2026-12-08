import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'lit';
import { router } from '../src/router';
import '../src/pages/app-about/app-about';
import { clearApi, mockFetch, resetDom, shadow } from './helpers';

/** Counts <app-header> elements in a tree, looking inside shadow roots too. */
function countHeaders(root: ParentNode): number {
  let count = 0;
  for (const el of root.querySelectorAll('*')) {
    if (el.localName === 'app-header') count++;
    if (el.shadowRoot) count += countHeaders(el.shadowRoot);
  }
  return count;
}

describe('about page', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    clearApi();
    mockFetch({});
  });
  afterEach(resetDom);

  it('shows exactly one header with a working home link', async () => {
    const route = (router as any).routes.find((r: any) => r.title === 'About');
    expect(route).toBeTruthy();

    const container = document.createElement('div');
    document.body.append(container);
    render(route.render({ params: {} }), container);

    const about = container.querySelector('app-about') as HTMLElement & { updateComplete: Promise<unknown> };
    await about.updateComplete;
    const header = container.querySelector('app-header') as HTMLElement & { updateComplete: Promise<unknown> };
    await header.updateComplete;

    expect(countHeaders(container)).toBe(1);
    expect(shadow(about).querySelector('main h2')?.textContent).toBe('About Page');
    expect(shadow(header).querySelector('a.home-link')).not.toBeNull();
  });
});
