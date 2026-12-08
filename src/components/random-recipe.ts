import { LitElement, css, html } from 'lit';
import { customElement, state } from 'lit/decorators.js';

import '@shoelace-style/shoelace/dist/components/button/button.js';
import '@shoelace-style/shoelace/dist/components/input/input.js';

import { ApiConfig } from '../utils/api-config';
import { resolveRouterPath } from '../utils/paths';

export const NO_MATCH_TEXT = 'No recipe uses all of these ingredients.';
export const NO_RECIPES_TEXT = 'There are no recipes yet.';
export const ERROR_TEXT = 'Could not load recipes. Please try again.';

/** Splits "chicken, rice" into ['chicken', 'rice']: trims each part and drops empty ones. */
export function parseIngredients(input: string): string[] {
  return input
    .split(',')
    .map(part => part.trim())
    .filter(part => part !== '');
}

/** True when every ingredient appears inside at least one of the recipe's ingredient lines, ignoring case. */
export function recipeMatches(recipeIngredient: unknown, ingredients: string[]): boolean {
  const lines = Array.isArray(recipeIngredient)
    ? recipeIngredient.filter((l): l is string => typeof l === 'string').map(l => l.toLowerCase())
    : [];
  return ingredients.every(ingredient => {
    const wanted = ingredient.toLowerCase();
    return lines.some(line => line.includes(wanted));
  });
}

/** Picks one item at random, or undefined for an empty list. */
export function pickRandom<T>(items: T[]): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.floor(Math.random() * items.length)];
}

function recipeIdOf(recipe: any): string {
  return String(recipe?.recipe_id ?? recipe?.id ?? '');
}

async function getJson(url: string): Promise<any> {
  const response = await fetch(url, {
    headers: {
      'Authorization': `Basic ${ApiConfig.apiToken}`,
      'Accept': 'application/json'
    },
    mode: 'cors',
    credentials: 'omit'
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

@customElement('random-recipe')
export class RandomRecipe extends LitElement {
  @state() ingredients = '';
  @state() isWorking = false;
  @state() message = '';

  static styles = css`
    :host {
      display: block;
      padding: 0 1rem;
    }
    form {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: flex-end;
    }
    sl-input {
      flex: 1 1 16rem;
    }
    .message {
      margin: 0.5rem 0 0 0;
    }
  `;

  private handleInput(e: Event) {
    this.ingredients = (e.target as HTMLInputElement).value ?? '';
  }

  private handleSubmit(e: Event) {
    e.preventDefault();
    this.pickRecipe();
  }

  async pickRecipe() {
    if (this.isWorking) return;
    this.isWorking = true;
    this.message = '';
    try {
      const wanted = parseIngredients(this.ingredients);
      const list = await getJson(`${ApiConfig.apiUrl}/api/v1/recipes`);
      const recipes: any[] = Array.isArray(list) ? list.filter(r => recipeIdOf(r) !== '') : [];

      let candidates = recipes;
      if (wanted.length > 0) {
        const details = await Promise.all(
          recipes.map(r => getJson(`${ApiConfig.apiUrl}/api/v1/recipes/${encodeURIComponent(recipeIdOf(r))}`))
        );
        candidates = recipes.filter((_, i) => recipeMatches(details[i]?.recipeIngredient, wanted));
      }

      const chosen = pickRandom(candidates);
      if (!chosen) {
        this.message = wanted.length > 0 ? NO_MATCH_TEXT : NO_RECIPES_TEXT;
        return;
      }
      window.location.href = resolveRouterPath(`recipe/${recipeIdOf(chosen)}`);
    } catch (error) {
      console.error('Random recipe failed:', error);
      this.message = ERROR_TEXT;
    } finally {
      this.isWorking = false;
    }
  }

  render() {
    return html`
      <form @submit=${this.handleSubmit}>
        <sl-input
          label="Ingredients I have"
          placeholder="e.g. chicken, rice"
          .value=${this.ingredients}
          @sl-input=${this.handleInput}
          @input=${this.handleInput}
        ></sl-input>
        <sl-button
          variant="primary"
          ?loading=${this.isWorking}
          ?disabled=${this.isWorking}
          @click=${this.handleSubmit}
        >Random recipe</sl-button>
      </form>
      ${this.message ? html`<p class="message" role="status">${this.message}</p>` : ''}
    `;
  }
}
