const URL_KEY = 'nextcloud-api-url';
const USERNAME_KEY = 'nextcloud-username';
const APP_PASSWORD_KEY = 'nextcloud-app-password';
/** Old setting: a ready-made base64 'username:password' value. Still read until new credentials are saved. */
const LEGACY_TOKEN_KEY = 'nextcloud-api-token';

/** Base64 of the UTF-8 bytes of 'username:password', the value used after 'Basic ' in the Authorization header. */
export function basicAuthValue(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export class ApiConfig {
  private static _apiUrl: string = '';
  private static _username: string = '';
  private static _appPassword: string = '';
  private static _legacyToken: string = '';

  static get apiUrl(): string {
    return this._apiUrl;
  }

  static get username(): string {
    return this._username;
  }

  static get appPassword(): string {
    return this._appPassword;
  }

  /**
   * The Basic auth value: built from the username and app password when both are set,
   * otherwise the old saved token, otherwise ''.
   */
  static get apiToken(): string {
    if (this._username && this._appPassword) {
      return basicAuthValue(this._username, this._appPassword);
    }
    return this._legacyToken;
  }

  /** True only when the server address and credentials (new or old) are set. */
  static isConfigured(): boolean {
    return !!this._apiUrl && !!this.apiToken;
  }

  static load(): void {
    this._apiUrl = localStorage.getItem(URL_KEY) || '';
    this._username = localStorage.getItem(USERNAME_KEY) || '';
    this._appPassword = localStorage.getItem(APP_PASSWORD_KEY) || '';
    this._legacyToken = localStorage.getItem(LEGACY_TOKEN_KEY) || '';
  }

  static saveUrl(apiUrl: string): void {
    localStorage.setItem(URL_KEY, apiUrl);
    this._apiUrl = apiUrl;
  }

  /** Saves the username and app password. Once both are set, the old token is removed. */
  static saveCredentials(username: string, appPassword: string): void {
    localStorage.setItem(USERNAME_KEY, username);
    localStorage.setItem(APP_PASSWORD_KEY, appPassword);
    this._username = username;
    this._appPassword = appPassword;
    if (username && appPassword) {
      localStorage.removeItem(LEGACY_TOKEN_KEY);
      this._legacyToken = '';
    }
  }
}
