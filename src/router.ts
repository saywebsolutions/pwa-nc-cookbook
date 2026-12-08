// docs for router https://github.com/thepassle/app-tools/blob/master/router/README.md

import { html } from 'lit';

if (!(globalThis as any).URLPattern) {
  await import("urlpattern-polyfill");
}

import { Router } from '@thepassle/app-tools/router.js';
import { lazy } from '@thepassle/app-tools/router/plugins/lazy.js';

// @ts-ignore
import { title } from '@thepassle/app-tools/router/plugins/title.js';

import './components/app-header.js';
import './pages/app-home.js';
import './pages/search-results';
import './pages/tag-recipes';
import './pages/recipe-create.js';

const baseURL: string = (import.meta as any).env.BASE_URL;

// The router hands over path segments still encoded ("tomato%20soup").
// Decode them once here so pages get plain text and encode it once themselves.
export function decodeParam(value: string | undefined): string {
  if (value === undefined) return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function baseLayout(content: unknown) {
  return html`
    <app-header></app-header>
    ${content}
  `;
}

export const router = new Router({
    routes: [
      {
        path: resolveRouterPath(),
        title: 'Home',
        render: () => baseLayout(html`<app-home></app-home>`)
      },
      {
        path: resolveRouterPath('about'),
        title: 'About',
        plugins: [
          lazy(() => import('./pages/app-about/app-about.js')),
        ],
        render: () => baseLayout(html`<app-about></app-about>`)
      },
      {
        path: resolveRouterPath('recipe/:id'),
        title: 'Recipe',
        plugins: [
          lazy(() => import('./pages/recipe-detail.js')),
        ],
        render: ({ params }) => baseLayout(html`<recipe-detail .recipeId=${params.id}></recipe-detail>`)
      },
      {
        path: '/search/:query',
        title: 'Search',
        render: ({ params }) => baseLayout(html`<search-results .query=${decodeParam(params.query)}></search-results>`)
      },
      {
        path: '/category/:category',
        title: 'Category',
        render: ({ params }) => baseLayout(html`<search-results .query=${`category:${decodeParam(params.category)}`}></search-results>`)
      },
      {
        path: '/tag/:tag',
        title: 'Tag',
        render: ({ params }) => baseLayout(html`<tag-recipes .tag=${decodeParam(params.tag)}></tag-recipes>`)
      },
      {
        path: '/create',
        title: 'Create Recipe',
        render: () => baseLayout(html`<recipe-create></recipe-create>`)
      }
    ]
  });

  // This function will resolve a path with whatever Base URL was passed to the vite build process.
  // Use of this function throughout the starter is not required, but highly recommended, especially if you plan to use GitHub Pages to deploy.
  // If no arg is passed to this function, it will return the base URL.

  export function resolveRouterPath(unresolvedPath?: string) {
    var resolvedPath = baseURL;
    if(unresolvedPath) {
      resolvedPath = resolvedPath + unresolvedPath;
    }

    return resolvedPath;
  }
