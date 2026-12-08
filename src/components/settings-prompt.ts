import { css, html } from 'lit';

/** The prompt every page shows while the server address or token is missing. */
export const SETTINGS_PROMPT_TEXT = 'Please configure your API credentials in settings to get started.';

export const settingsPromptStyles = css`
  .setup-prompt {
    text-align: center;
    padding: 2rem;
  }
`;

export function settingsPrompt() {
  return html`<div class="setup-prompt"><p>${SETTINGS_PROMPT_TEXT}</p></div>`;
}
