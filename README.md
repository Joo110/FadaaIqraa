# FADAA IQRAA (فضاء إقرأ) – Frontend

The web frontend of the FADAA IQRAA platform: the public website and the administration dashboard, both on the same .NET backend API (`/api/v1`).

- **Public platform**: a home page with hero banners, sections in the order the administrators set and content rows they compose, stations (channels) grouped by category, main channels with their subchannels, Quran / Sunnah / children shortcuts, watch, listen, live broadcasts with their watch pages, podcasts and their episodes, digital library, events, academies, courses and lessons with enrollment and progress, questions and answers, search, account. Since Phase 2: favourites and followed channels, sign-in with Google and Apple, comments beside a live broadcast, a bar with the prayer times of the visitor's own place, and an assistant that answers from approved sources. Since the expansion: a home page of sections with a Beta announcement, a Discover page, series with seasons and episodes, a video player of the platform's own that remembers where a member stopped, countries, scholars and presenters, representatives, search with filters and suggestions, playlists and a personal library, recommendations, notifications, and themed pages (Quran, knowledge, Hajj and Umrah, family, Ramadan).
- **Administration dashboard**: statistics and activity log, stations with their categories, subchannels and order, content with its publishing workflow, the digital library, content sections, academies, courses with modules and lessons, a list of all lessons, enrollments, questions workflow, the media library with image, audio and video upload, the home page (banners and sections), podcasts with their episodes and categories, live broadcasts with a studio that sends the camera and microphone of the browser, users, roles and permissions, platform settings, content languages. Since Phase 2: moderation of live comments, and the assistant with its settings, approved references and usage. Since the expansion: the builder of the home page, upload of large videos with their conversion, series, countries, people, representatives and what they submit, editorial review, announcements, themed pages, and reports.

Stack: React 19, TypeScript (strict), Vite 8, Tailwind CSS 4, React Router 7, Axios, TanStack Query 5, React Hook Form + Zod, Lucide icons, i18next + react-i18next, hls.js (loaded only when an HLS stream is played), `@microsoft/signalr` (loaded only on a broadcast page with comments), `adhan` (prayer-time astronomy, loaded with the prayer bar after the first paint). Tests: Vitest + React Testing Library.

