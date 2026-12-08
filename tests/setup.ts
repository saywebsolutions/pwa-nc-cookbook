import { afterEach, beforeEach, expect, vi } from 'vitest';
import { setBasePath } from '@shoelace-style/shoelace/dist/utilities/base-path.js';
import { ApiConfig } from '../src/utils/api-config';
import { API_URL, SHOELACE_BASE, TOKEN, installFetchStub, unexpectedCalls } from './helpers/fetch-stub';

setBasePath(SHOELACE_BASE);

let blobCounter = 0;

beforeEach(() => {
  installFetchStub();
  localStorage.clear();
  ApiConfig.save(API_URL, TOKEN);
  blobCounter = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:test/${++blobCounter}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  // The components log every failure; keep the test output readable.
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  document.body.replaceChildren();
  // Components catch fetch errors, so an unexpected request would otherwise go unnoticed.
  expect(unexpectedCalls(), 'requests the test did not expect').toEqual([]);
});
