import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const APPLICATION_CODE = /[\\/]src[\\/](?!i18n[\\/]locales[\\/]).+\.tsx?$/;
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

export default defineConfig({
  plugins: [react(), tailwindcss()],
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
            { name: 'vendor-icons', test: /node_modules[\\/]lucide-react[\\/]/, priority: 30 },
            // Left to itself the bundler gives every module that several pages share a file of its own, which made
            // the home page ask for more than thirty scripts of about a kilobyte each. Three files replace them.
            // `app`: everything the application imports before it can draw anything.
            { name: 'app', test: APPLICATION_CODE, tags: ['$initial'], priority: 20 },
            // `site`: what lazily loaded pages share when a public page is among them.
            { name: sharedBy('public'), debugName: 'site', test: APPLICATION_CODE, minShareCount: 2, priority: 15 },
            // `admin`: what only pages of the dashboard share, so that visitors never download it.
            { name: sharedBy('dashboard'), debugName: 'admin', test: APPLICATION_CODE, minShareCount: 2, priority: 10 },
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
});
