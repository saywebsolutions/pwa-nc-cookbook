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
- Uses the [Azure Static Web Apps CLI](https://azure.github.io/static-web-apps-cli) which enables emulating your production environment locally, and gets you ready for deploying to Azure Static Web Apps!

and all with just a few button clicks 😊.

## Testing

Run the tests with:

`npm test`

This runs [Vitest](https://vitest.dev/) once (no watch mode) in a [happy-dom](https://github.com/capricorn86/happy-dom) environment. No Nextcloud server and no network are needed: the tests replace `fetch` with a stub that fakes the Cookbook API, and any request a test does not expect makes it fail. The tests live in `tests/` and are not part of `npm run build`.

The repository `.npmrc` sets `ignore-scripts=true` so `npm ci` works without Python or network access: the native `keytar` module (used only for keychain login) of the Azure SWA CLI is not built. `npm run`/`npm test` are not affected.

## Hosting

Trying Azure Static Web Apps: https://learn.microsoft.com/en-us/shows/deploy-websites-to-the-cloud-with-azure-static-web-apps/

### Deploy

`az login`
`az account show`
`az group create -n pwa-nc-cookbook -l centralus --query "properties.provisioningState"`
`az staticwebapp create -n pwa-nc-cookbook-site -g pwa-nc-cookbook --query "defaultHostname"`
`npx swa build`
`npx swa login --resource-group pwa-nc-cookbook --app-name pwa-nc-cookbook-site
`npx swa deploy --env production`

## Notes

Need to get images working; right now the api receipe image endpoint is throwing an exception in NC and just returning the default PNG. Need to debug that on the nextcloud side more.

* [NC Cookbook API Docs](https://nextcloud.github.io/cookbook/dev/api/0.1.2/index.html)
