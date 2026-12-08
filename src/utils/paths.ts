// Builds an in-app path under the base the app is served from (Vite's BASE_URL,
// for example '/' or '/pwa-nc-cookbook/'). BASE_URL is read on every call so the
// result always matches the current base. Imports nothing on purpose: components
// use it without pulling in the router.
export function resolveRouterPath(unresolvedPath?: string): string {
  const base: string = import.meta.env.BASE_URL || '/';
  if (!unresolvedPath) return base;
  return base + unresolvedPath.replace(/^\/+/, '');
}