> **Read [Verification status](#verification-status) before relying on this build.** This version was built, tested and driven in a real browser against the backend of the same delivery (`FadaaIqraa.API`, Release build) on **SQL Server 2022**. The live studio sent a real stream to separate viewers, with Chrome's synthetic camera: no physical camera, no phone and no browser other than Chrome was involved. The 28 translations other than Arabic and English are machine drafts that no native speaker has read.

**This version (2 January 2027, the final delivery of the platform expansion, Phases C to F) completes the expansion:** upload of large videos from the dashboard with progress, pause and continuation, and a library that shows their conversion; series with seasons and episodes; a player of the platform's own with sizes, speed, subtitles, keyboard and touch, which remembers where a member stopped; countries, scholars and presenters, representatives with an application form and a workspace; a search page with filters, suggestions and correction; a personal library with playlists, preferences and recommendations that say why; a notification bell and page; an editorial review; themed pages for the Quran, knowledge, Hajj and Umrah, family and Ramadan; reports in the dashboard; tags for search engines. They are described in [Platform expansion, Phases C to F](#platform-expansion-phases-c-to-f); the full account is in [docs/FINAL_IMPLEMENTATION_REPORT.md](docs/FINAL_IMPLEMENTATION_REPORT.md). It needs the backend of the same delivery.

**The version before it (1 January 2027, "platform expansion, Phase B") was the new home page and what surrounds it:** a Beta announcement bar with a feedback form; a cinematic hero; a home page made of sections that arrive while the visitor scrolls, drawn as rails of cards in five styles; a menu of nine entries with three panels and a bottom bar on phones; a Discover page; a watch-later list; and a builder for the home page in the dashboard with drag and drop. It is described in [The home page](#the-home-page); what was tested, and what later phases still add, is in [docs/EXPANSION_PHASE_B_REPORT.md](docs/EXPANSION_PHASE_B_REPORT.md). It needs the backend of the same delivery.

**Before that (31 December 2026, "Phase 2") five features were added and nothing else:** favourites and channel following, sign-in with Google and Apple, real-time comments on live broadcasts, the prayer-time bar, and the assistant. They are described in [Phase 2](#phase-2); the full account, including what was tested with stand-ins and what needs your own credentials, is in [docs/PHASE2_IMPLEMENTATION_REPORT.md](docs/PHASE2_IMPLEMENTATION_REPORT.md). Subscriptions, payments and donations are not part of it.

The version before it completed Phase 1 of the platform enhancement ([docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)) and added the podcast section and the live studio. The delivery of 30 December 2026 makes that module steadier on bad connections, on phones and for larger audiences, and adds podcasts to the site search (the rows marked 30 December under [What is new](#what-is-new)). It needs the backend of the same delivery. What changed is in [What is new](#what-is-new); what was measured is in [docs/PERFORMANCE.md](docs/PERFORMANCE.md); everything that was run, with its result, is in [docs/VERIFICATION_REPORT.md](docs/VERIFICATION_REPORT.md); what is done and what is left is in [docs/FEATURES.md](docs/FEATURES.md); how to try the studio with a real camera is in [docs/SETUP.md](docs/SETUP.md), section 6.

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
    - [Phase 2](#phase-2): favourites, sign-in with Google and Apple, live comments, the prayer bar, the assistant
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
| Favourites and following (Phase 2) | A heart on every video, lecture, podcast, episode and channel, on cards and on detail pages; a follow button with the number of followers on a channel page; two pages in the account, "My favourites" and "Following", the second with the latest content of the followed channels. See [Phase 2](#phase-2). |
| Sign-in with Google and Apple (Phase 2) | "Continue with Google" and "Continue with Apple" on the login and registration pages, with the providers' own buttons; the account page lists the sign-in methods and links, unlinks and sets a password. Shown only when the backend has the provider configured. |
| Live comments (Phase 2) | A conversation beside the player of a broadcast (under it on a phone): comments arrive at once, with name, picture, time and replies, the number of people taking part, earlier comments on request; moderators delete, pin, restrict and close. |
| Prayer-time bar (Phase 2) | A slim bar under the main menu with the place, the Hijri and Gregorian date, the six times of the day and the time left until the next prayer, calculated in the browser for the visitor's own place; an announcement at prayer time and, for those who switch it on, the Adhan. |
| Assistant (Phase 2) | A button at the corner of every page opens a chat that streams its answer, names its sources and links to content of the platform; signed-in members keep their conversations. A dashboard page manages it. Shown only when the backend has a provider and the administration switched it on. |
| Found by running against the real backend | Two defects of the received version were fixed: an item created with an Arabic title could not be saved again (the editor refused the identifier the server had generated), and deleting a course or content item from its editor asked the server for the deleted record once more. |

Deliberately not in this version: the free/premium indicator of a channel. It belongs to the subscriptions, which the brief of Phase 2 excludes, and would be an empty shell without them. The follow button and the follower counts, which were on this list until now, are part of Phase 2.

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
| `VITE_SITE_URL` | no | Public address of the deployed site, used for canonical links, the alternate links per language and social sharing tags, and for the line of `robots.txt` that names the sitemap (when `VITE_API_BASE_URL` is empty). The build warns when neither is set. |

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
- The frontend calls 365 of the backend's 390 endpoints: 363 through its HTTP client and two with `fetch` (the assistant's stream, and the watch time the player reports). Every call was compared with the backend's OpenAPI document; none is missing there. The other 25 are the files of a live stream (the player fetches them), the sitemaps and the preview page (for crawlers), and 19 endpoints the API offers without a use in this frontend.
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
| `npm run quran:data` | Regenerates the list of the 114 surahs (`src/modules/hubs/data/surahs.json`) from the package `quran-meta`. Needed only when that package is updated. |
| `npm run prayer:data` | Regenerates the city list of the prayer bar. Needed only when its source is updated. |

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
| `fadaa-iqraa.prayer.location` | The place of the prayer-time bar: the city and country, the position rounded to two decimals, the time zone, and whether the visitor chose it, the device gave it or it was guessed from the time zone. It is used in the browser only and is never sent to a server. |
| `fadaa-iqraa.prayer.preferences` | The choices made in the settings of the bar: calculation method, rule for the afternoon prayer, Hijri adjustment, whether the Adhan sounds, mute, and whether the bar is paused. |
| `fadaa-iqraa.prayer.adhan-played` | The last prayer that was announced with sound (place, day and prayer), so that a reload or a second tab does not play it again. |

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
The interface has 2,843 strings: 1,426 in the public interface and 1,417 in the dashboard. All 30 languages have every string.

| Language | Native name | Code | Direction | Status | Public interface | Dashboard |
| --- | --- | --- | --- | --- | --- | --- |
| Arabic | العربية | `ar` | RTL | `source` | 1,426 / 1,426 | 1,417 / 1,417 |
| English | English | `en` | LTR | `unreviewed` | 1,426 / 1,426 | 1,417 / 1,417 |
| French | Français | `fr` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Spanish | Español | `es` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| German | Deutsch | `de` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Turkish | Türkçe | `tr` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Urdu | اردو | `ur` | RTL | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Persian | فارسی | `fa` | RTL | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Indonesian | Bahasa Indonesia | `id` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Malay | Bahasa Melayu | `ms` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Bengali | বাংলা | `bn` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Hindi | हिन्दी | `hi` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Chinese (Simplified) | 简体中文 | `zh-CN` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Chinese (Traditional) | 繁體中文 | `zh-TW` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Japanese | 日本語 | `ja` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Korean | 한국어 | `ko` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Russian | Русский | `ru` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Portuguese | Português | `pt` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Italian | Italiano | `it` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Dutch | Nederlands | `nl` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Swahili | Kiswahili | `sw` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Hausa | Hausa | `ha` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Somali | Soomaali | `so` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Pashto | پښتو | `ps` | RTL | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Kurdish (Kurmanji) | Kurdî | `ku` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Azerbaijani | Azərbaycanca | `az` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Uzbek | Oʻzbekcha | `uz` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Kazakh | Қазақша | `kk` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Albanian | Shqip | `sq` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
| Bosnian | Bosanski | `bs` | LTR | `machine-draft` | 1,426 / 1,426 | 1,417 / 1,417 |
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

`shared/components/media/mediaSource.ts` decides from an address how it is played: an HLS playlist, a media file, a YouTube link or a Vimeo link. `VideoPlayer` plays HLS through hls.js, loaded only then, except in Safari and on iPhone and iPad, which play HLS themselves. A live stream is followed two segments behind its newest part and tried again for half a minute when it falters, on both paths: where the browser plays HLS itself, a stream that fails is asked for again up to twelve times, 2.5 seconds apart, and if it never gets going hls.js takes over once; where hls.js cannot run, the browser's own player is the fallback. The player is never taller than the screen of a phone held sideways (`player-fits-screen` in `styles/utilities.css`). YouTube is shown through `youtube-nocookie.com` with `playsinline=1`, Vimeo through its own player frame, both with a referrer policy that tells the provider which site shows the video (YouTube refuses a frame that hides it). Which addresses are recognised is decided by one list of 62 cases, `externalStreams.fixture.json`, that the backend's tests read as well. The watch page of a broadcast asks the API for its state as often as the answer says (`pollSeconds`), a little earlier or later each time so that viewers do not ask in step. Nothing is requested before play is pressed, and starting one player pauses the others, as before. No player starts by itself. That also holds after an interruption: a player that is still playing goes on across a short break and across a change of quality, but when the watch page has shown its waiting notice (no picture for eight seconds), when the API was restarted, or when the source was switched, the picture is back on the page by itself and waits for a press on play. This is unchanged from the version before; `docs/PHASE2_IMPLEMENTATION_REPORT.md`, section 14, item 18, has the measurements.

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

## Phase 2

Five features, added on 31 December 2026. Each lives in a module of its own under `src/modules`, and existing pages changed only where a feature has to appear on them. Nothing of the earlier design was moved or restyled; the new parts use the existing colours, type and components.

### Favourites and following

- **The heart.** Every card of a video, lecture or other content item, of a podcast, an episode and a channel carries a heart beside its title, and every detail page a button with the words. Filled means saved. A visitor who is not signed in is taken to the sign-in page and comes back to where they were.
- **Following.** A channel page shows "Follow" and the number of followers. The number changes at once for the person who pressed.
- **Two pages in the account.** `/account/favorites` lists what was saved, newest first, with tabs by kind; `/account/following` lists the followed channels and, under them, their latest content. Both are linked from the account page, with their counts, and from the account menu of the header.
- **How the buttons know.** One request after sign-in, `GET /me/library/state`, returns the ids of everything the member saved or follows; every heart on every page is drawn from that one answer. Pressing changes the picture immediately and is taken back, with a message, if the server refuses.
- Files: `src/modules/favorites` (`LibraryButtons.tsx`, `LibraryPages.tsx`, `hooks/useLibrary.ts`).

### Sign-in with Google and Apple

- The login and registration pages show "Continue with Google" and "Continue with Apple" **only when the backend reports the provider as configured** (`GET /auth/external/options`). Without that, the pages look as before and neither provider is contacted.
- **The providers' own scripts and buttons are used**, as their terms require: Google Identity Services (`https://accounts.google.com/gsi/client`, the button drawn by `google.accounts.id.renderButton`) and Sign in with Apple JS (`https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/<locale>/appleid.auth.js`, with the button Apple draws). Both are loaded only on the pages that show them. Google's button follows the interface language; Apple publishes its script in a fixed list of locales, and a language outside that list gets the English button.
- **The flow.** For each button the page first asks the backend for a challenge (`POST /auth/external/challenge`) and gives it to the provider as the `nonce`. The provider opens its own window, the person signs in there, and the page receives an identity token, which it posts to `POST /auth/external/sign-in`. From there on the session is the same as after a password login. A challenge lives ten minutes and works once: the page fetches a new one ninety seconds before the old one runs out and after every attempt.
- **What the site receives.** The identity token, and from Apple, on the very first authorisation only, the name the person chose to share. No password, no access to the Google or Apple account. The page says so under the buttons.
- **Closing the window** is not an error: nothing is shown. A blocked pop-up, an expired attempt and a refused token each have their own message. `account_link_required` (an account with this email already exists) explains what to do: sign in with the password, then link the provider on the account page.
- **The account page** has a section "Sign-in methods": the password (set or not), Google and Apple (linked or not, with the day each was last used, and a note when Apple hides the email address). Linking and unlinking happen there. An account created with Google or Apple has no password; the section offers to set one, confirmed by a fresh sign-in with the linked provider, and the change-password form appears only for accounts that have a password.
- **Apple needs a real domain.** Apple accepts only `https` addresses on a domain registered for the Services ID, so the Apple button cannot be tried on `localhost` or an IP address. The page gives Apple its own origin as the return address (or the address the backend is configured with), and that address must be registered under "Return URLs" of the Services ID. Google can be tried locally: add `http://localhost` and `http://localhost:5173` to the authorised JavaScript origins of the client.
- Files: `src/modules/authentication` (`services/providerSdk.ts`, `components/SocialSignIn.tsx`, `ProviderButtons.tsx`, `LoginMethods.tsx`, `hooks/useExternalAuth.ts`).

### Comments on a live broadcast

- The watch page of a broadcast shows the conversation **beside the player** on a wide screen and **under it** on a phone or tablet. The presenter sees the same panel in the studio. A broadcast whose comments were switched off shows no panel to visitors.
- Everyone can read. Writing needs a session: a visitor sees a link to sign in where the input would be.
- **Before and after the broadcast.** Comments are written only while the broadcast is on air. Before it starts the panel says that comments open with the broadcast; after it ends the panel shows what was written and takes nothing new. The panel holds its connection to the server only while the broadcast is on air, opens it by itself when the broadcast starts and closes it when the broadcast ends, so the page of a recording, which may be watched for months, keeps no connection open.
- A comment shows the author's name and picture, the time, and what it answers if it is a reply. The header of the panel shows how many people are taking part. The latest thirty comments are loaded first; "Show earlier comments" loads the page before them. The panel keeps at most 400 comments on the page and tells the reader when new ones arrived while they were reading further up.
- **Delivery.** Comments are sent with a normal request and arrive through a WebSocket (`/hubs/live-chat` of the API, opened with `@microsoft/signalr`). The connection is opened directly as a WebSocket, without the usual first request, so it works behind a load balancer without sticky sessions. When it drops, the library reconnects by itself (immediately, then after 1, 2, 5, 10, 15 and 30 seconds, for as long as the page is open) and the panel loads what it missed. The channel carries only what happens after a page has joined it, so on every join, the first one included, the panel reads the newest comments and the state again, and once more two seconds later: what was written while the page was still connecting is not lost. **Where WebSockets are not let through**, the panel asks the API every six seconds instead; comments then arrive with that delay.
- **Refusals** come back with their reason: too long, a link, a word that is not allowed, the same comment twice, too many in a row, comments closed, a restriction with its end and its reason.
- **Moderators** (permission `live.moderate`) get a menu on every comment: delete, pin or unpin, restrict the author (pause in this broadcast for a chosen time, or bar from commenting everywhere, with a reason, optionally removing their comments of this broadcast). A dialog lists the restricted people with a button to lift each restriction, and the moderation log. A switch opens and closes the comments of the broadcast. Authors can delete their own comments.
- Comment text is always rendered as text. The broadcast form of the dashboard has a new checkbox, "Allow viewers to comment".
- Files: `src/modules/live/chat`.

### The prayer-time bar

A slim bar directly under the main menu and above the content of every public page. The menu itself is untouched. It shows the place, the Hijri and the Gregorian date, Fajr, Sunrise, Dhuhr, Asr, Maghrib and Isha, and the time left until the next prayer, counted down every second. On a narrow screen the same content travels through the bar.

**Nothing is hard-coded and nothing is asked of a server.** The times are calculated in the browser, for the place of the visitor, with the open-source library `adhan` (the same astronomy as the Adhan libraries for iOS and Android). The position of a visitor never leaves their browser.

- **The place.** On a first visit the bar does not ask for anything: it takes the time zone of the device, shows the main city of that zone and marks the place as approximate. From the settings of the bar the visitor either lets the browser give the position (the browser asks for permission then, and only then) or picks a city from a list of 7,209 cities with their countries, searched by typing. If the permission is refused or the position cannot be found, the city list is offered with a sentence that says why. The place can be changed at any time. A position from the device is rounded to two decimals (about a kilometre) before it is kept. On later visits a position is refreshed silently only if the permission is already granted and the place was not chosen by hand.
- **The method.** "Automatic" follows the country of the place: Umm al-Qura in Saudi Arabia, Yemen, Bahrain and Oman; Dubai in the Emirates; Kuwait; Qatar; the Egyptian General Authority in Egypt, Sudan, Libya, Syria, Lebanon, Iraq, Jordan and Palestine; Diyanet in Türkiye; Tehran in Iran; Karachi in Pakistan, India, Bangladesh and Afghanistan; Singapore in Singapore, Malaysia, Indonesia and Brunei; ISNA in the United States and Canada; the Moonsighting Committee in the United Kingdom; the Muslim World League everywhere else. The visitor can pick any of the twelve methods instead, and the afternoon prayer by the majority rule (Shafi'i, Maliki, Hanbali) or the Hanafi rule.
- **Ramadan with Umm al-Qura.** That method sets Isha ninety minutes after Maghrib, and two hours after it during Ramadan; the bar does the same, for the days its own Hijri date calls Ramadan.
- **The far north.** Where the sun does not reach the angle of the method in summer, Fajr and Isha fall back to the middle of the night; where it does not rise or set at all, the nearest day on which it does stands in. Wherever the angle is reached, the angle is used.
- **Time zones and daylight saving.** A time is an instant, shown in the time zone of the place, whatever the zone of the device. The date is the calendar date at the place. When clocks change, the times change with them, because the browser's own time-zone data is used.
- **A new day.** At midnight at the place the times of the new day are calculated; the page does not have to be reloaded.
- **The Hijri date** is the Umm al-Qura calendar as the browser provides it. It moves to the next day after Maghrib, as the Hijri day does, and the visitor can shift it by up to two days either way for a country that began the month by its own sighting.
- **Announcement.** For five minutes from the time of a prayer the bar says "It is now time for the Fajr prayer" (and so on) in place of the countdown, then returns to the countdown by itself. Sunrise is shown but not announced.
- **The Adhan** is off until the visitor switches it on in the settings. With it on, a sound plays at the time of a prayer if the page is open: the recording whose address the administration set (`prayer.adhanAudioUrl` in the dashboard settings) or, while none is set, a short alert tone; the settings say which. **No recording is shipped with the site**, because none could be included with a clear licence. A mute button in the bar silences the sound without changing the setting, a button in the settings plays it as a test, and a button stops it while it plays.
- **Once per prayer.** The sound starts only within ninety seconds of the time, and a prayer that was announced is remembered (in the browser, across tabs and reloads), so a reload or a second tab does not play it again.
- **Browsers that refuse sound.** A browser may refuse to start sound on a page the person has not touched. The bar then shows a button, "Play the Adhan", next to the announcement, and nothing fails.
- **Motion.** The content scrolls only when it does not fit. A button pauses it (the choice is kept), and it does not move at all for a visitor whose device asks for reduced motion; it can then be scrolled by hand. Right-to-left languages scroll the other way.
- **Colours** are the green and gold of the site, in both themes.
- **Switching it off.** `prayer.tickerEnabled` in the dashboard settings removes the bar for everyone.
- **What is kept in the browser**: see [What else the site keeps in the browser](#what-else-the-site-keeps-in-the-browser).
- **The city list** is built from the MIT-licensed package `city-timezones` by `npm run prayer:data` (a development dependency; the built list is `src/modules/prayer/data/cities.json`, loaded only when the city search is opened, and `zones.json`, loaded with the bar). City names are in Latin letters; 249 cities, the larger ones of the Arab countries and the largest elsewhere, also have their Arabic names, shown when the interface is Arabic. Country names come from the browser, in the interface language.
- **Accuracy.** The calculation was compared with a second implementation of the published formulas, written separately for the tests, for seven cities, seven dates and all twelve methods (the seven that are plain angles or intervals directly, the other five with what their authorities add): every compared time agrees within two minutes, three for Singapore, which rounds up. It was not compared with an official timetable. Mosques publish timetables with their own rounding and safety margins, so a difference of a few minutes from a local timetable is normal; the settings say so.
- Files: `src/modules/prayer`.

### The assistant

- A round button at the lower corner of every page, public pages and dashboard alike, opens a chat window; on a phone the window fills the screen. **The button is shown only when the backend says the assistant is available**: a provider is configured on the server and the administration switched the assistant on.
- The answer **appears as it is written** (the request is read as a stream). A "stop" button ends it early; what arrived stays, marked as interrupted.
- Under every answer the window shows **what kind of answer it is**: from the approved sources, no approved source found, a general answer that is not taken from the sources, declined, interrupted. For an answer from the sources it lists the references by number, with their links, and the numbers in the text point to them. Below that it offers content of the platform as cards that link to the pages of the site.
- A note in the window says that the assistant does not issue religious rulings and links to the question service of the scholars.
- Signed-in members keep their conversations: a list to open, rename and delete them, and a button to delete all. A visitor can ask as well, if the administration allows it: each question stands alone and nothing is kept. The window shows how many questions are left today.
- Four suggested questions start an empty conversation.
- **Safety of the display.** The text of an answer is shown through a small renderer that knows paragraphs, lists, bold and source numbers and nothing else: it never inserts HTML, so nothing a model or a source says can become markup or a link.
- **The key of the AI provider never reaches the browser.** The site talks only to its own backend.
- **The dashboard page** `/admin/assistant` (permissions `assistant.view`, `assistant.manage`): the state of the provider (its name and model, never its key) with a test button; the switch, the daily limits and the additional guidance; the approved references with upload (`.txt`, `.md`, `.html`, `.docx`) or pasted text, their indexing state, search, switch off, re-index, replace and delete; and the use per day as numbers. What people ask is not shown there or anywhere else.
- **Voice** is not implemented. Questions and answers pass through one hook (`useAssistant`) as text, which is where speech input and output would attach.
- Files: `src/modules/assistant`.

### Content security policy and permissions

If the site is served with a Content-Security-Policy, Phase 2 needs these additions (only the providers you configure):

| Directive | Addition | For |
| --- | --- | --- |
| `script-src` | `https://accounts.google.com/gsi/client` | Google's script |
| `frame-src` | `https://accounts.google.com/gsi/` | Google's button and window |
| `style-src` | `https://accounts.google.com/gsi/style` | Google's button |
| `connect-src` | `https://accounts.google.com/gsi/` | Google's script |
| `script-src` | `https://appleid.cdn-apple.com` | Apple's script |
| `connect-src` | the WebSocket address of the API (`wss://<api host>`) | live comments |
| `media-src` | the host of the Adhan recording | the Adhan, if a recording is set |

The page must be allowed to ask for the position: do not send `Permissions-Policy: geolocation=()` with the HTML of the site (the API sends that header with its own answers, which is harmless; it must not be copied to the site). Google's sign-in window also needs `Cross-Origin-Opener-Policy` to be absent or `same-origin-allow-popups` on the page.

## Platform expansion, Phases C to F

What the site and the dashboard gained with the final delivery. The server side is described in the backend README under the same heading; `docs/SETUP.md`, sections 5.6 to 5.9, walks through each part.

### Video upload and the player

- **Upload** (`src/modules/mediaLibrary/uploads`). `UploadManager` lives outside the pages, so an upload goes on while its owner moves through the dashboard; a tray shows every file with the share sent, the speed and the time left, and offers pause, continue, cancel and retry. A file is cut into the parts the API asks for; each part is sent with its SHA-256; a part that fails is sent again a few times with a growing pause. The same file chosen again after a reload continues with the parts the server does not have yet.
- **The library** shows a video as being converted and as ready without a reload, plays the stream, and has the poster, the stills and the subtitles of a video in its details.
- **The player** (`src/shared/components/media/PremiumPlayer.tsx`, `playerEngine.ts`) draws its own controls over the video element; `hls.js` is loaded only when a stream is played. Sizes of the stream (automatic or chosen), speed, subtitles, an audio menu when there are several tracks, a wide view, full screen, picture in picture where the browser has it. Keys: space or K, the arrows, J and L, M, F, T, C, Shift+N and Shift+P for the next and the previous episode, `<` and `>` for the speed. On a phone a tap shows the controls and two taps skip ten seconds. It saves the position of a member while playing, reports the seconds really played for the reports, and announces the next episode with a countdown.
- **Series** (`src/modules/series`): a list, a page per series with seasons and episodes, and the dashboard pages to compose them.

### Countries, scholars, representatives

`src/modules/countries`, `people`, `representatives`. The names of countries follow the language of the interface (`Intl.DisplayNames`, with the names the API has); the flags are files of the site (`public/flags`, from the package `flag-icons`), loaded as they come into view. A preferred country is kept in the browser (`localStorage`), never taken from the position of the device. A representative has a workspace under the account menu and does not get the dashboard: the check that decides who is staff leaves out the permission that only lets someone submit.

The menu row measures what fits (`src/layouts/components/menuFit.ts`) and moves the rest behind "More". The widths are read from a resize observer, after the browser has laid the page out by itself: measuring while React puts the page into the document kept the processor of a slow phone busy for about a fifth of a second on every page (see `docs/PERFORMANCE.md`).

### Search, the library, notifications

- `src/modules/search`: the results page keeps its filters in the address; suggestions are asked for a quarter of a second after the last key; recent searches stay in the browser and can be removed one by one.
- `src/modules/member`: the library overview, playlists, preferences, recommendations with their reasons.
- `src/modules/notifications`: the bell is fetched only for a signed-in member and asks for the count once a minute while the tab is in front; reminders on broadcasts.
- `src/modules/hubs`: the themed pages and the surah browser. A page joins the menu when the public settings say it is active.
- Editorial review is part of `src/modules/content`: the workflow panel with the history, the review page, the fields for source, warning, references and surah.

### Reports and search engines

The reports page (`src/modules/dashboard`) draws its charts itself, each with a table of the same figures. `src/shared/seo` sets, for every page, the title and description, the canonical address, one alternate link per language, Open Graph and Twitter tags and structured data, and marks personal pages, the dashboard and search results `noindex`. A link with `?lang=<code>` opens the site in that language and the parameter leaves the address bar. The build writes `robots.txt` with the address of the sitemap the API serves.

### Texts that travel with their page

The texts of the interface are grouped; Arabic ones for the public site are part of the application, the others are fetched when needed. A page names the groups it shows in the route table (`src/app/router/publicRoutes.tsx`, the third argument of `page(...)`), and they are asked for together with the page instead of after it. When you add a page that uses another group, name it there; forgetting it costs one round of requests, nothing else.

### What this part of the site keeps in the browser

The preferred country, the recent searches, and what a viewer set on the player (volume, mute, the subtitle language, autoplay of the next episode): all in `localStorage`, none of them sent anywhere except the country, which travels with the requests that use it.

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

The home page is one ordered list of **blocks** (the six built-in ones: live now, channels, the content showcase, academies and courses, the knowledge portals, questions and community) and **sections** (rails of items chosen by a rule or by hand). **Home page** in the dashboard (`/admin/home`, permission `settings.view`; changes need `settings.manage`) controls it.

**Hero banners.** A banner has a title and a description (Arabic, with translations), a picture, an optional upright picture for phones, a layout ("Cinematic": the picture fills the top of the page; "Classic": text beside a framed picture, which banners made before this version keep), a schedule, an on/off switch and the interface languages it is shown in. It either carries its own two links and an optional channel, as before, or it features a published item or a broadcast: then the category, language and duration of the item, a live badge, and the buttons to watch it, to add it to the favourites and to watch it later come from the item, and the banner is not shown while the item is not public. A banner may have a link to a short silent clip: it is fetched only on a screen at least 1024 px wide, after the banner has been shown for a moment, never with the page, and not for a visitor who asked for less motion or to save data. On the public page the banners are a carousel with previous, next and pause buttons that stops changing for a visitor who asked for less motion.

**The order of the page.** One list holds blocks and sections in the order visitors see. A line moves by dragging its handle (`usePointerSort`: pointer events, no library; the window scrolls near its edges; Escape cancels), with the arrow keys while the handle has the focus, or with its two arrow buttons. Each line can be switched off and scheduled, and shows whether it is shown now, scheduled, expired, off, or has nothing to show.

**Sections.** "Add section" opens a gallery of 33 templates (featured, trending, recently added, most watched, documentaries, lessons, podcasts, broadcasts, children, seasons, the personal ones and others), each with its rule, its card style and its title in 30 languages; "Start from an empty section" opens the form with every field: title and translations, one of 13 rules, one of 5 card styles (standard, wide cinematic stills, upright posters, large featured cards, a numbered list), filters (kind, channel, category, language, age, rights, duration), the number of items, the schedule and the interface languages. "Add the recommended sections" adds the fifteen recommended ones that are missing. "Page settings" holds the largest number of sections the page draws.

**What visitors get.** The answer of `GET /home` carries the first part of the page: the blocks and the first four sections that have something to show. The rest is asked for (`GET /home/sections`) as the visitor comes near the end of the page, six sections at a time, and a signed-in member's personal sections (favourites, new from followed channels, watch later) are asked for separately. Every list is a rail (`shared/ui/Rail.tsx`): one line that scrolls sideways, with arrows when it holds more than fits and none on a phone, a "view all" link into the Discover page narrowed the same way, and a skeleton while it loads. A section with nothing to show is not drawn.

**The announcement bar** (`modules/announcement`) stands above the header. On the home page it comes inside the answer of the page; other pages ask for it once and reuse the answer for five minutes (kept in `localStorage`). Closing it is remembered per announcement and revision, so a text that the administration asks to be shown again comes back. The feedback dialog is loaded when its button is pressed. Dashboard: **Announcement bar** (`/admin/announcement`, `settings.view`) and **Visitor feedback** (`/admin/feedback`, `feedback.view`).

**The menu.** Nine entries; "Discover", "Islamic Knowledge" and "My Library" open a panel with five places each. A panel opens when the pointer moves onto its entry, stays open on a press, and closes on Escape or when a place is chosen. Below 768 px a bar at the bottom of the screen holds Home, Discover, Live and My Library, and "More" opens the whole menu.

**The first screen.** `public/boot.js`, the small script that sets language and theme before anything is drawn, also asks the API for the home data when the page being opened is the home page, tells the browser about the first banner's picture (the upright one on a narrow screen), and keeps the announcement of that answer for the other pages. On any other public page of a first visit it asks for the announcement itself. The address of the API comes from `VITE_API_BASE_URL` at build time, written into a `<meta name="fadaa-iqraa:api">` tag of `index.html`. If an early request fails, the application asks in the usual way.

The application is drawn with those answers instead of before them. `src/main.tsx` calls `primeFirstPaint` (`src/app/firstPaint.ts`) before the first render: it waits for what `boot.js` says the first screen depends on, for 300 ms at most (`FIRST_PAINT_WAIT_MS`), and puts what has arrived into the query cache, so the first render already has the announcement and, on the home page, the banners and sections. Without this the page was drawn, and a moment later the bar pushed it down and the banners replaced the hero of a site without banners (measurements: `docs/PERFORMANCE.md`, first section). Nothing is waited for when the browser already knows what the first screen shows: it keeps the last announcement (`fadaa-iqraa.announcement.shown`) and what stood at the top of the home page (`fadaa-iqraa.home.hero`; `modules/home/services/heroMemory.ts`). A browser that saw a cinematic banner holds its height free (`CinematicHeroPlaceholder`) when the answer is late. The first render itself is a transition (`startTransition` around `root.render`), so it is done in short steps and the loading mark of `index.html` stays until the page is complete.

Not built in this phase: targeting by country, cards for series, scholars and countries, watch progress on cards (phases C and D of the expansion plan).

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
| Favourites and following: a visitor sent to sign in and back, the heart on a card filled from what the member saved, saving and removing with one press, the heart put back when the server refuses, the favourites page by kind and its empty state, the following page with the channels and their latest content, the pages closed to a visitor | `src/modules/favorites/favorites.test.tsx` |
| Sign-in with Google and Apple: no button and no request without a configured provider, the token sent with the challenge it answers, the registration page, the explanation when the address already has an account, the name Apple gives once, a closed and a blocked window, an answer that does not carry the state of this page, linking, unlinking and the last way in, setting a password after a fresh confirmation | `src/modules/authentication/social-auth.test.tsx` |
| Live comments: the list however comments arrive (once, in order, deletions, a restricted person's comments, joining after an interruption, a bounded number on the page); reading as a visitor, the push channel, sending and replying with the reasons for a refusal, a restricted member, earlier pages, the line coming back and the requests while it is down, the moderator's actions; before, during and after a broadcast (no connection unless on air); comments switched off | `src/modules/live/chat/live-chat.test.tsx` |
| Prayer times, the calculation: agreement with a second implementation for all twelve methods, the order of the times all year, the far north, Ramadan with Umm al-Qura, the method of the country, the time zone of the place whatever the device's, daylight saving, the first instant of a day, the next prayer, the countdown, the dates in the interface language | `src/modules/prayer/calculation.test.ts` |
| Prayer times, the bar: the place from the time zone, the city search in Latin and Arabic letters, a position named by the nearest city and rounded, stored values that cannot be used; the bar under the menu with its content, the new day at midnight of the place, switched off by the platform, asking for a city, the device's position and a refusal, the visitor's method, rule and Hijri adjustment, pausing, the announcement and the sound once, a browser that refuses sound, a page opened late, the test of the sound | `src/modules/prayer/prayer-ticker.test.tsx` |
| The assistant: reading the stream however the network cuts it, a refusal before the answer; no button while it is off, an answer piece by piece with its label, references and links, "no approved source", the model's text shown as text and never as markup, a refusal, a failure and a stopped answer, sign-in required, a member's conversations; the dashboard page: switching on, testing the provider, the references, the read-only view, no access without the permission | `src/modules/assistant/assistant.test.tsx` |
| Upload in parts: cutting a file, the checksum of a part, retry with a pause, pause and continue, continuing an upload the server already knows, cancelling | `src/modules/mediaLibrary/uploads/uploadManager.test.ts` |
| A video in the library and in the content form: converting, ready, failed with its reason, the poster among the stills, subtitles; an item that takes a video of the library and waits for it | `src/modules/mediaLibrary/video-asset.test.tsx`, `src/modules/content/admin-content-media.test.tsx` |
| The player: its controls, sizes, speed, subtitles, keys, the position that is saved and offered again, the next episode with its countdown, the seconds reported | `src/shared/components/media/PremiumPlayer.test.tsx`, `src/modules/content/watch-time.test.ts` |
| Series: the list, a series page with seasons and episodes, progress of a member; the dashboard pages | `src/modules/series/series.test.tsx`, `src/modules/series/admin-series.test.tsx` |
| Watch history and continue watching | `src/modules/favorites/watch-history.test.tsx` |
| Countries: the Explore page, a country page, the preferred country; the dashboard pages of countries and people | `src/modules/countries/countries.test.tsx`, `src/modules/countries/admin-directory.test.tsx` |
| Scholars and presenters: the directory, a profile, following | `src/modules/people/people.test.tsx` |
| Representatives: the public pages, the application form and its states, the workspace, the dashboard review | `src/modules/representatives/representatives.test.tsx` |
| The menu row: what fits, in which order entries give way, the entry that holds the rest; the row corrected from the browser's size reports | `src/layouts/menu-fit.test.ts`, `src/layouts/public-navigation.test.tsx` |
| Search: filters in the address, a corrected word, highlighting, suggestions, recent and trending searches | `src/modules/search/search-discovery.test.tsx` |
| The member: the library overview, playlists and the dialog that adds to them, preferences, recommendations with their reasons | `src/modules/member/member.test.tsx` |
| Notifications: the bell and its count, the page, marking and deleting, reminders, the dashboard page | `src/modules/notifications/notifications.test.tsx` |
| Editorial review: the workflow panel, approval required, the history, the review page, the new fields of the form | `src/modules/content/editorial.test.tsx` |
| Themed pages: the Quran page and its fallback, a surah page, the menu entries, the builder tabs; the 114 surahs | `src/modules/hubs/hubs.test.tsx`, `src/modules/home/admin-hubs.test.tsx` |
| Settings of the later phases: a date, the groups, rebuilding the search index | `src/modules/platform/settings-discovery.test.tsx` |
| Reports: totals, charts with their tables, periods in the address, who may open the page | `src/modules/dashboard/analytics.test.tsx` |
| Search engine tags: canonical and alternate links, structured data per kind, `noindex`, `robots.txt` | `src/shared/seo/seo.test.tsx` |
| A link that names a language, and the texts asked for at the start | `src/i18n/address-language.test.ts` |
| A page fetched together with its texts | `src/app/router/lazy-route.test.ts` |

## Verification status

What was actually run while preparing this delivery, and what was not.

<!-- verification:start -->
The full account of this version for both projects is in [docs/FINAL_IMPLEMENTATION_REPORT.md](docs/FINAL_IMPLEMENTATION_REPORT.md), which keeps apart what was tested, what was simulated, what needs configuration and what was not tested. The reports of the earlier deliveries are [docs/EXPANSION_PHASE_B_REPORT.md](docs/EXPANSION_PHASE_B_REPORT.md) and [docs/PHASE2_IMPLEMENTATION_REPORT.md](docs/PHASE2_IMPLEMENTATION_REPORT.md); the measurements of loading are in [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

### Run and passing

Everything below was run on this version on 1 and 2 January 2027 (UTC), on the build that is delivered.

| Check | Result |
| --- | --- |
| `npm run build` (TypeScript type-check, then production build) | Passes with no TypeScript errors. The build prints one note about a module that is imported both ways (`MediaDetailsDialog`); it changes nothing in what is loaded. |
| `npm test` | 906 tests in 85 files pass. |
| `npm run i18n:check` | Passes: 30 languages, 2,843 strings each (1,426 of the public site, 1,417 of the dashboard), none missing. |
| `npm audit` | No known vulnerability in the packages on 2 January 2027. |
| The archive itself | Extracted into an empty folder: `npm ci` installs 180 packages, the translation check, the type check and the build pass, and all 906 tests in 85 files pass there. |
| **Phases C to F, against the backend on SQL Server.** The production build in headless Chrome, every request answered by `FadaaIqraa.API` of this delivery (Release build, Production settings) on SQL Server 2022 | 70 scripted steps, all passing, with no error in a browser console and no error line in the API's log: a real video file sent in parts, converted and played; series; resume and next episode (21); countries, scholars, an application from its form to a published submission (19); search, playlists, the library, recommendations, notifications, review, themed pages (20); reports and search engine tags (10). |
| **The earlier versions, again** | 411 scripted steps of the earlier deliveries pass on this build against this API, with no error line in the API's log: the flows of the first deliveries (63 and 111), the media library, channels, the home page, session renewal and Phase 1 (119), the five suites of Phase 2 with the stand-in providers (59), the live studio with a broadcast received by a separate viewer (35), and the suite of Phase B (24). |
| **Every page in every language** | 132 pages (65 of the public site, 16 of a member, 50 of the dashboard, the representative's workspace) against the real API: at 1440 px in all 30 languages, at 768 px in five, and at 390 px in the dark theme in five; 5,280 loads. No failed request, no console error or warning, no horizontal overflow, no missing heading. The only report of an untranslated key was the names of three settings inside an entry of the activity log, which the server writes; they are not texts of the interface. |
| Text contrast and automated accessibility rules | Contrast of every text on 131 pages (65 public, 16 of a member, 50 of the dashboard) in both themes: none below 4.5 to 1, or 3 to 1 for large text; the first pass found one, a marked word on the search page in the dark theme, which was corrected. axe-core (WCAG 2.0 A and AA, 2.1 AA) on the same pages and on 174 dialogs, menus and states, in both themes: no violation. No screen reader was used. |
| Loading performance | Against the Phase B delivery, same sample data, measured in turns. Lighthouse: 98 to 100 on the desktop in both; on the phone preset 97, 97, 84, 98 and 99 against 98, 99, 85, 100 and 99 (home page twice, `/watch`, `/discover`, `/stations`). With the network and the processor really slowed, the first content of a page arrives 64 to 112 ms (3 to 5 %) later than in Phase B: the price of the new features on the first screen. The scripts every page loads first are 210.5 kB against 206.2 kB (Brotli). The record, with what the simulation shows beyond the scores, is `docs/PERFORMANCE.md`. |
| Link previews through a web server | nginx 1.25 with the rule of `docs/SETUP.md`, section 8.3, in front of this build and the API: a browser and two search engines get the application, seven preview programs get the page of tags for the same address, in the language of the link. |

Unit tests answer HTTP inside the test with `axios-mock-adapter`, as before. In the browser runs the stand-ins are the ones named in the reports: the AI model, the identity provider with the two provider scripts, the page that stands for YouTube and Vimeo, and a mail server on the same machine.

### Not verified

- **No real AI model, no Google and no Apple.** The assistant was tried with a local stand-in that returns scripted answers, and the two sign-in buttons with stand-ins for the providers' scripts and a local identity provider. Whether Google's and Apple's own scripts load and behave on your domain, and how a real model answers, is not known from here. The Apple button cannot be tried on `localhost` at all.
- **The position, the phone and the time of a prayer were emulated.** Chrome's own emulation gave the position; the clock of the page was moved to reach a prayer. Real GPS, the permission dialogs of phones, hours of waiting in a background tab and the rules of Safari and iOS for starting sound were not tried.
- **The prayer times were not compared with an official timetable**, only with a second implementation of the published formulas.
- **No proxy.** The WebSocket of the comments and the stream of the assistant went straight to the API.
- **The camera was never a physical one.** Chrome can stand in a generated picture and tone, or a file, for the camera and microphone; the studio page, the recorder, the upload, the API, the playlist and the players are the real ones, and a separate browser process played the stream. No physical camera or microphone was involved, on any device.
- **No phone.** "Phone" in the checks means Chrome on Linux with the screen size and the touch input of a phone. A phone as the camera, a phone that is really turned, a phone as a viewer, Safari on an iPhone and Chrome on Android were not tried.
- **Only Chrome on Linux.** Firefox, Safari and Edge were not used, as broadcaster or as viewer. Chrome on Linux records Opus sound, not AAC; whether an iPhone plays that stream is not known from here. A stream sent from Chrome on Windows or macOS, or from Safari, carries AAC.
- **YouTube and Vimeo playback.** The workspace cannot reach them. The frames are created with the right addresses and the right referrer; nothing ever loaded inside one.
- Broadcaster, API and viewers ran on one machine: no real network. Interruptions were made by switching the browser's network off and by slowing its upload. One real browser at a time watched; the larger audiences were simulated by a program. No broadcast was longer than one hour.
- The design relies on `color-mix()`, and the dark theme additionally on relative colours and on `ascent-override` where the browser has them, with plain values as the fallback. The rule that fits a player to a phone held sideways uses the `svh` unit; a browser without it shows the player as before. Chinese, Japanese and Korean were drawn with the fonts of the test machine.
- The dark theme was checked with the default branding colours.
- The interface texts are machine drafts in 28 languages, including the 190 added in Phase 1, the 210 of the podcast and live sections, the 366 of Phase 2, the 176 of Phase B and the 1,059 of Phases C to F; none was reviewed by a native speaker, and English was not reviewed by an editor.
- Uploads were tested with files chosen and dropped in desktop Chrome. The upload in parts was driven with a video of 3.2 MB cut into parts of 256 KiB, with a pause, a dropped part and a continuation; files of hundreds of megabytes and a slow connection were not tried, and no 4K original was converted.
- In the browser runs, files and streams were served by the backend from its local folder. The S3 provider was exercised by the backend's API check against an emulator, not through the browser, and no CDN was involved.
- Performance figures are laboratory figures from one small machine: they compare builds, they do not predict a real visit.
- Picture in picture of the player was not exercised: the headless browser does not offer it.
- Web push does not exist; notifications were checked on the site and, for e-mail, against a mail server on the same machine.
- No screen-reader pass.

### First run on your machine

`docs/SETUP.md` has the full sequence: a walk through the features (section 5), the procedure for the studio with a real camera, on a bad connection and with YouTube and Vimeo (section 6). In short:

1. Start the backend as its README describes and confirm `https://localhost:7080/swagger` opens.
2. `npm install`, then `npm run dev`, and open `http://localhost:5173`.
3. The home page should list the seeded stations and academies in Arabic. If it shows "could not reach the server", see [Troubleshooting](#troubleshooting).
4. Sign in with the backend administrator account. In **Podcasts**, add a podcast and an episode with an audio file from your device, publish both, and play the episode on the public podcast page. Type a word of its title into the search of the header: the podcast and the episode are among the results.
5. In **Live broadcasts**, add a broadcast, open its studio, allow the camera and go live. Watch it in a private window on `/live`.
6. Register a normal account and confirm that `/admin` is closed to it.
7. As that member, press the heart on a card and follow a channel, then open "My favorites" and "Following" from the account menu. Open the broadcast of step 5 while it is on air and write a comment. Open the settings of the prayer bar under the menu and choose your city. The assistant and the Google and Apple buttons appear once they are configured on the backend (`docs/SETUP.md`, sections 9 and 10).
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
3. **Compression**: serve HTML, CSS, JavaScript and JSON with Brotli or gzip (`gzip on; gzip_types text/css application/javascript application/json image/svg+xml;` in nginx, dynamic and static compression in IIS). The scripts of the home page are about 741 kB uncompressed, about 229 kB with gzip and about 198 kB with Brotli. The backend compresses its own JSON (`Performance:ResponseCompression`), so the proxy only needs to pass it on.
4. **CORS**: add the site's origin to the backend's `Cors:AllowedOrigins`, or serve both from one origin as below.
5. **Uploads**: whatever stands in front of the API must let the files through. The backend accepts images up to `Media:MaxUploadBytes` (10 MB unless changed) and audio and video files up to `Media:MaxFileUploadBytes` (500 MB unless changed); nginx refuses request bodies over 1 MB unless `client_max_body_size` says otherwise, and IIS has `maxAllowedContentLength` (30 MB by default). A refused upload shows in the dashboard as a failed upload.
6. **Images**: an uploaded image is loaded from the address the API returned for it: the API's `/media` path, or the storage or CDN that the backend's `Media:PublicBaseUrl` names. When the site and the API share one origin, forward `/media/` to the API as well, and set `Media:PublicBaseUrl` to the public address (for example `https://www.example.org/media`), because behind a proxy the API cannot know the address visitors use.
7. **Live broadcasts**: the dashboard must be on `https`, or browsers do not give the studio a camera. `/api/v1/live/` (the playlist and the segments of a broadcast on air) must not be held back by a proxy or CDN. The playlist changes every two seconds: the API marks it `no-store`, and a cache that keeps it for more than a second or two shows viewers a stream that stands still. The segments may be cached for the minute the API allows, and since 30 December the API answers the stream alike for every viewer, so one cached copy serves all of them; [docs/SETUP.md](docs/SETUP.md), section 8.1, has the rules and an nginx configuration that was run. The backend keeps a running stream in the memory of one process, so run one instance of the API or send these addresses to one instance.
8. **Live comments and the assistant**: the comments arrive over a WebSocket at `/hubs/live-chat` of the API (outside `/api`), so the proxy must pass the upgrade; without it the panel asks the API every six seconds instead. The assistant's answer is a stream from `/api/v1/assistant/chat` that must not be buffered or compressed on the way, or it appears all at once. Both are in the example below. When the site and the API are on different origins, nothing has to be configured on the site: it derives the WebSocket address from `VITE_API_BASE_URL`.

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

  location /hubs/ {
    proxy_pass http://127.0.0.1:5080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 120s;
  }

  location = /api/v1/assistant/chat {
    proxy_pass http://127.0.0.1:5080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_buffering off;
    gzip off;
    proxy_read_timeout 180s;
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

Recommended response headers for the site: a Content-Security-Policy that limits `connect-src` to the API origin and the stream hosts (the player fetches playlists and segments itself), `img-src` to the site, the address uploaded images are served from, `data:` (small graphics inside the style sheet), `blob:` (the crop dialog shows the chosen file from memory) and the hosts of images given by address, `media-src` to the API origin, the address uploaded files are served from, the stream and media hosts and `blob:` (the HLS player feeds the video element from memory, and the dashboard reads the duration of a chosen file that way), `worker-src` to `'self'` and `blob:` (the HLS player works in a worker where it may), `frame-src` to `https://www.youtube-nocookie.com`, `https://player.vimeo.com` and `https://vimeo.com`, and `script-src 'self'` (`boot.js` is a file of the site for exactly this reason: no inline script is needed); plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and, if a `Permissions-Policy` is set, `camera=(self), microphone=(self), geolocation=(self)` so that the studio keeps its devices and the prayer bar may ask for the position. The additions the features of Phase 2 need are in the table under [Content security policy and permissions](#content-security-policy-and-permissions). The exact hosts depend on where your streams and files are served from. The server configurations and the headers above are examples; they were not run as part of this delivery's checks, which served the site from a plain static host.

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
| Comments of a broadcast arrive several seconds late, and the panel shows "Reconnecting…" | The WebSocket at `/hubs/live-chat` does not get through: the proxy in front of the API does not pass the `Upgrade` and `Connection` headers, or a Content-Security-Policy lacks `wss://<api host>` in `connect-src`. The panel is asking the API every six seconds instead. |
| The assistant's answer appears all at once | A proxy or CDN buffers or compresses `/api/v1/assistant/chat`. |
| The assistant's button, or "Continue with Google" / "Continue with Apple", is missing | They appear only when the backend reports them: an AI provider configured and the assistant switched on in the dashboard; `Auth:External:Google:ClientId` or `Auth:External:Apple:ClientId` set. `GET /api/v1/assistant/status` and `GET /api/v1/auth/external/options` show what the backend reports. |
| Google's window opens and says the origin is not allowed, or stays blank | The origin of the site is not among the "Authorized JavaScript origins" of the Google client; or the site sends `Cross-Origin-Opener-Policy: same-origin`, which must be `same-origin-allow-popups`. |
| The prayer bar never asks for the position | The site is served with `Permissions-Policy: geolocation=()`, or the visitor refused earlier: the bar's settings then offer the list of cities. Browsers give a position only to pages on `https` (or `localhost`). |
| The Adhan does not sound | The visitor has not switched it on in the bar's settings, the sound is muted in the bar, the page was not touched since it loaded (the bar then shows "Play the Adhan"), or the address of the recording cannot be loaded from the site (see the browser console; a Content-Security-Policy needs the host in `media-src`). |
| Visitors who are not signed in share one daily limit of the assistant | The API sees the proxy's address for all of them. See the backend README, "Security", and `docs/SETUP.md`, 8.2. |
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
