import { beforeEach, describe, expect, it } from 'vitest';
import { ApiConfig, basicAuthValue } from '../src/utils/api-config';
import { API_URL, OLD_TOKEN, configureLegacyApi } from './helpers';

function decodeUtf8Base64(value: string): string {
  const binary = atob(value);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

describe('ApiConfig', () => {
  beforeEach(() => {
    localStorage.clear();
    ApiConfig.load();
  });

  it('saves address, username and app password to storage and loads them back', () => {
    ApiConfig.saveUrl(API_URL);
    ApiConfig.saveCredentials('bob', 'pw');

    expect(localStorage.getItem('nextcloud-api-url')).toBe(API_URL);
    expect(localStorage.getItem('nextcloud-username')).toBe('bob');
    expect(localStorage.getItem('nextcloud-app-password')).toBe('pw');

    ApiConfig.saveUrl('');
    ApiConfig.saveCredentials('', '');
    localStorage.setItem('nextcloud-api-url', API_URL);
    localStorage.setItem('nextcloud-username', 'bob');
    localStorage.setItem('nextcloud-app-password', 'pw');
    ApiConfig.load();

    expect(ApiConfig.apiUrl).toBe(API_URL);
    expect(ApiConfig.username).toBe('bob');
    expect(ApiConfig.appPassword).toBe('pw');
    expect(ApiConfig.isConfigured()).toBe(true);
  });

  it('builds the Basic value from username and app password', () => {
    ApiConfig.saveCredentials('bob', 'pw');
    expect(ApiConfig.apiToken).toBe('Ym9iOnB3');
  });

  it('encodes characters outside ASCII as UTF-8', () => {
    expect(() => basicAuthValue('jürgen', 'pässwörd')).not.toThrow();
    ApiConfig.saveCredentials('jürgen', 'pässwörd');
    expect(decodeUtf8Base64(ApiConfig.apiToken)).toBe('jürgen:pässwörd');
  });

  it('keeps using an old saved token when no new credentials are saved', () => {
    configureLegacyApi(API_URL, OLD_TOKEN);
    expect(ApiConfig.apiToken).toBe(OLD_TOKEN);
    expect(ApiConfig.isConfigured()).toBe(true);
  });

  it('keeps the old token while only one new value is filled in', () => {
    configureLegacyApi(API_URL, OLD_TOKEN);
    ApiConfig.saveCredentials('bob', '');
    expect(ApiConfig.apiToken).toBe(OLD_TOKEN);
    expect(localStorage.getItem('nextcloud-api-token')).toBe(OLD_TOKEN);
  });

  it('removes the old token once a username and app password are saved', () => {
    configureLegacyApi(API_URL, OLD_TOKEN);
    ApiConfig.saveCredentials('bob', 'pw');

    expect(localStorage.getItem('nextcloud-api-token')).toBeNull();
    expect(ApiConfig.apiToken).toBe('Ym9iOnB3');
    ApiConfig.load();
    expect(ApiConfig.apiToken).toBe('Ym9iOnB3');
  });

  it('is not configured without an address', () => {
    ApiConfig.saveCredentials('bob', 'pw');
    expect(ApiConfig.isConfigured()).toBe(false);
  });

  it('is not configured with only a username or only an app password', () => {
    ApiConfig.saveUrl(API_URL);
    ApiConfig.saveCredentials('bob', '');
    expect(ApiConfig.isConfigured()).toBe(false);
    expect(ApiConfig.apiToken).toBe('');
    ApiConfig.saveCredentials('', 'pw');
    expect(ApiConfig.isConfigured()).toBe(false);
  });
});
