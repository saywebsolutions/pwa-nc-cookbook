import { describe, expect, it, vi } from 'vitest';
import '../src/components/app-header';
import type { AppHeader } from '../src/components/app-header';
import { ApiConfig } from '../src/utils/api-config';
import {
  API_URL,
  TOKEN,
  apiCalls,
  expectRequest,
  fetchStub,
  jsonResponse,
  networkError,
} from './helpers/fetch-stub';
import { mount, settle, shadowText } from './helpers/mount';

const VERSION_URL = `${API_URL}/api/version`;

// The version check is the only call that also sends method: 'GET'.
const versionInit = {
  method: 'GET',
  headers: {
    'Authorization': `Basic ${TOKEN}`,
    'Accept': 'application/json',
  },
  mode: 'cors',
  credentials: 'omit',
};

function status(el: AppHeader): Element {
  return el.shadowRoot!.querySelector('.status')!;
}

describe('app-header version check', () => {
  it('requests /api/version with the stored token', async () => {
    expectRequest(VERSION_URL, jsonResponse({ cookbook_version: '0.11.2' }));
    const el = await mount<AppHeader>('app-header');

    await settle(el, () => expect(el.connectionStatus).toBe('connected'));
    expect(apiCalls()).toEqual([[VERSION_URL, versionInit]]);
    expect(fetchStub()).toHaveBeenCalledWith(VERSION_URL, versionInit);
  });

  it('shows the version and connected status on a good answer', async () => {
    expectRequest(VERSION_URL, jsonResponse({ cookbook_version: '0.11.2' }));
    const connected = vi.fn();
    window.addEventListener('api-connected', connected);
    try {
      const el = await mount<AppHeader>('app-header');

      await settle(el, () => expect(shadowText(el)).toContain('v0.11.2'));
      expect(status(el).classList.contains('connected')).toBe(true);
      expect(connected).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener('api-connected', connected);
    }
  });

  it('shows "Unknown" when the answer has no version', async () => {
    expectRequest(VERSION_URL, jsonResponse({}));
    const el = await mount<AppHeader>('app-header');

    await settle(el, () => expect(shadowText(el)).toContain('vUnknown'));
    expect(status(el).classList.contains('connected')).toBe(true);
  });

  it('shows a connection error when the server answers 500', async () => {
    expectRequest(VERSION_URL, jsonResponse({ message: 'boom' }, 500));
    const connected = vi.fn();
    window.addEventListener('api-connected', connected);
    try {
      const el = await mount<AppHeader>('app-header');

      await settle(el, () => expect(shadowText(el)).toContain('Connection Error'));
      expect(status(el).classList.contains('error')).toBe(true);
      expect(connected).not.toHaveBeenCalled();
      expect(fetchStub()).toHaveBeenCalledWith(VERSION_URL, versionInit);
    } finally {
      window.removeEventListener('api-connected', connected);
    }
  });

  it('shows a connection error when the server cannot be reached', async () => {
    expectRequest(VERSION_URL, networkError());
    const el = await mount<AppHeader>('app-header');

    await settle(el, () => expect(shadowText(el)).toContain('Connection Error'));
    expect(status(el).classList.contains('error')).toBe(true);
    expect(fetchStub()).toHaveBeenCalledWith(VERSION_URL, versionInit);
  });

  it('makes no request and shows "Not Connected" without settings', async () => {
    localStorage.clear();
    ApiConfig.load();
    const el = await mount<AppHeader>('app-header');
    await el.updateComplete;

    expect(shadowText(el)).toContain('Not Connected');
    expect(status(el).classList.contains('disconnected')).toBe(true);
    expect(apiCalls()).toEqual([]);
  });
});
