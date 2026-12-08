import { LitElement, html, css } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { ApiConfig } from '../utils/api-config';
import { settingsPrompt, settingsPromptStyles } from '../components/settings-prompt';

import '@shoelace-style/shoelace/dist/components/textarea/textarea.js';
import '@shoelace-style/shoelace/dist/components/button/button.js';
import '@shoelace-style/shoelace/dist/components/alert/alert.js';

@customElement('recipe-create')
export class RecipeCreate extends LitElement {
  @state() private apiReady = false;
  @state() configured = false;

  static styles = [settingsPromptStyles, css`
    :host {
      display: block;
      padding: 1rem;
    }
    .container {
      max-width: 800px;
      margin: 0 auto;
    }
    sl-textarea {
      margin-bottom: 1rem;
    }
    .response {
      margin-top: 1rem;
      padding: 1rem;
      background: var(--sl-color-neutral-50);
      border-radius: var(--sl-border-radius-medium);
      white-space: pre-wrap;
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    ApiConfig.load();
    this.configured = ApiConfig.isConfigured();
  }

  async firstUpdated() {
    this.apiReady = true;
  }

  private failureText(response: Response, body: string): string {
    let message = body.trim();
    try {
      const parsed = JSON.parse(body);
      if (parsed && typeof parsed === 'object') {
        const text = parsed.msg ?? parsed.message;
        if (typeof text === 'string' && text) message = text;
      }
    } catch {
      // Not JSON: show the raw body.
    }
    const status = response.statusText
      ? `${response.status} ${response.statusText}`
      : `${response.status}`;
    return message ? `Error ${status}: ${message}` : `Error ${status}`;
  }

  private async handleSubmit() {
    const textarea = this.shadowRoot?.querySelector('sl-textarea');
    if (!textarea || !this.apiReady) return;

    if (!ApiConfig.apiUrl || !ApiConfig.apiToken) {
      const responseEl = this.shadowRoot?.querySelector('.response');
      if (responseEl) {
        responseEl.textContent = 'Error: API not configured. Please check your settings.';
      }
      return;
    }

    try {
      const jsonData = JSON.parse(textarea.value);
      const response = await fetch(`${ApiConfig.apiUrl}/api/v1/recipes`, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${ApiConfig.apiToken}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(jsonData),
        mode: 'cors',
        credentials: 'omit'
      });

      const responseData = await response.text();
      const responseEl = this.shadowRoot?.querySelector('.response');
      if (responseEl) {
        responseEl.textContent = response.ok
          ? responseData
          : this.failureText(response, responseData);
      }
    } catch (error) {
      const responseEl = this.shadowRoot?.querySelector('.response');
      if (responseEl) {
        responseEl.textContent = `Error: ${error instanceof Error ? error.message : String(error)}`;
      }
    }
  }

  render() {
    return html`
      <div class="container">
        <h2>Create Recipe</h2>
        ${!this.configured ? settingsPrompt() : html`
          <sl-textarea
            rows="20"
            placeholder="Paste recipe JSON here..."
            resize="vertical"
          ></sl-textarea>
          <sl-button variant="primary" @click=${this.handleSubmit}>Submit</sl-button>
          <div class="response"></div>
        `}
      </div>
    `;
  }
}