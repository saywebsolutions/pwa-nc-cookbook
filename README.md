# PWA Starter

[**Straight to Full Documentation**](https://docs.pwabuilder.com/#/starter/quick-start)

The PWABuilder pwa-starter is our opinionated, best practices, production tested starter that we use to build all of our PWAs, including [PWABuilder itself](https://blog.pwabuilder.com/posts/introducing-the-brand-new-pwa-builder/)! The pwa-starter is a starter codebase, just like create-react-app or the Angular CLI can generate, that uses the PWABuilder team&#39;s preferred front-end tech stack. We also have a CLI tool to allow you to create a PWA template from the command line.

## Jump Right In

Install the PWABuilder CLI:

`npm i -g @pwabuilder/cli`

And create a new app with this command:

`pwa create`

And start your app locally with:

`pwa start`

And that's it! Good luck on your Progressive Web App adventure!

## More Info

[![Get started with the pwa-starter!](https://img.youtube.com/vi/u3pWKpmic_k/0.jpg)](https://www.youtube.com/watch?v=u3pWKpmic_k)

With it you get an app that:
- Has no build system to set up and no boilerplate code to add. Everything is included out of the box.
- Has a Service Worker system using [Workbox](https://developers.google.com/web/tools/workbox/)
- Scores close to 100 on Lighthouse out of the box
- Has everything needed to be installable in the browser
- Is ready to be package for the app stores using [PWABuilder](https://www.pwabuilder.com)

and all with just a few button clicks 😊.

## Running tests

The tests need no Nextcloud server and no network: they fake the server by replacing `fetch`.

```
npm ci
npm test
```

They use [Vitest](https://vitest.dev) with [happy-dom](https://github.com/capricorn86/happy-dom); the tests live in `test/` and the settings in `vitest.config.ts`.

## Hosting

Pushing to `main` publishes the app to https://saywebsolutions.github.io/pwa-nc-cookbook/ (GitHub Pages).

## Notes

The server runs the stock Nextcloud Cookbook app, 0.11.12 or later (older versions break on Nextcloud 33). It used to run a fork with a few import fixes; those were dropped on 2026-12-08. Recipe images work since 0.11.12.

* [NC Cookbook API Docs](https://nextcloud.github.io/cookbook/dev/api/0.1.2/index.html)
