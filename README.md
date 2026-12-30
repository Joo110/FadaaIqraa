# FADAA IQRAA (فضاء إقرأ) – Frontend

The web frontend of the FADAA IQRAA platform: the public website and the administration dashboard, both on the same .NET backend API (`/api/v1`).

- **Public platform**: a home page with hero banners, sections in the order the administrators set and content rows they compose, stations (channels) grouped by category, main channels with their subchannels, Quran / Sunnah / children shortcuts, watch, listen, live broadcasts with their watch pages, podcasts and their episodes, digital library, events, academies, courses and lessons with enrollment and progress, questions and answers, search, account.
- **Administration dashboard**: statistics and activity log, stations with their categories, subchannels and order, content with its publishing workflow, the digital library, content sections, academies, courses with modules and lessons, a list of all lessons, enrollments, questions workflow, the media library with image, audio and video upload, the home page (banners and sections), podcasts with their episodes and categories, live broadcasts with a studio that sends the camera and microphone of the browser, users, roles and permissions, platform settings, content languages.

Stack: React 19, TypeScript (strict), Vite 8, Tailwind CSS 4, React Router 7, Axios, TanStack Query 5, React Hook Form + Zod, Lucide icons, i18next + react-i18next, hls.js (loaded only when an HLS stream is played). Tests: Vitest + React Testing Library.

