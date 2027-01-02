import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

import { robotsText, sitemapUrl } from './src/shared/seo/robots.ts';

const APPLICATION_CODE = /[\\/]src[\\/](?!i18n[\\/]locales[\\/]).+\.tsx?$/;
/**
 * The same without the pages themselves. A page that two addresses lead to is shared code as well, but in the chunk
 * every page fetches it would bring along whatever it needs itself (the station page its player) for all of them.
 */
const SHARED_CODE = /[\\/]src[\\/](?!i18n[\\/]locales[\\/])(?!.*[\\/]pages[\\/]).+\.tsx?$/;
const DASHBOARD_ROUTES = /[\\/]src[\\/]app[\\/]router[\\/](?:adminRoutes|AdminIndex)\.tsx$/;

const FORM_LIBRARIES = /node_modules[\\/](?:react-hook-form|@hookform|zod)[\\/]/;

interface ModuleGraph {
  getModuleInfo(id: string): { importedIds: readonly string[]; importers: readonly string[]; dynamicImporters: readonly string[] } | null;
}

/** Whether a module needs the form libraries, directly or through what it imports. */
function usesFormLibraries(moduleId: string, graph: ModuleGraph, seen = new Set<string>()): boolean {
  if (FORM_LIBRARIES.test(moduleId)) {
    return true;
  }

  if (seen.has(moduleId) || moduleId.includes('node_modules')) {
    return false;
  }

  seen.add(moduleId);
  return (graph.getModuleInfo(moduleId)?.importedIds ?? []).some((id) => usesFormLibraries(id, graph, seen));
}

/**
 * Names the chunk for modules that several lazily loaded pages share: `site` when at least one of those pages is a
 * public one, `admin` when all of them belong to the dashboard. A page belongs to the dashboard when only the route
 * table of the dashboard loads it, so the decision follows the routes and not the names of files.
 *
 * Shared code that needs the form libraries goes to `site-forms`: a page without a form would otherwise download
 * those libraries just because it shares a helper with a page that has one.
 */
function sharedBy(audience: 'public' | 'dashboard') {
  return (moduleId: string, graph: ModuleGraph): string | null => {
    const pages: string[] = [];
    const seen = new Set<string>();
    const queue = [moduleId];

    while (queue.length > 0) {
      const id = queue.pop() as string;

      if (seen.has(id)) {
        continue;
      }

      seen.add(id);
      const info = graph.getModuleInfo(id);

      if (info) {
        if (info.dynamicImporters.length > 0 && !pages.includes(id)) {
          pages.push(id);
        }

        queue.push(...info.importers);
      }
    }

    const dashboardOnly = pages.every((page) => (graph.getModuleInfo(page)?.dynamicImporters ?? []).every((importer) => DASHBOARD_ROUTES.test(importer)));

    if (audience === 'dashboard') {
      return dashboardOnly ? 'admin' : null;
    }

    if (dashboardOnly) {
      return null;
    }

    return usesFormLibraries(moduleId, graph) ? 'site-forms' : 'site';
  };
}

/**
 * Writes `robots.txt` into the build. It names the sitemap the API serves, whose address is only known here:
 * `VITE_API_BASE_URL` when the API has an address of its own, otherwise `VITE_SITE_URL` (the site passes `/api` on).
 */
function robotsFile(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  return {
    name: 'fadaa-iqraa-robots',
    apply: 'build',
    generateBundle() {
      if (!sitemapUrl(env.VITE_API_BASE_URL, env.VITE_SITE_URL)) {
        this.warn('robots.txt names no sitemap: set VITE_SITE_URL (or VITE_API_BASE_URL) to an address such as https://example.org.');
      }

      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsText(env.VITE_API_BASE_URL, env.VITE_SITE_URL) });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), robotsFile(mode)],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
  },
  preview: {
    port: 3000,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/, priority: 40 },
            { name: 'vendor-data', test: /node_modules[\\/](@tanstack|axios)[\\/]/, priority: 30 },
            { name: 'vendor-i18n', test: /node_modules[\\/](i18next|react-i18next)[\\/]/, priority: 30 },
            { name: 'vendor-forms', test: /node_modules[\\/](react-hook-form|@hookform|zod)[\\/]/, priority: 30 },
            // The icons of the first screen travel with it; the many icons only other pages and the dashboard use
            // are fetched with the first of those pages instead of by every visitor.
            { name: 'vendor-icons', test: /node_modules[\\/]lucide-react[\\/]/, tags: ['$initial'], priority: 31 },
            { name: 'vendor-icons-more', test: /node_modules[\\/]lucide-react[\\/]/, priority: 30 },
            // Left to itself the bundler gives every module that several pages share a file of its own, which made
            // the home page ask for more than thirty scripts of about a kilobyte each. Three files replace them.
            // `app`: everything the application imports before it can draw anything.
            { name: 'app', test: APPLICATION_CODE, tags: ['$initial'], priority: 20 },
            // Large parts that only some pages need are kept out of `site`, which every public page fetches: the
            // players, the comments of a live broadcast, the upload fields and the sign-in buttons of other providers.
            // Each takes its own files only (`includeDependenciesRecursively: false`): what those files share with
            // other pages stays where every page finds it, so that a page never fetches a player for a helper.
            { name: 'player', test: /[\\/]src[\\/]shared[\\/]components[\\/]media[\\/]/, priority: 18, includeDependenciesRecursively: false },
            { name: 'live-chat', test: /[\\/]src[\\/]modules[\\/]live[\\/]chat[\\/]/, priority: 18, includeDependenciesRecursively: false },
            { name: 'uploads', test: /[\\/]src[\\/]modules[\\/]mediaLibrary[\\/]/, minShareCount: 2, priority: 18, includeDependenciesRecursively: false },
            {
              name: 'sign-in',
              test: /[\\/]src[\\/]modules[\\/]authentication[\\/](?:components[\\/](?:ProviderButtons|SocialSignIn|PasswordField)|hooks[\\/]useExternalAuth|services[\\/]providerSdk)\./,
              priority: 18,
              includeDependenciesRecursively: false,
            },
            // `site`: what lazily loaded pages share when a public page is among them.
            { name: sharedBy('public'), debugName: 'site', test: SHARED_CODE, minShareCount: 2, priority: 15 },
            // `admin`: what only pages of the dashboard share, so that visitors never download it.
            { name: sharedBy('dashboard'), debugName: 'admin', test: SHARED_CODE, minShareCount: 2, priority: 10 },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    restoreMocks: true,
    include: ['src/**/*.test.{ts,tsx}'],
  },
}));
