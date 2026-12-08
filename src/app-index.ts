import { LitElement, css } from 'lit';
import { customElement } from 'lit/decorators.js';

import './pages/app-home';
import './pages/app-about/app-about';
import './styles/global.css';
import { router } from './router';
import { registerServiceWorker } from './utils/sw-register';

// Register the service worker once the page has loaded, as before.
function startServiceWorker() {
  registerServiceWorker().catch((err) =>
    console.error('Service worker registration failed', err)
  );
}
if (document.readyState === 'complete') {
  startServiceWorker();
} else {
  window.addEventListener('load', startServiceWorker, { once: true });
}

@customElement('app-index')
export class AppIndex extends LitElement {
  static styles = css`
    main {
      padding-left: 16px;
      padding-right: 16px;
      padding-bottom: 16px;
    }
  `;

  firstUpdated() {
    router.addEventListener('route-changed', () => {
      if ("startViewTransition" in document) {
        (document as any).startViewTransition(() => this.requestUpdate());
      }
      else {
        this.requestUpdate();
      }
    });
  }

  render() {
    // router config can be round in src/router.ts
    return router.render();
  }
}
