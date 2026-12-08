import { LitElement, css, html } from 'lit';
import { property, customElement, state } from 'lit/decorators.js';
import { ApiConfig } from '../utils/api-config';
import { resolveRouterPath } from '../utils/paths';
import { settingsPrompt, settingsPromptStyles } from '../components/settings-prompt';

@customElement('tag-recipes')
export class TagRecipes extends LitElement {
  @property() tag = '';
  @property() recipes: any[] = [];
  @property() isLoading = true;
  @property() error = '';
  @state() configured = false;

  static styles = [settingsPromptStyles, css`
    :host {
      display: block;
    }
    main {
      padding: 1rem;
      max-width: 800px;
      margin: 0 auto;
    }
    h1 {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--sl-color-neutral-900);
    }
    sl-tag {
      font-size: var(--sl-font-size-medium);
    }
    .recipe-card {
      padding: 1rem;
      margin-bottom: 1rem;
      border: 1px solid var(--sl-color-neutral-200);
      border-radius: 8px;
      cursor: pointer;
      text-decoration: none;
      color: inherit;
      display: block;
      background: var(--sl-color-neutral-0);
      box-shadow: var(--sl-shadow-x-small);
    }
    .recipe-card:hover {
      background: var(--sl-color-neutral-50);
      box-shadow: var(--sl-shadow-small);
    }
    .recipe-card h3 {
      margin: 0 0 0.5rem 0;
      color: var(--sl-color-neutral-900);
    }
    .recipe-meta {
      color: var(--sl-color-neutral-600);
      font-size: var(--sl-font-size-small);
    }
  `];

  connectedCallback() {
    super.connectedCallback();
    ApiConfig.load();
    this.configured = ApiConfig.isConfigured();
  }

  async firstUpdated() {
    if (!this.configured) {
      this.isLoading = false;
      return;
    }
    await this.fetchTagRecipes();
  }

  async fetchTagRecipes() {
    try {
      this.isLoading = true;
      const url = `${ApiConfig.apiUrl}/api/v1/tags/${encodeURIComponent(this.tag)}`;
      console.log('Fetching tag recipes:', url);

      const response = await fetch(url, {
        headers: {
          'Authorization': `Basic ${ApiConfig.apiToken}`,
          'Accept': 'application/json'
        },
        mode: 'cors',
        credentials: 'omit'
      });

      if (!response.ok) {
        console.error('Response not ok:', response.status, response.statusText);
        throw new Error('Failed to fetch recipes');
      }

      const data = await response.json();
      console.log('Tag recipes response:', data);
      this.recipes = data;
    } catch (error) {
      this.error = 'Failed to load recipes';
      console.error('Tag recipes error:', error);
    } finally {
      this.isLoading = false;
    }
  }

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString();
  }

  render() {
    return html`
      <main>
        <h1>
          Recipes tagged with
          <sl-tag variant="neutral" size="large">${this.tag}</sl-tag>
        </h1>

        ${!this.configured ? settingsPrompt() : this.isLoading ? html`
          <sl-spinner></sl-spinner>
        ` : this.error ? html`
          <p>${this.error}</p>
        ` : this.recipes.length === 0 ? html`
          <p>No recipes found with this tag</p>
        ` : html`
          ${this.recipes.map(recipe => html`
            <a href=${resolveRouterPath(`recipe/${recipe.id}`)} class="recipe-card">
              <h3>${recipe.name}</h3>
              <div class="recipe-meta">
                Added ${this.formatDate(recipe.dateCreated)}
                ${recipe.dateModified !== recipe.dateCreated ?
                  html`• Updated ${this.formatDate(recipe.dateModified)}` :
                  ''}
              </div>
            </a>
          `)}
        `}
      </main>
    `;
  }
}