> **Read [Verification status](#verification-status) before relying on this build.** This version was built, tested and driven in a real browser against the backend of the same delivery (`FadaaIqraa.API`, Release build) on **SQL Server 2022**. The live studio sent a real stream to separate viewers, with Chrome's synthetic camera: no physical camera, no phone and no browser other than Chrome was involved. The 28 translations other than Arabic and English are machine drafts that no native speaker has read.

This version completes Phase 1 of the platform enhancement ([docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)) and adds the podcast section and the live studio. The delivery of 30 December 2026 makes that module steadier on bad connections, on phones and for larger audiences, and adds podcasts to the site search (the rows marked 30 December under [What is new](#what-is-new)). It needs the backend of the same delivery. What changed is in [What is new](#what-is-new); what was measured is in [docs/PERFORMANCE.md](docs/PERFORMANCE.md); everything that was run, with its result, is in [docs/VERIFICATION_REPORT.md](docs/VERIFICATION_REPORT.md); what is done and what is left is in [docs/FEATURES.md](docs/FEATURES.md); how to try the studio with a real camera is in [docs/SETUP.md](docs/SETUP.md), section 6.

## Contents

1. [What is new](#what-is-new)
2. [Requirements](#requirements)
3. [Quick start](#quick-start)
4. [Environment variables](#environment-variables)
5. [Connecting to the backend](#connecting-to-the-backend)
6. [Commands](#commands)
7. [Project structure](#project-structure)
8. [Authentication and authorization](#authentication-and-authorization)
9. [Languages](#languages)
10. [Stations, live streams and media](#stations-live-streams-and-media)
11. [Podcasts and live broadcasts](#podcasts-and-live-broadcasts)
12. [Channels and subchannels](#channels-and-subchannels)
13. [Images and the media library](#images-and-the-media-library)
14. [The home page](#the-home-page)
15. [Design system](#design-system)
16. [Tests](#tests)
17. [Verification status](#verification-status)
18. [Backend gaps and required changes](#backend-gaps-and-required-changes)
19. [Production build and deployment](#production-build-and-deployment)
20. [Troubleshooting](#troubleshooting)

## What is new

Compared with `FadaaIqraa-Frontend-Multilingual-Final.zip`. Nothing was removed; every page, route and API call of that version is still there.

| Area | Change |
| --- | --- |
| Image upload | Every image field of the dashboard (station, academy, content, course, user picture, branding logos, hero banner) uploads from the device: choose a file or drop it on the field, crop it to the shape the place needs, watch the progress, replace or remove it. An image of the library can be reused, and an external address can still be typed. See [Images and the media library](#images-and-the-media-library). |
| Media library | A dashboard section to browse, search and filter the uploaded images, upload several at once, see dimensions, file size and where each image is used, replace an image everywhere it is shown, and delete the ones nothing uses. |
| Channels and subchannels | A station can be a main channel or a subchannel of one. Each has its own page with cover, logo, description, live broadcast, content, links and, for a main channel, its subchannels. The dashboard sets the parent, the links and the order. See [Channels and subchannels](#channels-and-subchannels). |
| Home page | Hero banners with picture, texts, a linked channel with its live indicator, two buttons, a schedule and an order; and the sections of the home page can be reordered, switched off and scheduled. See [The home page](#the-home-page). |
| Restored | Three things an earlier delivery had and the received version lacked: the dashboard list of all lessons, the dashboard section for the digital library, and the suggested structure of station categories. |
| Loading | The home page needs 7 script files instead of 38 and no longer downloads the list of all stations. Uploaded images are served in the size the screen needs (`srcset`), so a card on a phone downloads a 320 or 640 px copy rather than the original. The footer no longer jumps while a page loads. Details and method: [docs/PERFORMANCE.md](docs/PERFORMANCE.md). |
| Themes | Light and dark. The visitor chooses from the header, the mobile menu or the dashboard bar; without a choice the site follows the device. See [Design system](#design-system). |
| Readability | Muted text, small gold text and three overlays on pictures were below the WCAG AA contrast ratio in the light theme and were adjusted. |
| Dashboard | The sidebar collapses to icons (the choice is remembered), every page shows where it is (Dashboard › Section › Page), and the theme can be changed from the phone drawer. |
| Content rows (29 December) | Under the content showcase of the home page, administrators add rows of content: chosen by hand in a chosen order, or filled automatically with the latest or the most viewed content of a type or a channel. Each row is one line that moves sideways. See [The home page](#the-home-page). |
| A member's own picture (29 December) | Every signed-in person uploads, replaces and removes their profile picture on the account page; the header shows it in the account button. |
| Category pictures (29 December) | A channel category can have a picture, shown beside its heading on the channels page. |
| Staying signed in (29 December) | Reloading twice in quick succession or duplicating a tab no longer signs the user out. See [Authentication and authorization](#authentication-and-authorization). |
| First banner sooner (29 December) | The home page asks for its data, and for the first banner's picture, before the application has loaded. See [The home page](#the-home-page) and [docs/PERFORMANCE.md](docs/PERFORMANCE.md). |
| Podcasts (this round) | A public section (`/podcasts`, a page per podcast, a page per episode with an audio or video player) and a dashboard module: podcasts, their episodes with uploaded or external audio and video, covers, presenters and guests, categories, scheduling, featured mark, order, translations. See [Podcasts and live broadcasts](#podcasts-and-live-broadcasts). |
| Live broadcasts and the studio (this round) | Administrators go on air from the camera and microphone of their browser, or link an external stream; visitors watch on `/live/{broadcast}`; the home page, the live page and the podcast page announce a broadcast while it is on air; a recording becomes a podcast episode. |
| Audio and video files (this round) | The media library takes audio and video files beside images, with their own tabs, upload progress, usage and delete protection. |
| Home page on phones (this round) | Pictures under the first screen wait for the first banner picture, cards in rows ask for the size they are shown at, and the sections under the first screen are built after the first paint. Lighthouse on a simulated phone: 63–74 → 85–89 with picture banners, 89 → 95 without. [docs/PERFORMANCE.md](docs/PERFORMANCE.md). |
| Podcasts in the site search (30 December) | The search of the header finds podcasts and episodes and shows them as two more groups, with the cards of the podcast pages. |
| The studio on a bad connection (30 December) | What cannot be sent waits in order, up to two minutes of broadcast, and is sent several parts at a time when the connection is back, so the broadcast catches up within a second or two and its recording has no hole. After a restart of the API the same recording goes on. The studio says how much is waiting when it is more than five seconds. See [The studio](#the-studio). |
| The studio on a phone (30 December) | A turned phone gives viewers a break of two to three seconds instead of a broken picture; the screen stays awake after a visit to another application; a computer that can only send Opus sound, which older iPhones cannot play, says so. |
| Players (30 December) | A live stream that fails is taken up again on every browser, also on those that play HLS themselves; the player and the studio's preview fit a phone held sideways; YouTube plays in the page on an iPhone; unlisted Vimeo events are shown with their key. Watch pages ask for the state of a broadcast as often as the API tells them, less often for large audiences. See [The players](#the-players). |
| Found by running against the real backend | Two defects of the received version were fixed: an item created with an Arabic title could not be saved again (the editor refused the identifier the server had generated), and deleting a course or content item from its editor asked the server for the deleted record once more. |

Deliberately not in this version, because they belong to Phase 2 and would be empty shells without it: the follow button and follower counts, and the free/premium indicator. They are listed in [docs/FEATURES.md](docs/FEATURES.md).

## Requirements

| Tool | Version |
| --- | --- |
| Node.js | 22.12 or newer (developed with 22.23) |
| npm | 10 or newer |
| FADAA IQRAA backend | The .NET 9 API of the same delivery (`FadaaIqraa-Backend`), running and reachable from the browser. Its database must have all five migrations applied. |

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
- The frontend calls 134 of the backend's 149 endpoints. The list of calls in `src/modules/*/services` was compared with the backend's OpenAPI document: all 134 exist there. The 15 it does not call are single-item reads whose data the lists already carry, three content lists that the home endpoint includes, and the maintenance call that updates stored image addresses after the storage has moved (see the backend README).
- Uploaded images are served by the backend under `/media` (or by the storage or CDN that the backend's `Media:PublicBaseUrl` names). The frontend uses the addresses the API returns and never builds one itself, except for the smaller copies of an uploaded image, whose names follow from the address (see [Images and the media library](#images-and-the-media-library)).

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
    components/   SEO, brand logo, media players, error boundary, language and theme selectors, content language
                  notes, DeferredSection (draws a section after the first screen),
                  admin/ page header with breadcrumbs, translation editor and language badges
    theme/        the light and dark theme: the visitor's choice and the theme in effect
    hooks/        formatting, validation rules, list parameters, mutations
    utils/        helpers
  i18n/           language registry, i18next setup, locales/<language>/<namespace>.json
  styles/         Tailwind theme tokens for both themes, utilities, global styles
  test/           test setup and shared fixtures
public/boot.js    sets the theme on <html> before the first paint
scripts/          translation check
docs/             implementation plan, performance report, verification report, feature list, setup guide
```

Modules: `home`, `stations`, `categories`, `content`, `media` (the watch, listen and live pages), `mediaLibrary` (image, audio and video upload and the dashboard media library), `podcasts` (public pages and dashboard), `live` (broadcast cards, the watch page, the dashboard list and the studio), `library`, `academies`, `courses`, `questions`, `search`, `authentication`, `platform`, `dashboard`, `users`. The players are in `shared/components/media`.

Rules the code follows:

- Pages and components never call the API directly. They use hooks, and hooks use the module's service.
- Every route except the home page is lazy-loaded; the home page ships with the application, because most visits start there. Vendor code is split into separate chunks, form libraries and hls.js are only downloaded by the pages that need them, and what pages share goes into three files (`site`, `site-forms`, `admin`) instead of one file per module. The rule is in `vite.config.ts`.
- Server state lives in TanStack Query. List filters, search text and the page number live in the URL, so lists can be bookmarked and shared.
- Search inputs are debounced, and requests are cancelled when the user navigates away or changes a filter.

## Authentication and authorization

### How the session works

1. `POST /auth/login` (or `/auth/register`) returns an access token (JWT) and a refresh token.
2. The **access token is kept in memory only**. It is never written to `localStorage`, `sessionStorage` or a cookie.
3. The **refresh token is kept in `sessionStorage`** (key `fadaa-iqraa.refresh-token`) so that reloading the tab does not sign the user out. It is removed when the tab is closed, on sign-out, and when the backend rejects it.
4. On start the app exchanges the refresh token for a new access token (`POST /auth/refresh`). The backend rotates refresh tokens: each exchange answers with a new one and ends the old one.
5. When the API answers `401` with the code `unauthorized` or `authentication_required`, the client refreshes once (concurrent requests share one refresh call) and repeats the request. If the backend refuses the refresh token (`400`, `401` or `403`), the session ends and the user returns to the sign-in page with a `returnUrl`. If the exchange fails for another reason (no connection, `429`, a server error), the stored token is kept, so the next page load can try again.
6. Sign-out calls `POST /auth/logout` to revoke the refresh token. Changing the password revokes every session on the backend, so the app signs the user out afterwards.

### Limitation you should know about

The brief prefers HttpOnly cookies. **The backend does not support them**: it returns both tokens in the response body and accepts the refresh token only in the request body. A refresh token that JavaScript can read can be stolen by a script injected into the page (XSS). What this build does to limit that risk: the access token never touches storage; the refresh token is in `sessionStorage` rather than `localStorage`, is single-use and is revoked on sign-out; the app renders text through React and never injects HTML from the API; `returnUrl` values are restricted to same-site paths. To remove the limitation, change the backend as described under [Backend gaps](#backend-gaps-and-required-changes), then replace `src/shared/api/tokenStore.ts`. Serving the site with a strict Content-Security-Policy is recommended either way.

**Two page loads at the same moment, and several tabs.** Every full page load renews the session with the stored refresh token. Until 29 December a second load that started before the first had stored its answer sent a token the backend had already ended, and the backend, taking that for theft, ended every session of the user. Three things now prevent it:

- The backend accepts a token that was exchanged a moment ago once more (30 seconds unless `Auth:RefreshTokenReuseGraceSeconds` says otherwise) and answers with a session of its own. This is the part that fixes the double reload. Its price and its limits are described in the backend README under "Security".
- Tabs tell each other. A duplicated tab starts with a copy of the first tab's refresh token. When one tab renews, it announces the old and the new token on a `BroadcastChannel` named `fadaa-iqraa.session`, and a tab that still holds the old one takes the new one; when one tab signs out, a tab holding the same token signs out with it. The channel exists only inside the browser, for pages of this site.
- A failed renewal no longer ends the session by itself (point 5 above).

With the backend's window set to 0, the old behaviour is back: the notices between tabs still help, the double reload signs the user out again.

### What else the site keeps in the browser

Besides the refresh token above, only preferences and public data, in `localStorage`:

| Key | What |
| --- | --- |
| `fadaa-iqraa.language` | The interface language the visitor chose. |
| `fadaa-iqraa.theme` | `light` or `dark` when the visitor chose a theme; absent while the site follows the device. |
| `fadaa-iqraa.admin-sidebar` | `collapsed` or `expanded`, for the dashboard sidebar. |
| `fadaa-iqraa.settings` | The public platform settings as the server last sent them (name, colours, hero texts, languages): the same data every visitor receives without signing in. It lets the next visit start with the right texts and colours while the server is asked again. |

### Access control

- `/admin/**` is wrapped in route guards. A visitor who is not signed in is redirected to `/login`. A signed-in user without staff permissions gets the "not authorized" screen: the dashboard layout, its navigation and its data requests are never rendered or sent.
- Each dashboard route also declares the permissions it needs (`RequirePermission`), using the same permission codes as the backend (`stations.view`, `stations.manage`, `content.publish`, `media.view`, `media.manage`, ...). The sidebar only lists permitted sections, and buttons for actions the user may not perform are not rendered. An image field offers upload only to a user with `media.manage` and the library only with `media.view`; everyone else gets the address field, as before.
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
The interface has 1,238 strings: 552 in the public interface and 686 in the dashboard. All 30 languages have every string.

| Language | Native name | Code | Direction | Status | Public interface | Dashboard |
| --- | --- | --- | --- | --- | --- | --- |
| Arabic | العربية | `ar` | RTL | `source` | 552 / 552 | 686 / 686 |
| English | English | `en` | LTR | `unreviewed` | 552 / 552 | 686 / 686 |
| French | Français | `fr` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Spanish | Español | `es` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| German | Deutsch | `de` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Turkish | Türkçe | `tr` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Urdu | اردو | `ur` | RTL | `machine-draft` | 552 / 552 | 686 / 686 |
| Persian | فارسی | `fa` | RTL | `machine-draft` | 552 / 552 | 686 / 686 |
| Indonesian | Bahasa Indonesia | `id` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Malay | Bahasa Melayu | `ms` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Bengali | বাংলা | `bn` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Hindi | हिन्दी | `hi` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Chinese (Simplified) | 简体中文 | `zh-CN` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Chinese (Traditional) | 繁體中文 | `zh-TW` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Japanese | 日本語 | `ja` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Korean | 한국어 | `ko` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Russian | Русский | `ru` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Portuguese | Português | `pt` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Italian | Italiano | `it` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Dutch | Nederlands | `nl` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Swahili | Kiswahili | `sw` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Hausa | Hausa | `ha` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Somali | Soomaali | `so` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Pashto | پښتو | `ps` | RTL | `machine-draft` | 552 / 552 | 686 / 686 |
| Kurdish (Kurmanji) | Kurdî | `ku` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Azerbaijani | Azərbaycanca | `az` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Uzbek | Oʻzbekcha | `uz` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Kazakh | Қазақша | `kk` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Albanian | Shqip | `sq` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
| Bosnian | Bosanski | `bs` | LTR | `machine-draft` | 552 / 552 | 686 / 686 |
<!-- translation-status:end -->

What "machine-draft" means here: the 28 drafts were written by an AI model, one pass per language, from the Arabic and English texts with one shared glossary. That includes the 190 texts added in Phase 1 for image upload, the media library, channels, the home page, profile pictures and content rows, and the 210 texts of the podcast and live sections. They are complete and use their terms consistently, but nobody who speaks these languages natively has read them, and none should be published as an official translation before that. The drafts most in need of a reviewer are Hausa, Somali, Pashto and Kurdish, then Uzbek, Kazakh, Swahili, Azerbaijani, Albanian and Bosnian. Religious terms (Quran, Sunnah, tafsir, fatwa, waqf, the Two Holy Mosques) were rendered with the usual word of each language and deserve a reviewer who knows the usage of that community.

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
- The stream address of a station and the media of a content item (video, audio, documents) are still entered as links. Audio and video files are uploaded for podcast episodes; see the next section.

## Podcasts and live broadcasts

### What visitors see

| Page | What it shows |
| --- | --- |
| `/podcasts` | Filled by one request: Live now, Upcoming broadcasts, Latest episodes, Featured episodes, Featured podcasts, Most played episodes, Podcast categories, All podcasts (twelve at a time) and Previous broadcasts. A section with nothing in it is not drawn. Search and the filters (text, category, audio or video, latest or most played) live in the address, like every other list. |
| `/podcasts/{podcast}` | Cover, description, presenters, and the episodes in the order the dashboard set |
| `/episodes/{episode}` | The player, the description, guests, the podcast it belongs to and more of its episodes. A play is counted when playback starts. |
| `/live` | The stations that broadcast now, as before, and the live broadcasts: on air, upcoming, previous |
| `/live/{broadcast}` | The watch page. It asks the API every four seconds how the broadcast stands and follows it without a reload: the start time before it begins, the player while it is on air, "will start in a moment" while nothing arrives from the studio, the recording and the link to its episode afterwards, and a new player when the source is switched. It shows how many are watching. |
| Home page | A section directly under the opening while a broadcast is on air, whatever sections the page is set to show |

### The players

`shared/components/media/mediaSource.ts` decides from an address how it is played: an HLS playlist, a media file, a YouTube link or a Vimeo link. `VideoPlayer` plays HLS through hls.js, loaded only then, except in Safari and on iPhone and iPad, which play HLS themselves. A live stream is followed two segments behind its newest part and tried again for half a minute when it falters, on both paths: where the browser plays HLS itself, a stream that fails is asked for again up to twelve times, 2.5 seconds apart, and if it never gets going hls.js takes over once; where hls.js cannot run, the browser's own player is the fallback. The player is never taller than the screen of a phone held sideways (`player-fits-screen` in `styles/utilities.css`). YouTube is shown through `youtube-nocookie.com` with `playsinline=1`, Vimeo through its own player frame, both with a referrer policy that tells the provider which site shows the video (YouTube refuses a frame that hides it). Which addresses are recognised is decided by one list of 62 cases, `externalStreams.fixture.json`, that the backend's tests read as well. The watch page of a broadcast asks the API for its state as often as the answer says (`pollSeconds`), a little earlier or later each time so that viewers do not ask in step. Nothing is requested before play is pressed, and starting one player pauses the others, as before.

### The dashboard

- **Podcasts** and **Podcast categories**: lists with search, the form with translations, publish and feature from the row's menu. A podcast's name opens its episodes: add, edit, publish now or schedule, feature, order with the arrows.
- **The recording of an episode** is a `MediaFileField`: upload a file from the device (the bar shows the progress and the upload can be cancelled), pick one from the library, or type an external address. The duration is read from the file in the browser and can be corrected.
- **Media library**: tabs for images, audio and video. A file names the episodes that play it and cannot be deleted while one does.
- **Live broadcasts**: the list shows source, status, signal and viewers and refreshes every ten seconds while something is on air. The form takes title, description, category, thumbnail, schedule, the source (studio camera or external stream, with a preview of the stream) and the recording switch. The row's menu shows or hides the broadcast, sets an external one on air or ends it, switches the source, turns a recording into an episode, and deletes a recording.

### The studio

`/admin/live/{broadcast}/studio`, for accounts with `live.broadcast`.

1. "Allow camera and microphone" asks the browser for the devices and shows the preview. Nothing is sent yet.
2. Camera, microphone and quality (360p, 720p, 1080p) can be chosen before and during the broadcast; camera and microphone can be switched off and on.
3. "Go live" starts a session on the API. `MediaRecorder` records fragmented MP4 (H.264 with AAC, or with Opus where the browser has no AAC encoder), a key frame every two seconds, and hands over a part every second or two; the parts are posted to the API in order.
4. What cannot be sent waits: as much of the broadcast as the API will still take after a silence (two minutes unless the API is configured otherwise) and at most 96 MB, counted by the time it took to record. When the connection is back, the waiting parts are sent several at a time (up to eight, or 6 MB, per request). A request without an answer is sent again unchanged until the API has it. From five seconds of waiting on, the page says how much waits and suggests a lower quality. On a connection that stays too slow the limit is reached; the broadcast then continues from now, with a cut in the recording.
5. After a restart of the API the same recording continues in a new session: the page keeps the header of the recording and sends it again in front of what waited. If the API cannot follow, if the recorder stopped, or after a change of camera, microphone or quality, the stream starts again as a new part and viewers see a short break. The page shows "On air", "Reconnecting…" or why it stopped.
6. The picture is watched while on air. A camera that changes the size of its picture by itself, as a turned phone does, would leave a recording that no player can read from that point; the page notices the change in its preview and starts the stream afresh at once.
7. "End broadcast" first sends what still waits, then stops the session; the page reports the recording and offers to turn it into an episode.

The logic is in `modules/live/studio/broadcaster.ts`, which knows nothing about React and is tested on its own; `useStudio.ts` holds the devices, the permission states, the request to keep the screen awake (asked again whenever the page returns from the background) and the watch on the picture.

**What the studio needs and what it cannot do**

- A browser that records MP4 with H.264: Chrome or Edge 126 or later, or Safari. Firefox records WebM only; the page says so instead of offering buttons that fail.
- An `https` address (or `localhost`). Browsers do not hand out the camera otherwise; the page says so.
- The page must stay open while on air, and on a phone in front: mobile browsers stop the camera of a page in the background. Leaving the page asks for confirmation; the server ends a broadcast two minutes after the last part arrived. Opening the studio of a broadcast that is on air offers "Continue the broadcast here".
- One quality, no screen sharing, no second camera, no guests, no chat. Viewers are six to ten seconds behind.
- Chrome on Linux sends Opus sound because it has no AAC encoder; the page says so, because iPhones with an older system cannot play it. Chrome and Edge on Windows and macOS, and Safari, send AAC.
- Only Chrome with its synthetic camera, or a camera fed from a file, was used to verify it. [docs/SETUP.md](docs/SETUP.md), section 6, is the procedure for a real camera and a phone.

## Channels and subchannels

A station is either a **main channel** or a **subchannel** of one. There are two levels and no more.

- **Public site.** `/stations` lists the main channels; a card says how many subchannels a channel has. Searching looks through both levels. Every channel, main or sub, has its own page at `/stations/<identifier>` with its cover as a banner, logo, name, specialization and description, the live broadcast when there is one, its content (searchable, filtered by type and by the channel's programmes, ordered by latest, oldest, most viewed or title), its links (website, YouTube, X, Facebook, Instagram, Telegram, WhatsApp, TikTok) and figures (published items, views, languages of its content). A main channel's page lists its subchannels; a subchannel's page names its main channel and links back to it.
- **Dashboard.** The station form has a "parent channel" field and the eight link fields. A subchannel takes the category of its main channel, so that field is locked for it. The list can be narrowed to the main channels or to the subchannels of one channel; in such a list, and without a search or another filter, the arrows of each row move the channel up or down among its siblings (`PUT /admin/stations/order`). Create, edit, delete, show or hide, and launch status work for both levels as before.
- **Rules, enforced by the backend.** A subchannel cannot have subchannels, a channel cannot be its own parent, and a channel that has subchannels cannot become one. Hiding a main channel hides its subchannels and their content from visitors. A channel that still has subchannels cannot be deleted; the dashboard says so and names the reason.

Not built, because they depend on Phase 2: the follow button with follower counts, and the free/premium mark. The page shows neither rather than a button that does nothing.

## Images and the media library

### The image field

Every image is set through the same field (`ImageUploadField` in `src/modules/mediaLibrary`): logo and cover of a station and of an academy, the picture of a station category, of a content item and of a course, a user's picture, the two branding logos in the settings, the picture of a hero banner, and a person's own picture on the account page.

- **Upload from the device**: the "choose from device" button, or drop a file on the field. JPG, JPEG, PNG and WebP are accepted, up to the size the backend allows (10 MB unless configured otherwise; the field asks the backend and shows the limit).
- **Preview and crop before upload**: for every kind except a general image, a dialog shows the picture with the shape that place needs (square for logos and profile pictures, 16:9 for covers and thumbnails, 21:9 for banners). Drag to choose the part, zoom to adjust, or upload the whole picture. Only the chosen part is sent.
- **Progress, success and failure**: a progress bar while sending, a confirmation when stored, and a message that says what is wrong with a file that is not an image, is too large, or cannot be read. The file is checked in the browser first and by the backend in any case.
- **Recommended dimensions** are shown under the field for its kind.
- **Replace and remove**: "change image" uploads another one; "remove image" clears the field. Neither deletes anything from the library.
- **From the library**: pick an image that was uploaded before.
- **External address**: an image kept elsewhere can still be given by its address. This is an alternative, not the only way.

A user without the `media.manage` permission gets no upload button in the dashboard, and without `media.view` no library; with neither, the field is the address field it was before.

**A person's own picture** is the exception: on the account page the field uploads for every signed-in user, whatever their permissions, through the backend's `profile/avatar` endpoint. The picture is stored at once (the rest of the form still waits for "Save"), is shown in the account button of the header, does not appear in the media library, and its files are deleted when it is replaced or removed. The library is not offered there; an address can still be typed.

### What happens to an uploaded image

The backend re-encodes every upload to WebP, applies the camera's rotation, drops the metadata, limits the long side to 2560 px and stores copies 160, 320, 640, 960, 1280 and 1920 px wide beside the original, for each width below the original's. The original is named `o-<width>x<height>.webp` and the copies `w<width>.webp`. `SmartImage` reads that name and gives the browser a `srcset` with the copies and the picture's width and height, so the browser downloads the copy that fits the place and the screen, and reserves the space before the picture arrives. An image given by an external address is shown as it is.

### The media library

**Media library** in the dashboard (`/admin/media`, permission `media.view`; changes need `media.manage`):

- browse the images page by page, with thumbnails that load as they come into view;
- search by file name or description, filter by kind of image and by "in use" or "not in use";
- upload several images at once, by choosing them or dropping them on the page, with a count of how many are done;
- open an image to see it, its dimensions, file size, the stored sizes, who uploaded it and when, and **where it is used**, with a link to each place;
- edit its description (read to people who cannot see the image, and searched) and its kind, copy its address;
- **replace** it: the new picture takes its place everywhere the old one was shown;
- **delete** it when nothing uses it. An image in use cannot be deleted; the dialog says where it is used.

## The home page

**Home page** in the dashboard (`/admin/home`, permission `settings.view`; changes need `settings.manage`) controls three things.

**Hero banners.** A banner has a title and a description (Arabic, with translations into any enabled language), a picture, an optional channel, a "Watch now" link and a "Learn more" link, a schedule (show from, show until) and an on/off switch. Banners are ordered with the arrows. On the public home page the banners that are on and within their schedule replace the default heading as a carousel: previous, next and pause buttons, a change every eight seconds that stops while the pointer or the keyboard focus is on it and for visitors who asked their device for reduced motion. A banner with a channel shows the channel's name, and a live mark only while that channel is live and has a stream. A link is a path of this site (`/learn`) or a full `http(s)` address; anything else is refused by the form and by the backend. With no banner to show, the home page has the heading it had before. A banner's picture is the largest element of the first screen and can only be requested once the API has answered: on a slow phone connection it appears about a second after the text, and Lighthouse's mobile score for the home page is lower with picture banners than without ([docs/PERFORMANCE.md](docs/PERFORMANCE.md)).

**Sections.** The six sections of the home page (live now, stations, the content showcase, academies and courses, the knowledge portals, questions and community) can be reordered with the arrows, switched off, and given a schedule. The public page draws them in that order. A section that has nothing to show is not drawn, whatever its setting. How many items a row shows is still set under **Settings** (`homepage.*`), as before.

**Content rows.** Under the content showcase the page can show up to twelve more rows. A row has a title (Arabic, with translations), a way of filling it, a number of items from 1 to 50, an order, an on/off switch and an optional schedule. "Chosen by hand" takes the items an administrator picks from the published content, in the order set with the arrows; "latest" and "most viewed" fill the row automatically, for all content or for one type and one channel. The dashboard shows for each row how many items visitors get at this moment, and says so when a row is empty and therefore hidden. On the public page a row is one line of cards: swiped on a phone, moved with the two arrow buttons or the keyboard on wider screens; the arrows appear only when the row holds more than fits. The rows belong to the content showcase: switching that section off hides them with it.

**The first screen.** `public/boot.js`, the small script that sets language and theme before anything is drawn, also asks the API for the home data when the page being opened is the home page, and tells the browser about the first banner's picture. The application then uses that answer instead of asking again. The address of the API comes from `VITE_API_BASE_URL` at build time, written into a `<meta name="fadaa-iqraa:api">` tag of `index.html`. If the early request fails, the application asks in the usual way.

Not built: a "premium" mark on banners (Phase 2).

## Design system

- Colours (`src/styles/theme.css`): primary green `#094B39`, deep green `#082D26`, gold `#C5A25B`, light green `#E4EFE3`, white, plus the ivory `#F4EFE3` used in the vision document. Derived shades are computed with `color-mix`, so the branding colours stored in the backend settings can re-tint the interface at runtime.
- Typography: Noto Sans Arabic (Arabic, Urdu, Persian, Pashto), Noto Sans (Latin, Cyrillic, Greek, Devanagari) and Noto Sans Bengali, self-hosted through `@fontsource-variable` (no request to a font CDN). Arabic keeps the typography it had. Each script has its own font stack, selected by `data-script` on `<html>` and by `lang` on any element in another language. Chinese, Japanese and Korean use the fonts of the visitor's device, because bundled fonts for them would add several megabytes per language. The base size is 17px for Arabic-script languages and 16px otherwise.
- **Themes** (`src/styles/theme.css`, `src/shared/theme/theme.ts`): the theme is the `data-theme` attribute of `<html>`. `public/boot.js` sets it before the first paint from the visitor's stored choice (`fadaa-iqraa.theme` in local storage) or, without one, from the device; the `ThemeSelector` component changes it. Components are written once against tokens: `canvas` is the page, `surface` what sits on it (cards, panels, fields, menus), `white` stays white for text on the brand green. The dark theme gives the tokens other values, derived from the brand's dark green, so the branding colours of the settings carry over. Sections that are dark green in the light theme (header, hero, footer) look the same in both. `dark:` exists for the few places a token is not enough.
- Contrast: text in both themes was checked page by page against WCAG AA (4.5:1, 3:1 for large text). Text that lies on a picture brings its own dark ground.
- The emblem is the one from the vision document. The geometric patterns and the hero illustration are original SVG drawings.
- Responsive behaviour: the public header becomes a drawer below 1280px, the built-in home page rows become swipeable rails on phones (the content rows added by administrators are one line at every width), and dashboard tables turn into cards whenever the table would not fit its container, whatever the language.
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
| Themes: following the device, an explicit choice, the menu and its checked state, the choices in the mobile menu | `src/shared/theme/theme.test.tsx` |
| Home page requests: one-row station count, no download of the whole list, the numbers of the hero drawn together, header shortcuts, portals, the stored settings shown first and then replaced | `src/modules/home/home-page.test.tsx` |
| Sections drawn after the first screen: on scroll, while idle, at once on a second visit | `src/shared/components/deferred-section.test.tsx` |
| Dashboard shell: breadcrumbs, collapsing the sidebar, remembering it | `src/layouts/admin-shell.test.tsx` |
| Dialogs opened over another dialog: Escape and a click beside it close the one on top only | `src/shared/ui/dialog.test.tsx` |
| Image field: upload from the device, cropping to the field's shape, a dropped file, refusing a wrong format or size, a picture the server cannot read, reuse from the library, an external address, removal, and what each permission is offered | `src/modules/mediaLibrary/image-upload-field.test.tsx` |
| Media library: access, sizes and usage, search and filters in the address, empty states, paging, several uploads in a row, dropped files, where an image is used, editing, replacing everywhere, a refused replacement, deleting, the read-only view, another interface language | `src/modules/mediaLibrary/admin-media.test.tsx` |
| Crop geometry; image file checks and file sizes | `src/modules/mediaLibrary/utils/crop.test.ts`, `src/modules/mediaLibrary/utils/imageFiles.test.ts` |
| Images in the size the screen needs: stored sizes offered, reserved shape, external images left alone, the leading image, the fallback | `src/shared/components/SmartImage.test.tsx` |
| Channels and subchannels: creating a subchannel in its parent's category, the parent rules, social links, reordering the main channels and the subchannels of one channel, no reordering in a searched list, the blocked delete, the public list of main channels, the subchannel count, the pages of a main channel and of a subchannel, no empty sections | `src/modules/stations/station-hierarchy.test.tsx` |
| Home page as visitors see it: banners instead of the default heading, only what a banner has, stepping and pausing, automatic change and when it stops, reduced motion, sections in the API's order, the usual order for an API without the list | `src/modules/home/home-layout.test.tsx` |
| Home page in the dashboard: access, the state of each banner, adding with picture, channel, links, schedule and translation, editing with server errors next to the field, reordering and deleting banners, reordering, switching and scheduling sections, the read-only view | `src/modules/home/admin-home.test.tsx` |
| Lessons section: the list of courses, the lessons of a course, publishing, the read-only view, access, an unknown course | `src/modules/courses/admin-lessons.test.tsx` |
| Digital library section: limited to books and articles, a type the library does not hold, the full content list unchanged, a new item with its type, access | `src/modules/content/admin-library.test.tsx` |
| Content editor: an identifier the API built from an Arabic title, a typed identifier, its direction and length, no request for an item just deleted | `src/modules/content/admin-content-editor.test.tsx` |
| Suggested station categories: the plan for the forty stations, only what is missing, the preview, applying through the API, stopping at a failure, access | `src/modules/categories/station-structure.test.tsx` |
| Session renewal: which failures end a session, keeping the token when the server or the network failed, notices between tabs on renewal and on sign-out, a tab that holds another token | `src/modules/authentication/session-renewal.test.ts` |
| A person's own picture: upload by a member without permissions, the other fields kept, removal, the picture in the header and the initials when it cannot be loaded, refusals, an address typed instead | `src/modules/authentication/profile-picture.test.tsx` |
| The early home request of `boot.js`: only on the home page, the stored language, the API address from the page, the picture of the first banner announced in the stored sizes, failures left to the application | `src/modules/home/boot-script.test.ts` |
| Content rows: what visitors get, the scroll buttons, the dashboard list with its states, composing a row by hand with search, order and removal, an automatic row with type and channel, reordering, switching off, deleting, server errors, the read-only view | `src/modules/home/home-rows.test.tsx` |
| Picture of a channel category: the field in the form, saving and clearing it, the thumbnail in the list, the picture on the channels page, no field for content sections and question topics | `src/modules/categories/category-picture.test.tsx` |
| The studio's sender, without a browser: starting, parts in order, a part that cannot be sent, waiting and sending again, parts that waited sent together, a request repeated unchanged, the limits on what waits (by recorded time and by size), continuing the recording in a new session after the API was restarted, restarting as a new part, the API's answers (taken over, ended, switched to an external stream, restart required), a recorder that cannot record, switching devices and quality on air, ending only after what waited got through, one notice per change of state | `src/modules/live/studio/broadcaster.test.ts` |
| The studio on its device: the screen kept awake and asked for again after the background, a picture that changes its size by itself (seen in the preview at once, or asked of the camera where there is no preview), a phone turned back during a restart, the seconds that wait, the Opus notice | `src/modules/live/studio/useStudio.test.tsx`, `src/modules/live/pages/LiveStudioPage.notices.test.tsx` |
| The player and a stream that fails: retries on a browser that plays HLS itself, the change to the other way of playing, a recording that fails, nothing left loading after giving up | `src/shared/components/media/VideoPlayer.test.tsx` |
| How often a watch page asks for the state of a broadcast | `src/modules/live/hooks/useLive.test.ts` |
| Podcasts and episodes on the search page | `src/modules/search/search.test.tsx` |
| How an address is played: HLS, files, YouTube and Vimeo links in their forms, addresses that are refused; audio and video file checks, sizes and durations | `src/shared/components/media/mediaSource.test.ts`, `src/modules/mediaLibrary/utils/mediaFiles.test.ts` |
| Podcasts: the public page with its sections and no empty ones, search and filters in the address, the pages of a podcast and of an episode, counting a play, the dashboard list, the form with translations, episodes with an uploaded file, scheduling, featuring, ordering, permissions | `src/modules/podcasts/podcasts.test.tsx` |
| Live broadcasts: the watch page before, during and after a broadcast, an external stream in its frame or in the player, an address that is not given away early, the recording and its episode; the dashboard list, the studio's access rules, a browser that cannot broadcast, an address without https, an external source without a studio, a recording into an episode | `src/modules/live/live.test.tsx` |

## Verification status

What was actually run while preparing this delivery, and what was not.

<!-- verification:start -->
The full account for both projects is in [docs/VERIFICATION_REPORT.md](docs/VERIFICATION_REPORT.md). This is the part that concerns the frontend.

### Run and passing

Everything below was run on 30 December 2026 on this version, unless a row names 29 December.

| Check | Result |
| --- | --- |
| `npm run build` (TypeScript type-check, then production build) | Passes with no TypeScript errors and no build warnings. |
| `npm test` | 512 tests in 45 files pass. |
| `npm run i18n:check` | Passes: 30 languages, 1,240 strings each (552 of the public site, 688 of the dashboard), none missing. |
| The archive itself | Extracted into an empty folder; `npm ci`, the translation check, the type check, the build and the tests were run there and pass. |
| **Against the backend on SQL Server.** The production build in headless Chrome, every request answered by `FadaaIqraa.API` of this delivery (Release build, Production settings) on SQL Server 2022 | 328 scripted steps, all passing. The 293 of the earlier deliveries, unchanged: the public site and the core of the dashboard (63), the dashboard and the account in depth (111), image upload and the media library (29), channels and subchannels (12), the home page (12), session renewal over real time (7), the early home request (15), sessions with reloads and tabs (27), profile picture, category pictures and content rows (17). And the 35 of the podcast and live workflow with two separate Chrome processes: a podcast with a cover uploaded and cropped; an audio and a video episode uploaded from the device and played by a visitor; a scheduled episode that stays hidden; a broadcast sent from the studio page with Chrome's synthetic camera and played by the other browser at computer and phone size, about six seconds behind the camera; viewers counted; the studio's connection cut and resumed; the quality changed on air; the API restarted on air, with the stream running again 8 seconds later; the recording checked with `ffprobe`, turned into an episode and played; an external HLS stream previewed, shown and switched with the camera on air; the permissions of a member and of a content manager; the rows in SQL Server. Podcasts in the site search: 6 more steps, on a computer and at phone size. A broadcast with sound only: 5 steps. |
| **Recordings after interruptions** | Eleven scenarios with two separate Chrome processes and a camera fed from a file whose picture numbers its seconds: 31 and 107 seconds without a connection, a connection too slow for the picture, the API restarted, SQL Server restarted, the studio page reloaded, cameras and microphones changed, the camera changing its picture size once and three times in a row, a silence longer than the API waits. The recordings were read back second by second: none is missing after the interruptions of the connection, of the API and of the database. |
| **A broadcast of one hour** | From the studio page in Chrome, with a second Chrome and 100 simulated viewers watching: on air for 3,621 seconds without an interruption, the session renewed three times on the way, the page's memory steady at 9 to 10 MB, the viewer 10.5 to 10.7 seconds behind from the first minute to the last, and a recording of 3,618 seconds in which no second of the camera is missing. Sound and picture moved 0.3 seconds apart during that hour, which was traced to the overloaded test machine; the report, section 3, has the controls. |
| **YouTube and Vimeo, up to the frame** | 12 steps: the address each kind of link is turned into, the referrer the provider receives (also from a site that forbids referrers), the frame on three phone sizes, the preview in the dashboard. Playback itself could not be run: see below. |
| **The path Safari takes, in Chrome** | A viewer that says it is Safari on an iPhone gets the stream the way Safari does and Chrome plays it itself: 5 steps, run four times on the final backend: 5, 5, 4 and 4 passing. The step that failed twice concerns Chrome's own player after a change of quality, not the platform's player; the report, section 7, has the details. |
| **Phone sizes** | All 77 pages at 320 × 568, 360 × 740 (dark), 412 × 915 and sideways at 844 × 390, two languages each: 616 page loads without a failed request, console error, missing text or sideways scrolling. The player and the studio's preview on a phone held sideways, before and after: 791 × 444 → 646 × 363 on a screen of 844 × 390. |
| Every page in every language, against the same backend | 77 pages (41 public, 4 of a member, 32 of the dashboard) opened as a visitor, a member and the administrator: at 1440 px in ten languages (770 page loads), at 768 px in three and at 390 px in the dark theme in three (231 each), besides the phone sizes above. No wrong language or direction, no translation key on the screen, no horizontal overflow, no console error or warning, no failed request. All 30 languages were opened at 1440 px on 29 December; the two texts added since are covered for all of them by the translation check. |
| Loading performance | Not measured again; this round changed nothing on the home page. The figures of 29 December are in [docs/PERFORMANCE.md](docs/PERFORMANCE.md). |
| Text contrast and automated accessibility rules | The 77 pages (41 public, 4 of a member, 32 of the dashboard) in both themes: no text below WCAG AA where the colour behind it can be measured, and no violation of the axe-core WCAG 2 A and AA rules. The forms and the studio of the podcast and live sections in 17 states, and the 11 dialog and header states of the earlier deliveries, in both themes: no violation. |

No stand-in or mock server took part in any of this. Unit tests answer HTTP inside the test with `axios-mock-adapter`, as they did before; that is the only place a simulated answer exists. In the YouTube and Vimeo check the provider's answer is a page of the test, because the providers cannot be reached; that check says so.

### Not verified

- **The camera was never a physical one.** Chrome can stand in a generated picture and tone, or a file, for the camera and microphone; the studio page, the recorder, the upload, the API, the playlist and the players are the real ones, and a separate browser process played the stream. No physical camera or microphone was involved, on any device.
- **No phone.** "Phone" in the checks means Chrome on Linux with the screen size and the touch input of a phone. A phone as the camera, a phone that is really turned, a phone as a viewer, Safari on an iPhone and Chrome on Android were not tried.
- **Only Chrome on Linux.** Firefox, Safari and Edge were not used, as broadcaster or as viewer. Chrome on Linux records Opus sound, not AAC; whether an iPhone plays that stream is not known from here. A stream sent from Chrome on Windows or macOS, or from Safari, carries AAC.
- **YouTube and Vimeo playback.** The workspace cannot reach them. The frames are created with the right addresses and the right referrer; nothing ever loaded inside one.
- Broadcaster, API and viewers ran on one machine: no real network. Interruptions were made by switching the browser's network off and by slowing its upload. One real browser at a time watched; the larger audiences were simulated by a program. No broadcast was longer than one hour.
- The design relies on `color-mix()`, and the dark theme additionally on relative colours and on `ascent-override` where the browser has them, with plain values as the fallback. The rule that fits a player to a phone held sideways uses the `svh` unit; a browser without it shows the player as before. Chinese, Japanese and Korean were drawn with the fonts of the test machine.
- The dark theme was checked with the default branding colours.
- The interface texts are machine drafts in 28 languages, including the 190 added in Phase 1, the 210 of the podcast and live sections and the two of this round; none was reviewed by a native speaker, and English was not reviewed by an editor.
- Uploads were tested with files chosen and dropped in desktop Chrome, the largest of them a video of 1.8 MB. Large files (hundreds of megabytes) and a slow connection were not tried.
- In the browser runs, files were served by the backend from its local folder. The S3 provider was exercised on 29 December by the backend's API check against an emulator, not through the browser, and no CDN was involved.
- Performance figures are laboratory figures from one small machine: they compare builds, they do not predict a real visit.
- No screen-reader pass.

### First run on your machine

`docs/SETUP.md` has the full sequence: a walk through the features (section 5), the procedure for the studio with a real camera, on a bad connection and with YouTube and Vimeo (section 6). In short:

1. Start the backend as its README describes and confirm `https://localhost:7080/swagger` opens.
2. `npm install`, then `npm run dev`, and open `http://localhost:5173`.
3. The home page should list the seeded stations and academies in Arabic. If it shows "could not reach the server", see [Troubleshooting](#troubleshooting).
4. Sign in with the backend administrator account. In **Podcasts**, add a podcast and an episode with an audio file from your device, publish both, and play the episode on the public podcast page. Type a word of its title into the search of the header: the podcast and the episode are among the results.
5. In **Live broadcasts**, add a broadcast, open its studio, allow the camera and go live. Watch it in a private window on `/live`.
6. Register a normal account and confirm that `/admin` is closed to it.
<!-- verification:end -->

## Backend gaps and required changes

Features in the brief or the vision document that the current backend does not support. The frontend does not simulate any of them.

| Gap | Effect in the frontend | Backend change needed |
| --- | --- | --- |
| No HttpOnly cookie authentication | The refresh token is kept in `sessionStorage` (see above). | Issue the refresh token as a `Secure`, `HttpOnly`, `SameSite` cookie on login, register and refresh, read it from the cookie on refresh and logout, and allow credentials in CORS for the site's origin. |
| No password recovery and no email verification | The sign-in page has no "forgot password" link. An administrator can reset a user's password from the dashboard. | Endpoints to request and complete a password reset and to confirm an email address, with an email sender. |
| Media of stations and content items are addresses | Images are uploaded everywhere, and audio and video files for podcast episodes. The stream address of a station, the video or audio of a content item, books and lesson materials are still entered as links. | Using the media file upload of the podcast module in the content and course modules, and a document type, if the platform is to host those files itself. |
| One quality per live broadcast, a delay of some seconds, one API instance | The studio offers three sizes to choose from; viewers get what was sent. | A media server or a streaming service behind the API for transcoding, adaptive quality and a shorter delay; a shared store for the running stream to run several API instances. |
| The site-wide search does not cover podcasts | The podcast page has its own search. | Podcasts and episodes in the `search` endpoint. |
| The favicon cannot be uploaded | Uploaded images are stored as WebP, which is not a safe favicon format for every browser, so the favicon setting stays an address. | An upload path that keeps ICO or PNG as it is. |
| No followers, favourites or premium access | The channel page has no follow button and no premium mark; banners have no premium mark. | The subscription, favourites and following modules of Phase 2. |
| Stations have no language, media type or "featured" flag, and no "newest" order in the public list | Public station filters are category, launch status and search. The dashboard can sort by newest. | Add the fields to the station and the public query, or expose `createdAt` sorting publicly. |
| No notifications API | The bell in the dashboard shows real pending counts from the statistics endpoint (content in review, new and answered questions). | A notifications resource if per-user notifications are wanted. |
| Endowment support ("دعم الوقف") | Not shown. | A donations or endowment module. |
| Library is limited to the content types `Book` and `Article` | The digital library lists those two types. | Additional types or a dedicated library resource if needed. |
| No endpoint that lists lessons across courses, and none that suggests the next station number | The Lessons section lists the courses and opens the lessons of the chosen one. The station form suggests the highest number plus one from the list. | Optional. |
| Branding colours are settings, but patterns and illustrations are files | Colours change at runtime. Pattern tiles and the hero illustration keep their built-in colours. | None. Listed for completeness. |

## Production build and deployment

```bash
npm ci
VITE_API_BASE_URL=https://api.example.org VITE_SITE_URL=https://www.example.org npm run build
```

`dist/` is a static site. Host it on any static server or CDN with these rules:

1. **Single-page fallback**: every path that is not a file must return `index.html`, otherwise reloading `/stations` gives a 404.
2. **Caching**: files under `/assets/` have content hashes in their names and can be cached for a year (`Cache-Control: public, max-age=31536000, immutable`). `index.html` and `boot.js` must not be cached (`no-cache`); the configurations below already do that. `index.html` carries the API address that `boot.js` uses for its early request, so the two always belong to the same build.
3. **Compression**: serve HTML, CSS, JavaScript and JSON with Brotli or gzip (`gzip on; gzip_types text/css application/javascript application/json image/svg+xml;` in nginx, dynamic and static compression in IIS). The scripts of the home page are about 685 kB uncompressed, about 214 kB with gzip and about 185 kB with Brotli. The backend compresses its own JSON (`Performance:ResponseCompression`), so the proxy only needs to pass it on.
4. **CORS**: add the site's origin to the backend's `Cors:AllowedOrigins`, or serve both from one origin as below.
5. **Uploads**: whatever stands in front of the API must let the files through. The backend accepts images up to `Media:MaxUploadBytes` (10 MB unless changed) and audio and video files up to `Media:MaxFileUploadBytes` (500 MB unless changed); nginx refuses request bodies over 1 MB unless `client_max_body_size` says otherwise, and IIS has `maxAllowedContentLength` (30 MB by default). A refused upload shows in the dashboard as a failed upload.
6. **Images**: an uploaded image is loaded from the address the API returned for it: the API's `/media` path, or the storage or CDN that the backend's `Media:PublicBaseUrl` names. When the site and the API share one origin, forward `/media/` to the API as well, and set `Media:PublicBaseUrl` to the public address (for example `https://www.example.org/media`), because behind a proxy the API cannot know the address visitors use.
7. **Live broadcasts**: the dashboard must be on `https`, or browsers do not give the studio a camera. `/api/v1/live/` (the playlist and the segments of a broadcast on air) must not be held back by a proxy or CDN. The playlist changes every two seconds: the API marks it `no-store`, and a cache that keeps it for more than a second or two shows viewers a stream that stands still. The segments may be cached for the minute the API allows, and since 30 December the API answers the stream alike for every viewer, so one cached copy serves all of them; [docs/SETUP.md](docs/SETUP.md), section 8.1, has the rules and an nginx configuration that was run. The backend keeps a running stream in the memory of one process, so run one instance of the API or send these addresses to one instance.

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
    client_max_body_size 32m;
  }

  location /api/v1/admin/media/files {
    proxy_pass http://127.0.0.1:5080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 512m;
    proxy_request_buffering off;
    proxy_read_timeout 600s;
  }

  location /api/v1/live/ {
    proxy_pass http://127.0.0.1:5080;
    proxy_set_header Host $host;
    proxy_buffering off;
  }

  location /media/ {
    proxy_pass http://127.0.0.1:5080;
    proxy_set_header Host $host;
  }

  location / {
    add_header Cache-Control "no-cache";
    try_files $uri /index.html;
  }
}
```

`client_max_body_size 32m` on `/api/` covers images and what the studio sends (a few hundred kilobytes a second; up to 6 MB in one request after an interruption; the API accepts 24 MB). The two extra locations are for audio and video uploads and for the live stream, which this example passes through unchanged. For larger audiences, add the two caching locations of [docs/SETUP.md](docs/SETUP.md), section 8.1, beside it: they were run with nginx 1.25, and with them the API needed 15 % of a processor core for 6,000 simulated viewers.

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
            <add input="{REQUEST_URI}" pattern="^/(api|media)/" negate="true" />
          </conditions>
          <action type="Rewrite" url="/index.html" />
        </rule>
      </rules>
    </rewrite>
  </system.webServer>
</configuration>
```

Recommended response headers for the site: a Content-Security-Policy that limits `connect-src` to the API origin and the stream hosts (the player fetches playlists and segments itself), `img-src` to the site, the address uploaded images are served from, `data:` (small graphics inside the style sheet), `blob:` (the crop dialog shows the chosen file from memory) and the hosts of images given by address, `media-src` to the API origin, the address uploaded files are served from, the stream and media hosts and `blob:` (the HLS player feeds the video element from memory, and the dashboard reads the duration of a chosen file that way), `worker-src` to `'self'` and `blob:` (the HLS player works in a worker where it may), `frame-src` to `https://www.youtube-nocookie.com`, `https://player.vimeo.com` and `https://vimeo.com`, and `script-src 'self'` (`boot.js` is a file of the site for exactly this reason: no inline script is needed); plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and, if a `Permissions-Policy` is set, `camera=(self), microphone=(self)` so that the studio keeps its devices. The exact hosts depend on where your streams and files are served from. The server configurations and the headers above are examples; they were not run as part of this delivery's checks, which served the site from a plain static host.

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
| An upload fails at once with a message about the connection | The proxy in front of the API refused the size of the request before the API saw it. Raise its limit (nginx `client_max_body_size`). |
| An image field shows only an address box | The signed-in user has neither `media.manage` nor `media.view`. Grant them in **Roles and permissions**. On a backend upgraded from an older version, the two permissions are added to the system roles at the next start of the API. |
| Uploaded images do not appear, or appear only in the dashboard | The address stored for them is not reachable from the visitor's browser: `/media` is not forwarded to the API, or the API built the address from an internal host. Set the backend's `Media:PublicBaseUrl`, then run the address update described in the backend README. |
| The home page shows the old heading although a banner exists | The banner is switched off, outside its schedule, or the API's 30-second cache of public pages has not expired yet. |
| A content row does not appear on the home page | The row is switched off or outside its schedule, it has nothing to show (the dashboard says so), or the content showcase section is switched off. |
| The studio says "This browser cannot broadcast" | The browser cannot record MP4 (Firefox, an old Chrome), or the dashboard was opened on an `http` address other than `localhost`. See [Podcasts and live broadcasts](#podcasts-and-live-broadcasts). |
| Viewers see "The broadcast will start in a moment" and nothing more | Nothing arrives from the studio: its page was closed or is in the background on a phone, its connection is gone, or a proxy refuses the parts it sends. The dashboard list shows "No signal" for the broadcast. |
| The live picture stands still or jumps back behind a proxy or CDN | The playlist under `/api/v1/live/` is kept for more than a second or two, or the stream is buffered. See rule 7 of [Production build and deployment](#production-build-and-deployment). |
| Behind a cache or CDN some viewers get the live stream and others get nothing | The cache still holds copies made by a backend older than 30 December, which answered browsers that play the stream themselves without the header that script players need, or it adds or removes `Access-Control-Allow-Origin` itself. The stream must arrive with `Access-Control-Allow-Origin: *`. |
| The studio says that the connection is slow and that part of the broadcast is waiting | More is recorded than the connection carries away. What waits is sent as soon as it can be, up to two minutes of it; choose a lower quality. |
| An external stream plays in the dialog of another site but not here | The stream's server does not allow other sites to read it (no `Access-Control-Allow-Origin`), or the stream is on `http` while the site is on `https`. |
| A large audio or video upload fails at once | The proxy in front of the API refused the size before the API saw it (`client_max_body_size`, `maxAllowedContentLength`), or the file is larger than the backend's `Media:MaxFileUploadBytes`; the dashboard names the limit before sending. |
| A broadcast has no recording | "Record the broadcast" was switched off in its form before it went on air. |
| Users are signed out when they reload twice quickly | The backend's `Auth:RefreshTokenReuseGraceSeconds` is 0, or the backend is older than 29 December. |
| Uploading a profile picture answers "too many requests" | The backend allows 20 such uploads in ten minutes per client address. Behind a proxy without forwarded headers every visitor counts as the proxy. |
