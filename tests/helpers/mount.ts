import { vi } from 'vitest';
import type { LitElement } from 'lit';

/** Creates an element, assigns its properties, attaches it and waits for the first render. */
export async function mount<T extends LitElement>(
  tag: string,
  props: Record<string, unknown> = {}
): Promise<T> {
  const el = document.createElement(tag) as T;
  Object.assign(el, props);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

/** Visible text of the element's shadow root, whitespace collapsed. */
export function shadowText(el: Element): string {
  return (el.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Retries the assertion until it passes, waiting for the element to re-render each time. */
export async function settle(el: LitElement, assertion: () => void): Promise<void> {
  await vi.waitFor(async () => {
    await el.updateComplete;
    assertion();
  });
}
