import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { ApiConfig } from '../utils/api-config';
import { resolveRouterPath } from '../utils/paths';

import '@shoelace-style/shoelace/dist/components/button/button.js';
import '@shoelace-style/shoelace/dist/components/icon/icon.js';
import '@shoelace-style/shoelace/dist/components/dialog/dialog.js';
import '@shoelace-style/shoelace/dist/components/input/input.js';
import '@shoelace-style/shoelace/dist/components/tag/tag.js';
import type { SlAlert } from '@shoelace-style/shoelace';

@customElement('app-header')
export class AppHeader extends LitElement {
  @property() connectionStatus: 'disconnected' | 'connected' | 'error' = 'disconnected';
  @property() apiVersion = '';
  @property({ type: Boolean }) enableBack = false;

  static styles = css`
    :host {
      display: block;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.75rem 1rem;
      background: var(--sl-color-neutral-0);
      border-bottom: 1px solid var(--sl-color-neutral-200);
    }
    .left-section {
      display: flex;
      align-items: center;
      gap: 1.25rem;
    }
    .home-link {
      color: var(--sl-color-neutral-600);
      text-decoration: none;
      display: flex;
      align-items: center;
    }
    .home-link sl-icon {
      font-size: 1.4rem;
    }
    .home-link:hover {
      color: var(--sl-color-neutral-800);
    }
    .status {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--sl-color-neutral-600);
      font-size: 1rem;
    }
    .status sl-icon {
      font-size: 1.2rem;
    }
    .status.connected sl-icon {
      color: var(--sl-color-success-600);
    }
    .status.error sl-icon {
      color: var(--sl-color-danger-600);
    }
    .input-group {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      margin-bottom: 1rem;
    }
    .help {
      margin: 0;
      font-size: var(--sl-font-size-small);
      color: var(--sl-color-neutral-600);
    }
    .settings-icon {
      color: var(--sl-color-neutral-600);
      cursor: pointer;
      display: flex;
      align-items: center;
      font-size: 1.4rem;
    }
    .settings-icon:hover {
      color: var(--sl-color-neutral-800);
    }
    .right-section {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .search-icon {
      color: var(--sl-color-neutral-600);
      cursor: pointer;
      display: flex;
      align-items: center;
      font-size: 1.4rem;
    }
    .search-icon:hover {
      color: var(--sl-color-neutral-800);
    }
  `;

  async firstUpdated() {
    ApiConfig.load();
    await this.checkConnection();
  }

  async checkConnection() {
    try {
      if (!ApiConfig.apiUrl || !ApiConfig.apiToken) {
        this.connectionStatus = 'disconnected';
        return;
      }

      const response = await fetch(`${ApiConfig.apiUrl}/api/version`, {
        method: 'GET',
        headers: {
          'Authorization': `Basic ${ApiConfig.apiToken}`,
          'Accept': 'application/json'
        },
        mode: 'cors',
        credentials: 'omit'
      });

      if (!response.ok) {
        throw new Error('Connection failed');
      }

      const data = await response.json();
      this.apiVersion = data.cookbook_version || 'Unknown';
      this.connectionStatus = 'connected';
      window.dispatchEvent(new CustomEvent('api-connected'));
    } catch (error) {
      console.error('Connection check failed:', error);
      this.connectionStatus = 'error';
    }
  }

  handleApiUrlChange(e: any) {
    ApiConfig.saveUrl(e.target.value);
  }

  handleUsernameChange(e: any) {
    ApiConfig.saveCredentials(e.target.value, ApiConfig.appPassword);
  }

  handleAppPasswordChange(e: any) {
    ApiConfig.saveCredentials(ApiConfig.username, e.target.value);
  }

  async saveConfiguration() {
    try {
      const dialog = this.shadowRoot?.querySelector<any>('sl-dialog');
      if (dialog) {
        dialog.hide();
      }
      await this.checkConnection();
      this.showAlert('success', 'Settings saved successfully');
    } catch (error) {
      this.showAlert('error', 'Failed to save settings');
    }
  }

  showAlert(variant: 'success' | 'error', message: string) {
    const alert = Object.assign(document.createElement('sl-alert'), {
      variant,
      closable: true,
      duration: 3000,
      innerHTML: message
    }) as SlAlert;

    document.body.append(alert);
    alert.toast();
  }

  private handleSearch(e: KeyboardEvent) {
    const input = e.target as HTMLInputElement;
    if (e.key === 'Enter' && input.value.trim()) {
      const query = encodeURIComponent(input.value.trim());
      window.location.href = resolveRouterPath(`search/${query}`);
      const dialog = this.shadowRoot?.querySelector('sl-dialog[label="Search Recipes"]');
      if (dialog) {
        (dialog as any).hide();
      }
    }
  }

  render() {
    return html`
      <header>
        <div class="left-section">
          <a href=${resolveRouterPath()} class="home-link">
            <sl-icon name="house"></sl-icon>
          </a>
          <div class="status ${this.connectionStatus}">
            ${this.connectionStatus === 'connected' ? html`
              <sl-icon name="check-circle-fill"></sl-icon>
              <span>v${this.apiVersion}</span>
            ` : this.connectionStatus === 'error' ? html`
              <sl-icon name="exclamation-circle-fill"></sl-icon>
              <span>Connection Error</span>
            ` : html`
              <sl-icon name="dash-circle-fill"></sl-icon>
              <span>Not Connected</span>
            `}
          </div>
        </div>
        <div class="right-section">
          <sl-icon
            name="plus-lg"
            class="search-icon"
            @click=${() => window.location.href = resolveRouterPath('create')}
          ></sl-icon>
          <sl-icon
            name="search"
            class="search-icon"
            @click=${() => {
              const dialog = this.shadowRoot?.querySelector('sl-dialog[label="Search Recipes"]');
              if (dialog) (dialog as any).show();
            }}
          ></sl-icon>
          <sl-icon
            name="gear"
            class="settings-icon"
            @click=${() => {
              const dialog = this.shadowRoot?.querySelector('sl-dialog[label="Nextcloud Cookbook Settings"]');
              if (dialog) (dialog as any).show();
            }}
          ></sl-icon>
        </div>
      </header>

      <sl-dialog label="Search Recipes">
        <sl-input
          placeholder="Search recipes..."
          @keyup=${this.handleSearch}
        ></sl-input>
      </sl-dialog>

      <sl-dialog label="Nextcloud Cookbook Settings" class="dialog-overview">
        <div class="input-group">
          <sl-input
            label="Cookbook address"
            type="url"
            .value="${ApiConfig.apiUrl}"
            @sl-input="${this.handleApiUrlChange}"
            placeholder="https://cloud.example.com/apps/cookbook"
          ></sl-input>

          <sl-input
            label="Username"
            autocomplete="username"
            .value="${ApiConfig.username}"
            @sl-input="${this.handleUsernameChange}"
          ></sl-input>

          <sl-input
            label="App password"
            type="password"
            autocomplete="current-password"
            .value="${ApiConfig.appPassword}"
            @sl-input="${this.handleAppPasswordChange}"
          ></sl-input>
        </div>
        <p class="help">
          Make an app password in Nextcloud under Personal settings &gt; Security &gt; Devices &amp; sessions.
        </p>

        <sl-button slot="footer" variant="primary" @click=${this.saveConfiguration}>
          Save
        </sl-button>
      </sl-dialog>
    `;
  }
}