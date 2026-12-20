# FADAA IQRAA (فضاء إقرأ) – Frontend

The web frontend of the FADAA IQRAA platform: the public website and the administration dashboard, both on the same .NET backend API (`/api/v1`).

- **Public platform**: home, stations (channels) grouped by category, Quran / Sunnah / children shortcuts, watch, listen, live, digital library, events, academies, courses and lessons with enrollment and progress, questions and answers, search, account.
- **Administration dashboard**: statistics and activity log, stations and their categories, content with its publishing workflow, content sections, academies, courses with modules and lessons, enrollments, questions workflow, users, roles and permissions, platform settings, content languages.

Stack: React 19, TypeScript (strict), Vite 8, Tailwind CSS 4, React Router 7, Axios, TanStack Query 5, React Hook Form + Zod, Lucide icons, i18next + react-i18next, hls.js (loaded only when an HLS stream is played). Tests: Vitest + React Testing Library.

> **Read [Verification status](#verification-status) before relying on this build.** The interface was run in a real browser against a verification build of the backend, not against the backend exactly as it ships. The 28 translations other than Arabic and English are machine drafts that no native speaker has read.

## Contents

1. [Requirements](#requirements)
2. [Quick start](#quick-start)
3. [Environment variables](#environment-variables)
4. [Connecting to the backend](#connecting-to-the-backend)
5. [Commands](#commands)
6. [Project structure](#project-structure)
7. [Authentication and authorization](#authentication-and-authorization)
8. [Languages](#languages)
9. [Stations, live streams and media](#stations-live-streams-and-media)
10. [Design system](#design-system)
11. [Tests](#tests)
12. [Verification status](#verification-status)
13. [Backend gaps and required changes](#backend-gaps-and-required-changes)
14. [Production build and deployment](#production-build-and-deployment)
15. [Troubleshooting](#troubleshooting)

## Requirements

| Tool | Version |
| --- | --- |
| Node.js | 22.12 or newer (developed with 22.23) |
| npm | 10 or newer |
| FADAA IQRAA backend | The .NET 9 API from `FadaaIqraa-Backend-MVP`, running and reachable from the browser |

## Quick start

```bash
npm install
npm run dev
```

The development server starts on `http://localhost:5173` and calls the backend at `https://localhost:7080`, which is where the backend listens when started as its README describes (`dotnet run --project FadaaIqraa.API --launch-profile https`). `http://localhost:5173` is already in the backend's development CORS list.

Sign in with the administrator account that you configured for the backend (`Seed:Admin:Email` / `Seed:Admin:Password` in the backend's user secrets or environment). This repository contains no credentials. Staff are taken to `/admin` after signing in; other users go to the public site.

## Environment variables

All variables are read at build time by Vite. Only variables prefixed with `VITE_` reach the browser, so never put a secret in them.

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | no | Origin of the backend, without `/api/v1` and without a trailing slash, for example `https://api.example.org`. Leave it empty when the frontend and the API are served from the same origin (a reverse proxy forwards `/api` to the backend). |
| `VITE_API_TIMEOUT_MS` | no | Request timeout in milliseconds. Default `20000`. |
| `VITE_SITE_URL` | no | Public address of the deployed site, used for canonical links and social sharing tags. |

Files, in Vite's order of precedence (a file higher in the list wins):

| File | Loaded for | In version control |
| --- | --- | --- |
| `.env.development.local`, `.env.production.local` | that mode only | no |
| `.env.development` | `npm run dev` | yes (local defaults, no secrets) |
| `.env.production` | `npm run build` | no |
| `.env.local` | every mode | no |
| `.env.example` | never loaded, a template | yes |

To point the development server at another backend, create `.env.development.local`. For a production build, set the variables in the build environment or create `.env.production` from `.env.example`.

## Connecting to the backend

- Base path: `VITE_API_BASE_URL` + `/api/v1`. Nothing else in the code contains an API address.
- Every response is read through the backend's envelope `{ success, message, data }`; errors through `{ success: false, code, message, errors, traceId }`.
- **CORS**: the backend only accepts browser calls from the origins in `Cors:AllowedOrigins`. Its development settings allow `http://localhost:5173` (`npm run dev`) and `http://localhost:3000` (`npm run preview`). In production add your site's origin, for example with the environment variable `Cors__AllowedOrigins__0=https://www.example.org`, or serve both from one origin.
- **HTTPS in development**: the browser must trust the ASP.NET Core development certificate (`dotnet dev-certs https --trust`). If you run the backend with the `http` launch profile instead, set `VITE_API_BASE_URL=http://localhost:5080` in `.env.development.local`. Do not call `http://localhost:5080` while the `https` profile is active: the backend redirects HTTP to HTTPS, and browsers refuse redirected CORS preflight requests.
- The frontend calls 110 endpoints. Each one was compared with the route attributes of the backend controllers; all 110 exist there (see [Verification status](#verification-status)).

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload on port 5173. |
| `npm run build` | Type-checks (`tsc --noEmit`) and writes the production build to `dist/`. |
| `npm run preview` | Serves `dist/` on port 3000 to check the production build locally. |
| `npm run typecheck` | Type-check only. |
| `npm test` | Runs the Vitest suite once. `npm run test:watch` re-runs on change. |
| `npm run i18n:check` | Validates every translation file against the Arabic source and checks that the translation status file is current. |
| `npm run i18n:status` | Regenerates `src/i18n/translation-status.json` from the translation files. |

To preview a production build against a local backend:

```bash
echo "VITE_API_BASE_URL=https://localhost:7080" > .env.production.local
npm run build
npm run preview
```

## Project structure

```
src/
  app/            application shell: providers, router, route tables, lazy route helper
  layouts/        PublicLayout, AuthLayout, AdminLayout and their header, footer, sidebar
  modules/        one folder per business module
    <module>/
      pages/        route components
      components/   module UI
      hooks/        TanStack Query hooks and mutations
      services/     the only place that calls the API client
      types/        request and response types that mirror the backend DTOs
  shared/
    api/          Axios client, interceptors, token store, ApiError, query client
    ui/           buttons, form controls, dialog, tabs, table, toast, states
    components/   SEO, brand logo, media players, error boundary, language selector, content language notes,
                  admin/ translation editor and language badges
    hooks/        formatting, validation rules, list parameters, mutations
    utils/        helpers
  i18n/           language registry, i18next setup, locales/<language>/<namespace>.json
  styles/         Tailwind theme tokens, utilities, global styles
  test/           test setup and shared fixtures
scripts/          translation check
```

Modules: `home`, `stations`, `categories`, `content`, `media`, `library`, `academies`, `courses`, `questions`, `search`, `authentication`, `platform`, `dashboard`, `users`.

Rules the code follows:

- Pages and components never call the API directly. They use hooks, and hooks use the module's service.
- Every route is lazy-loaded. Vendor code is split into separate chunks, and form libraries and hls.js are only downloaded by the pages that need them.
- Server state lives in TanStack Query. List filters, search text and the page number live in the URL, so lists can be bookmarked and shared.
- Search inputs are debounced, and requests are cancelled when the user navigates away or changes a filter.

## Authentication and authorization

### How the session works

1. `POST /auth/login` (or `/auth/register`) returns an access token (JWT) and a refresh token.
2. The **access token is kept in memory only**. It is never written to `localStorage`, `sessionStorage` or a cookie.
3. The **refresh token is kept in `sessionStorage`** (key `fadaa-iqraa.refresh-token`) so that reloading the tab does not sign the user out. It is removed when the tab is closed, on sign-out, and when the backend rejects it.
4. On start the app exchanges the refresh token for a new access token (`POST /auth/refresh`). The backend rotates refresh tokens, so each one is used once.
5. When the API answers `401` with the code `unauthorized` or `authentication_required`, the client refreshes once (concurrent requests share one refresh call) and repeats the request. If the refresh token is rejected, the session ends and the user returns to the sign-in page with a `returnUrl`.
6. Sign-out calls `POST /auth/logout` to revoke the refresh token. Changing the password revokes every session on the backend, so the app signs the user out afterwards.

### Limitation you should know about

The brief prefers HttpOnly cookies. **The backend does not support them**: it returns both tokens in the response body and accepts the refresh token only in the request body. A refresh token that JavaScript can read can be stolen by a script injected into the page (XSS). What this build does to limit that risk: the access token never touches storage; the refresh token is in `sessionStorage` rather than `localStorage`, is single-use and is revoked on sign-out; the app renders text through React and never injects HTML from the API; `returnUrl` values are restricted to same-site paths. To remove the limitation, change the backend as described under [Backend gaps](#backend-gaps-and-required-changes), then replace `src/shared/api/tokenStore.ts`. Serving the site with a strict Content-Security-Policy is recommended either way.

### Access control

- `/admin/**` is wrapped in route guards. A visitor who is not signed in is redirected to `/login`. A signed-in user without staff permissions gets the "not authorized" screen: the dashboard layout, its navigation and its data requests are never rendered or sent.
- Each dashboard route also declares the permissions it needs (`RequirePermission`), using the same permission codes as the backend (`stations.view`, `stations.manage`, `content.publish`, ...). The sidebar only lists permitted sections, and buttons for actions the user may not perform are not rendered.
- These checks are for user experience. **The backend remains the authority**: every admin endpoint enforces its own permission, and when it answers `403` the app shows a localized message.

## Languages

### What is supported

The interface ships in 30 languages: Arabic (the default, and the source text), English, French, Spanish, German, Turkish, Urdu, Persian, Indonesian, Malay, Bengali, Hindi, Chinese Simplified (`zh-CN`), Chinese Traditional (`zh-TW`), Japanese, Korean, Russian, Portuguese, Italian, Dutch, Swahili, Hausa, Somali, Pashto, Kurdish, Azerbaijani, Uzbek, Kazakh, Albanian and Bosnian.

Arabic, Urdu, Persian and Pashto are right-to-left. Kurdish is provided in Kurmanji, which is written in Latin script and is therefore left-to-right. Sorani, which is written in Arabic script, would be a language of its own (`ckb`) and would come out right-to-left without a code change.

A first-time visitor gets Arabic. A choice made in the language menu is saved in `localStorage` (`fadaa-iqraa.language`) and holds for the public site and the dashboard alike; signing in, signing out and reloading do not change it. Changing the language does not reload the page: `lang`, `dir` and `data-script` on `<html>` change, the layout mirrors (logical CSS properties throughout, no separate style sheets), and every API query is fetched again in the new language. Text typed into an open form is kept.

Every API request carries `Accept-Language` with the interface language, and the backend answers with the texts of that language or their fallback. Older codes keep working: `zh`, `zh-Hans` and `zh-Hant`, whether stored in a browser or sent by a backend, are read as `zh-CN` and `zh-TW`.

Translations live in `src/i18n/locales/<language>/<namespace>.json`. There are ten namespaces: `common`, `navigation`, `home`, `stations`, `academies`, `library`, `media`, `questions`, `auth` (the public interface) and `admin` (the dashboard). Arabic is bundled with the app; every other language is downloaded on demand, one namespace at a time. A string that a language lacks is taken from the next language in its order: Chinese Traditional and Simplified from each other, then English, then Arabic; Urdu, Persian and Pashto from Arabic, then English; every other language from English, then Arabic.

### The language registry

`src/i18n/languages.ts` is the one place that lists languages. An entry needs a code (a BCP 47 tag), an English name and a native name. Direction, script and the locale for dates and numbers may be given; what is left out is derived from the tag, so `he` is right-to-left and `sr-Cyrl` is Cyrillic without being told.

At run time the registry is merged with the languages the backend reports in its public settings. A language that an administrator adds in the dashboard therefore appears in the language menu and in the translation forms without a new build. Until it has locale files, its interface is shown in a fallback language and the menu says so.

### Adding a language

1. In the dashboard, open **Languages** and add it: code, names and writing direction. From then on content can be translated into it and visitors can choose it.
2. To translate the interface as well, add one line to `LANGUAGE_DEFINITIONS` in `src/i18n/languages.ts` and a folder `src/i18n/locales/<code>/` with the ten namespace files. Copy the English files and translate the values; keep the keys and the `{{placeholders}}`.
3. Run `npm run i18n:status`, then `npm run i18n:check`.
4. If the script has no bundled font (see [Design system](#design-system)), add its font package and one rule to `src/styles/globals.css`.

### Translation status

**No translation in this repository has been reviewed or certified by a professional translator.** Each language carries one of three statuses in `src/i18n/languages.ts`:

| Status | Meaning | Languages |
| --- | --- | --- |
| `source` | The original text of the interface. | Arabic |
| `unreviewed` | A complete translation written together with the source. Not yet reviewed by a professional editor. | English |
| `machine-draft` | A machine-drafted translation. It must be reviewed by a native speaker before production use. | the other 28 languages |

Coverage is counted from the files by `npm run i18n:status` and stored in `src/i18n/translation-status.json`. The language menu reads that file: machine drafts carry a marker, and a language without locale files says that the interface is not translated yet.

<!-- translation-status:start -->
The interface has 822 strings: 476 in the public interface and 346 in the dashboard. All 30 languages have every string.

| Language | Native name | Code | Direction | Status | Public interface | Dashboard |
| --- | --- | --- | --- | --- | --- | --- |
| Arabic | العربية | `ar` | RTL | `source` | 476 / 476 | 346 / 346 |
| English | English | `en` | LTR | `unreviewed` | 476 / 476 | 346 / 346 |
| French | Français | `fr` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Spanish | Español | `es` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| German | Deutsch | `de` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Turkish | Türkçe | `tr` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Urdu | اردو | `ur` | RTL | `machine-draft` | 476 / 476 | 346 / 346 |
| Persian | فارسی | `fa` | RTL | `machine-draft` | 476 / 476 | 346 / 346 |
| Indonesian | Bahasa Indonesia | `id` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Malay | Bahasa Melayu | `ms` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Bengali | বাংলা | `bn` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Hindi | हिन्दी | `hi` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Chinese (Simplified) | 简体中文 | `zh-CN` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Chinese (Traditional) | 繁體中文 | `zh-TW` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Japanese | 日本語 | `ja` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Korean | 한국어 | `ko` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Russian | Русский | `ru` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Portuguese | Português | `pt` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Italian | Italiano | `it` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Dutch | Nederlands | `nl` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Swahili | Kiswahili | `sw` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Hausa | Hausa | `ha` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Somali | Soomaali | `so` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Pashto | پښتو | `ps` | RTL | `machine-draft` | 476 / 476 | 346 / 346 |
| Kurdish (Kurmanji) | Kurdî | `ku` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Azerbaijani | Azərbaycanca | `az` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Uzbek | Oʻzbekcha | `uz` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Kazakh | Қазақша | `kk` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Albanian | Shqip | `sq` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
| Bosnian | Bosanski | `bs` | LTR | `machine-draft` | 476 / 476 | 346 / 346 |
<!-- translation-status:end -->

What "machine-draft" means here: the 28 drafts were written by an AI model, one pass per language, from the Arabic and English texts with one shared glossary. They are complete and use their terms consistently, but nobody who speaks these languages natively has read them, and none should be published as an official translation before that. The drafts most in need of a reviewer are Hausa, Somali, Pashto and Kurdish, then Uzbek, Kazakh, Swahili, Azerbaijani, Albanian and Bosnian. Religious terms (Quran, Sunnah, tafsir, fatwa, waqf, the Two Holy Mosques) were rendered with the usual word of each language and deserve a reviewer who knows the usage of that community.

`npm run i18n:check` fails if a registered language lacks a string, if a file contains an unknown key, an empty value or other `{{placeholders}}` than the Arabic source, if a locale folder is not registered, if more than 5% of a language's strings equal the Arabic text or more than 20% equal the English text, or if the status file is out of date. The test suite repeats these checks and also fails if two languages share more than 60% of their strings.

### Completing or correcting a language

1. Edit the files in `src/i18n/locales/<code>/`. Keep the keys and the `{{placeholders}}`.
2. Run `npm run i18n:status`, then `npm run i18n:check`.
3. After a native speaker has reviewed the language, set `status: 'reviewed'` on its line in `src/i18n/languages.ts`. The draft marker in the language menu then disappears.

Adding a string: add the key to the Arabic file first. TypeScript derives the valid keys from the Arabic files, so using a key that does not exist there is a compile error.

### Content that comes from the backend

- Stations, academies and categories have an Arabic source text and any number of translations. The backend resolves `name`, `specialization`, `description` and the related names for the request language; the interface shows what it is given and does not choose between languages itself.
- Videos, articles, courses, modules, lessons and questions are written in one language and can be translated into others. A visitor sees the translation in the interface language when there is one, and otherwise the fallback. When the text shown is not in the interface language, a note names the language it is in, and the text block is marked with that language and its direction. Detail pages list the languages a text is available in.
- The platform name and address are shown in the interface language when the settings hold them, otherwise in the language the backend falls back to. The slogan and the texts of the home page banner are shown from the settings only in the exact language; otherwise the interface's own translated text is used.
- Role names, permission names and setting labels have known keys and are translated in the interface. An unknown one is shown as the backend sent it.
- Error messages: the interface shows its own localized message for each error code, including the codes of translation errors per field. The original message of a business-rule error is shown as a detail line, labelled as coming from the server.
- The interface never machine-translates content and never presents a fallback as a translation.

### Translating content in the dashboard

The forms for stations, academies, the three kinds of categories, content, courses, modules and lessons have a **Translations** section, and a question has one for its text and answer. It holds one tab per language with the fields of that language, and a list to add any other enabled language. A tab shows whether its translation is complete, partial or empty. Nothing obliges a translation: a form saves with none, with some languages, or with some fields of a language. The source text is shown under each field for reference. Moving between tabs, or changing the interface language, does not discard what was typed. Lists show the languages each item is translated into.

Platform texts are translated under **Settings**: "Texts in other languages" adds the name, slogan, banner texts and address in any enabled language.

### Direction of text and of fields

- The page direction follows the interface language. Icons that point (arrows, chevrons) mirror with it.
- A field for free text (names, titles, descriptions, search, questions) takes its direction and alignment from what is typed into it, so Arabic typed into the English interface is right-aligned and English typed into the Arabic interface is left-aligned, line by line in a multi-line field. This is the CSS equivalent of `dir="auto"` (`unicode-bidi: plaintext`), provided by the `bidi-auto` utility that `TextField`, `TextAreaField` and `SearchInput` apply.
- Email addresses, links, phone numbers, numbers, passwords and URL identifiers are always left-to-right.
- A translation field is marked with the language it holds (`lang` and `dir`), so the browser's spelling, fonts and cursor follow that language and not the interface.
- Text that comes from the backend is rendered with `dir="auto"` or with its own language, never forced to the page direction.

## Stations, live streams and media

- The station list is whatever the backend returns. The backend seeds the 40 stations and their two categories named in the platform's vision document, all with the status "launching soon" and **without a stream address**.
- The interface never invents a stream address and never labels a station as live unless its status is `Live` **and** the backend holds a stream address for it. Until then the public station page says that the broadcast source has not been configured, and the dashboard marks the station "not configured yet".
- To put a real channel on air: sign in to the dashboard, open **Stations**, edit the station, paste the verified stream address into "live stream link", set the status to launched and save. Nothing else needs to change.
- Supported addresses: HLS playlists (`.m3u8`, played natively where the browser can and through hls.js elsewhere), files the browser can play directly (MP4, WebM, MP3, ...), and YouTube links (embedded through `youtube-nocookie.com`). If a stream cannot be loaded, the player says so instead of showing a live label.
- Images are addresses too: the backend has no upload endpoint, so logos, covers and thumbnails are entered as links.

## Design system

- Colours (`src/styles/theme.css`): primary green `#094B39`, deep green `#082D26`, gold `#C5A25B`, light green `#E4EFE3`, white, plus the ivory `#F4EFE3` used in the vision document. Derived shades are computed with `color-mix`, so the branding colours stored in the backend settings can re-tint the interface at runtime.
- Typography: Noto Sans Arabic (Arabic, Urdu, Persian, Pashto), Noto Sans (Latin, Cyrillic, Greek, Devanagari) and Noto Sans Bengali, self-hosted through `@fontsource-variable` (no request to a font CDN). Arabic keeps the typography it had. Each script has its own font stack, selected by `data-script` on `<html>` and by `lang` on any element in another language. Chinese, Japanese and Korean use the fonts of the visitor's device, because bundled fonts for them would add several megabytes per language. The base size is 17px for Arabic-script languages and 16px otherwise.
- The emblem is the one from the vision document. The geometric patterns and the hero illustration are original SVG drawings.
- Responsive behaviour: the public header becomes a drawer below 1280px, home page rows become swipeable rails on phones, and dashboard tables turn into cards whenever the table would not fit its container, whatever the language.
- Accessibility: semantic landmarks, a skip link, labelled controls, visible focus, native `<dialog>` for modals, `aria-live` toasts, reduced-motion support.

## Tests

```bash
npm test
```

The suite runs in jsdom with the real route table, providers and pages. HTTP is answered by `axios-mock-adapter` with responses in the backend's formats.

| Area | File |
| --- | --- |
| Authentication flows: validation, sign-in, token storage, wrong credentials, registration, session restore, sign-out, rejected refresh token | `src/modules/authentication/authentication.test.tsx` |
| Protected routes and admin permissions: anonymous redirect, member never sees the dashboard, per-permission sections and actions, direct address blocked, safe return address | `src/modules/authentication/access-control.test.tsx` |
| Channel CRUD: list, validation, create, duplicate number, server field errors, edit, hide, status, delete with confirmation, blocked delete, filters and search, details; translations: language tabs, adding a language, partial translations, unsaved text kept, translation errors from the server | `src/modules/stations/admin-stations.test.tsx` |
| Category filtering and public stations: grouping, category filter in the address, search, empty state, no fake live state, not-found | `src/modules/stations/public-stations.test.tsx` |
| Language registry: the 30 languages, older codes, direction and script from the tag, languages added by the backend, fallback order | `src/i18n/languages.test.ts` |
| Language switching: direction, persistence, `Accept-Language`, refetching in the new language, a language that exists only on the backend | `src/i18n/language-switching.test.tsx` |
| Direction of form fields: free text, email, password, numbers, multi-line and mixed text | `src/shared/ui/form-direction.test.tsx` |
| Translation values: form values, payloads, completeness, validation | `src/shared/utils/translations.test.ts` |
| Showing translated and fallback content: language marking, fallback note, available languages | `src/shared/components/content-language.test.tsx` |
| Translation files and status | `src/i18n/translation-status.test.ts` |
| Form validation rules | `src/shared/utils/validation.test.ts` |
| API client: envelope, bearer header, single refresh, session end, error mapping, cancellation | `src/shared/api/httpClient.test.ts` |
| API error handling in the interface: server failure with reference number, lost connection, localized messages, refused action, silent token renewal | `src/shared/api/error-handling.test.tsx` |

## Verification status

What was actually run while preparing this delivery, and what was not.

<!-- verification:start -->
### Run and passing

| Check | Result |
| --- | --- |
| `npm run build` (TypeScript type-check, then production build) | Passes with no TypeScript errors and no build warnings. |
| `npm test` | 118 tests in 13 files pass. |
| `npm run i18n:check` | Passes: 30 languages, 822 strings each. |
| Source scan | No interface text is written in a component: every visible string comes from the translation files. No physical `left` / `right` positioning classes remain, apart from the left alignment of fields that are always left-to-right. |
| Headless Chrome 158 on the production build, against the backend | 68 checks pass. Each of the 30 languages chosen in the language menu: direction, no reload, stored choice, every request sent again in that language, no missing glyph, no untranslated key on screen. The choice kept across reload, pages and sign-in. Field direction for email, password, free and mixed text. In the dashboard: French and Urdu translations typed into a station form, kept across tab changes, saved, returned by the API for French and Urdu requests, Arabic fallback for Persian, no borrowing for German, and shown on the public page in each language. At 390 px, no sideways scrolling on the home page and the stations page in any of the 30 languages. At 1366 px, the dashboard station list translated and without sideways scrolling in all 30. No script error. |
| Visual review | Five screenshots from that run were inspected: the home page in Urdu and in Bengali, the station form and its translation section in the Arabic dashboard, and the home page at phone width in German. |

"The backend" in that row is a verification build of the backend delivered with this frontend: the same source, compiled for .NET 10 with SQLite because neither .NET 9 packages nor SQL Server could be obtained in the environment (the backend README lists the differences). Requests went from the browser through the same origin to that API; no response was simulated.

### Not verified

- **Not run against the backend as it ships** (.NET 9, NuGet packages, SQL Server).
- In the browser, translations were entered through the station form only. The forms for academies, categories, content, courses, modules, lessons, questions and settings use the same editor and compile against the same types; the backend's own checks exercise their endpoints; but they were not driven in a browser.
- Only Chrome on Linux was used. Firefox, Safari and real phones were not tested. Chinese, Japanese and Korean were drawn with the fonts of the test machine; on a device without such fonts they depend on the system.
- Layout was measured at 390 px and 1366 px on the pages named above, not on every page in every language. A long word in one of the new languages can still wrap awkwardly somewhere.
- The 28 machine-draft translations were not reviewed by native speakers, and English was not reviewed by an editor.
- No real stream address was available, and no automated accessibility audit, screen-reader pass, Lighthouse run or load test was done.

### First run against the real backend

1. Start the backend as its README describes and confirm `https://localhost:7080/swagger` opens.
2. `npm install`, then `npm run dev`, and open `http://localhost:5173`.
3. The home page should list the seeded stations and academies in Arabic. If it shows "could not reach the server", see [Troubleshooting](#troubleshooting).
4. Choose English, then another language, in the language menu. Station names should change to English and then fall back, and the page should mirror for Urdu.
5. Sign in with the backend administrator account. In **Stations**, edit a station, add a translation in the **Translations** section and save. Check `/stations` in that language.
6. Register a normal account and confirm that `/admin` shows "not authorized".
<!-- verification:end -->

## Backend gaps and required changes

Features in the brief or the vision document that the current backend does not support. The frontend does not simulate any of them.

| Gap | Effect in the frontend | Backend change needed |
| --- | --- | --- |
| No HttpOnly cookie authentication | The refresh token is kept in `sessionStorage` (see above). | Issue the refresh token as a `Secure`, `HttpOnly`, `SameSite` cookie on login, register and refresh, read it from the cookie on refresh and logout, and allow credentials in CORS for the site's origin. |
| No password recovery and no email verification | The sign-in page has no "forgot password" link. An administrator can reset a user's password from the dashboard. | Endpoints to request and complete a password reset and to confirm an email address, with an email sender. |
| No file upload | Logos, covers, thumbnails and lesson materials are entered as links. | An upload endpoint with storage, validation and a returned address. |
| No hero image setting | The hero illustration is built in. | A setting for a hero image, if one is wanted. |
| Stations have no language, media type or "featured" flag, and no "newest" order in the public list | Public station filters are category, launch status and search. The dashboard can sort by newest. | Add the fields to the station and the public query, or expose `createdAt` sorting publicly. |
| No notifications API | The bell in the dashboard shows real pending counts from the statistics endpoint (content in review, new and answered questions). | A notifications resource if per-user notifications are wanted. |
| Endowment support ("دعم الوقف") | Not shown. | A donations or endowment module. |
| Library is limited to the content types `Book` and `Article` | The digital library lists those two types. | Additional types or a dedicated library resource if needed. |
| No endpoint that lists lessons across courses, and none that suggests the next station number | Lessons are managed inside their course. The station form suggests the highest number plus one from the list. | Optional. |
| Branding colours are settings, but patterns and illustrations are files | Colours change at runtime. Pattern tiles and the hero illustration keep their built-in colours. | None. Listed for completeness. |
| `PUT /admin/stations/order` (bulk reorder) exists in the backend | Not used. Order is edited per station through "display order". | None. |

## Production build and deployment

```bash
npm ci
VITE_API_BASE_URL=https://api.example.org VITE_SITE_URL=https://www.example.org npm run build
```

`dist/` is a static site. Host it on any static server or CDN with these rules:

1. **Single-page fallback**: every path that is not a file must return `index.html`, otherwise reloading `/stations` gives a 404.
2. **Caching**: files under `/assets/` have content hashes in their names and can be cached for a year (`Cache-Control: public, max-age=31536000, immutable`). `index.html` must not be cached (`no-cache`).
3. **CORS**: add the site's origin to the backend's `Cors:AllowedOrigins`, or serve both from one origin as below.

nginx, site and API on one origin (leave `VITE_API_BASE_URL` empty for this layout):

```nginx
server {
  listen 443 ssl;
  server_name www.example.org;
  root /var/www/fadaa-iqraa/dist;

  location /assets/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
    try_files $uri =404;
  }

  location /api/ {
    proxy_pass http://127.0.0.1:5080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  location / {
    add_header Cache-Control "no-cache";
    try_files $uri /index.html;
  }
}
```

IIS (`web.config` next to `index.html`, requires the URL Rewrite module):

```xml
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <rule name="spa" stopProcessing="true">
          <match url=".*" />
          <conditions logicalGrouping="MatchAll">
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
            <add input="{REQUEST_URI}" pattern="^/api/" negate="true" />
          </conditions>
          <action type="Rewrite" url="/index.html" />
        </rule>
      </rules>
    </rewrite>
  </system.webServer>
</configuration>
```

Recommended response headers for the site: a Content-Security-Policy that limits `connect-src` to the API origin and the stream hosts, `media-src` to the stream and media hosts, `frame-src` to `https://www.youtube-nocookie.com`, and `script-src 'self'`; plus `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`. The exact hosts depend on where your streams and images are served from.

The site is rendered in the browser. Search engines that run JavaScript index it, and each page sets its own title, description, canonical link and social tags. If link previews on social networks matter for every page, add pre-rendering or server-side rendering in front of it.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| Every page shows "could not reach the server" | The backend is not running, `VITE_API_BASE_URL` is wrong, the development certificate is not trusted (`dotnet dev-certs https --trust`), or the site's origin is missing from the backend's `Cors:AllowedOrigins`. The browser console shows which. |
| Sign-in works, but the session is lost on reload | The browser blocks `sessionStorage` (strict private mode). The app still works for the lifetime of the page. |
| `/admin` shows "not authorized" | The account has no staff permission. Assign a role in the dashboard (Users) with an administrator account. |
| A station page says the broadcast source is not configured | No stream address is stored for it. See [Stations, live streams and media](#stations-live-streams-and-media). |
| A language shows English text | That language, or that part of it, is not translated yet. See [Translation status](#translation-status). |
| `npm run preview` cannot reach the API | `dist/` was built without `VITE_API_BASE_URL`. See [Commands](#commands). |
