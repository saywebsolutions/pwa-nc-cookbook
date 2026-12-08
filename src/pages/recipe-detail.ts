import { LitElement, css, html } from 'lit';
import { property, customElement, state } from 'lit/decorators.js';
import { ApiConfig } from '../utils/api-config';
import { resolveRouterPath } from '../utils/paths';
import { settingsPrompt, settingsPromptStyles } from '../components/settings-prompt';

@customElement('recipe-detail')
export class RecipeDetail extends LitElement {
  @property() recipeId = '';
  @property() recipe: any = null;
  @property() imageUrl: string | null = null;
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
    .recipe-header {
      margin-bottom: 2rem;
    }
    .recipe-header img {
      border-radius: 8px;
      margin-bottom: 1rem;
      max-width: 100%;
      max-height: 300px;
    }
    .recipe-meta {
      display: flex;
      gap: 2rem;
      margin: 1rem 0;
      color: #666;
    }
    .recipe-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 1rem 0;
    }
    .recipe-tags a {
      text-decoration: none;
    }
    .recipe-tags sl-tag {
      cursor: pointer;
      --sl-color-neutral-400: var(--sl-color-neutral-200);
    }
    .recipe-tags sl-tag:hover {
      --sl-color-neutral-400: var(--sl-color-neutral-300);
    }
    .category-tag {
      --sl-color-primary-50: var(--sl-color-sky-50);
      --sl-color-primary-100: var(--sl-color-sky-100);
      --sl-color-primary-200: var(--sl-color-sky-200);
    }
    .ingredients, .instructions {
      margin-bottom: 2rem;
    }
    .ingredients ul {
      list-style: none;
      padding-left: 0;
    }
    .ingredients li {
      padding: 0.5rem 0;
      border-bottom: 1px solid #eee;
    }
    .instructions ol {
      padding-left: 1.5rem;
    }
    .instructions li {
      margin-bottom: 1rem;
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
    await this.fetchRecipe();
  }

  async fetchRecipe() {
    try {
      this.isLoading = true;
      const response = await fetch(`${ApiConfig.apiUrl}/api/v1/recipes/${this.recipeId}`, {
        headers: {
          'Authorization': `Basic ${ApiConfig.apiToken}`,
          'Accept': 'application/json'
        },
        mode: 'cors',
        credentials: 'omit'
      });

      if (!response.ok) throw new Error('Failed to fetch recipe');
      this.recipe = await response.json();
      await this.fetchImage();
    } catch (error) {
      this.error = 'Failed to load recipe';
      console.error(error);
    } finally {
      this.isLoading = false;
      console.log('Recipe loaded:', this.recipe);
    }
  }

  private async fetchImage() {
    try {
      const response = await fetch(`${ApiConfig.apiUrl}/api/v1/recipes/${this.recipeId}/image?size=full`, {
        headers: {
          'Authorization': `Basic ${ApiConfig.apiToken}`
        },
        mode: 'cors',
        credentials: 'omit'
      });

      if (!response.ok) return;
      const blob = await response.blob();
      this.imageUrl = URL.createObjectURL(blob);
    } catch (error) {
      console.error('Failed to load image:', error);
    }
  }

  render() {
    return html`
      <main>
        ${!this.configured ? settingsPrompt() : this.isLoading ? html`
          <sl-spinner></sl-spinner>
        ` : this.error ? html`
          <p>${this.error}</p>
        ` : !this.recipe ? html`
          <p>Recipe not found</p>
        ` : html`
          <article>
            <div class="recipe-header">
              <h1>${this.recipe.name}</h1>
              ${this.imageUrl ? html`
                <img src="${this.imageUrl}" alt="${this.recipe.name}">
              ` : ''}
              <p>${this.recipe.description}</p>
              <div class="recipe-meta">
                ${this.recipe.prepTime ? html`
                  <span>Prep: ${this.formatTime(this.recipe.prepTime)}</span>
                ` : ''}
                ${this.recipe.totalTime ? html`
                  <span>Total: ${this.formatTime(this.recipe.totalTime)}</span>
                ` : ''}
                ${this.recipe.recipeYield ? html`
                  <span>Serves: ${this.recipe.recipeYield}</span>
                ` : ''}
              </div>

              <div class="recipe-tags">
                ${this.recipe.recipeCategory ? html`
                  <a href=${resolveRouterPath(`category/${encodeURIComponent(this.recipe.recipeCategory)}`)}>
                    <sl-tag variant="primary" class="category-tag" size="small">
                      ${this.recipe.recipeCategory}
                    </sl-tag>
                  </a>
                ` : ''}
                ${this.recipe.keywords?.split(',').map((keyword: string) => html`
                  <a href=${resolveRouterPath(`tag/${encodeURIComponent(keyword.trim())}`)}>
                    <sl-tag variant="neutral" size="small">
                      ${keyword.trim()}
                    </sl-tag>
                  </a>
                `)}
              </div>
            </div>

            <div class="ingredients">
              <h2>Ingredients</h2>
              <ul>
                ${this.recipe.recipeIngredient?.map((ingredient: string) => html`
                  <li>${ingredient}</li>
                `)}
              </ul>
            </div>

            <div class="instructions">
              <h2>Instructions</h2>
              <ol>
                ${this.recipe.recipeInstructions?.map((step: string) => html`
                  <li>${step}</li>
                `)}
              </ol>
            </div>
          </article>
        `}
      </main>
    `;
  }

  private formatTime(duration: string): string {
    const matches = duration.match(/PT(\d+H)?(\d+M)?/);
    if (!matches) return duration;

    const hours = matches[1] ? parseInt(matches[1]) : 0;
    const minutes = matches[2] ? parseInt(matches[2]) : 0;

    const parts = [];
    if (hours) parts.push(`${hours}h`);
    if (minutes) parts.push(`${minutes}m`);

    return parts.join(' ');
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this.imageUrl) {
      URL.revokeObjectURL(this.imageUrl);
    }
  }
}