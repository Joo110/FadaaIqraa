# FADAA IQRAA — Platform Enhancement: Analysis and Implementation Plan

Date: 30 December 2026, fourth revision (first written 28 December). Input: `FadaaIqraa-Backend-Multilingual-Final.zip`, `FadaaIqraa-Frontend-Multilingual-Final.zip` and the brief "Full Platform Enhancement & Feature Expansion".

This document records what the two projects contain today, what the brief asks for that they do not have, and the order in which it will be built. It is updated at the end of every increment.

## Status

Phase 1 is complete and has been run on SQL Server, with the exceptions named in `FEATURES.md`. The podcast section and the live studio were added on request ahead of Phase 2 ("Phase 1 Stabilization & Podcast and Live Studio"). The other features of Phase 2 have not been started.

| Increment | State | Delivered |
| --- | --- | --- |
| 1A, frontend: loading speed, dark theme, collapsible dashboard sidebar, breadcrumbs | Done | 28 December 2026 |
| 1A, backend: response compression, caching of public reads | Done | 28 December 2026 |
| 1A, restored: dashboard sections for lessons and the digital library, suggested station categories | Done | 28 December 2026 |
| 1B Upload and media library (built before the channels, because their logos and covers need it) | Done | 28 December 2026 |
| 1C Channels and subchannels | Done, without followers and the premium flag (Phase 2) | 28 December 2026 |
| 1D Home page: hero banners; order, switch and schedule of the sections | Done, without the rows that depend on later phases | 28 December 2026 |
| Verification of both projects together | Done on SQLite; **not on SQL Server** (`VERIFICATION_REPORT.md`) | 28 December 2026 |
| 1E Open items of Phase 1: session renewal, early request for the home data, a member's own profile picture, pictures of channel categories, content rows on the home page | Done | 29 December 2026 |
| 1E SQL Server checks without a server; the S3 provider against an emulator | Done; they do not replace a run on SQL Server or on AWS | 29 December 2026 |
| Verification of both projects together, second round | Done on SQLite; **still not on SQL Server** (`VERIFICATION_REPORT.md`, section 2) | 29 December 2026 |
| 1F Stabilisation: everything on SQL Server 2022 (migrations, integration tests, the API check, the browser workflows, the upgrade of a database from the MVP with its data); two defects found there and fixed; the home page on phones | Done (`VERIFICATION_REPORT.md`) | 29 December 2026, third delivery |
| Podcast section and live studio: podcasts and episodes with uploaded or external audio and video; live broadcasts from the browser's camera and microphone or from an external stream; schedule, viewers, recording, recording into episode; public pages; permissions; 30 languages | Done. Verified end to end with Chrome's synthetic camera; real cameras, phones and other browsers are for the owner to try (`SETUP.md`, section 6) | 29 December 2026, third delivery |
| Final stabilisation of the podcast and live module: the API under thousands of viewers and behind a cache, a broadcast of one hour, recordings checked second by second after interruptions, a turned phone, the player on phones, podcasts in the site search; no database change | Done. Measured with simulated viewers; nine defects of the third delivery found and fixed. Still for the owner to try: real cameras, phones, other browsers, YouTube and Vimeo playback (`SETUP.md`, section 6) | 30 December 2026, fourth delivery |
| The other features of Phase 2; Phases 3 to 5 | Not started | |

Sections 1 and 3 describe the projects as they were received and are kept as the record of the starting point. Section 2 and sections 5 to 9 have been brought up to date.

## 1. Baseline

### 1.1 Backend (as received)

- .NET 9, ASP.NET Core Web API, EF Core 9 (SQL Server), Clean Architecture in four projects (Domain, Application, Infrastructure, API), two test projects.
- 23 business tables and 10 translation tables, 2 migrations (`InitialCreate`, `AddMultilingualContent`), 22 controllers under `/api/v1`, 26 permissions, 6 roles.
- Modules: authentication with rotating refresh tokens, users and roles, stations and station categories, content with a publishing workflow, academies, courses, modules, lessons, enrollment and progress, questions answered by specialists (إقرأ يسألونك), search, home, dashboard statistics, activity log, platform settings, languages, multilingual content with per-field fallback.
- Read paths already use `AsNoTracking`, DTO projections, paging (maximum 100), cancellation tokens and 61 indexes. There is no response compression, no output caching for public endpoints, no background processing and no file storage: every image is an external URL.
- Its own README states that the solution **has never been restored, built or tested as shipped** (it was checked on a modified copy), that the xUnit tests have never been executed and that nothing has run on SQL Server.

### 1.2 Frontend (as received)

- React 19, TypeScript 7 (strict), Vite 8, Tailwind CSS 4, React Router 7, TanStack Query 5, React Hook Form, Zod, i18next. 14 feature modules, 26 public routes, an administration dashboard, 30 interface languages with 822 strings each, RTL and LTR.
- Checked on 28 December 2026 in this workspace: `npm ci`, `npm run build` (no errors, no warnings), `npm test` (118 tests in 13 files pass), `npm run i18n:check` (passes).
- It has no dark mode, no image upload, no channel hierarchy and no configurable home page.
- It was branched from an earlier frontend delivery, so four things delivered on 15 December are not in it: the dashboard's Lessons section, the Digital library section, breadcrumbs and the suggested thematic station categories. They are scheduled again in Phase 1.

### 1.3 Measured performance of the frontend as received

Lighthouse 13.9.1 and headless Chrome 158 on a 2-core container; production build served with Brotli. The API was a local stand-in that follows the backend's contracts, with sample covers of about 133 kB each, so server time is not represented. Method and full tables: `docs/PERFORMANCE.md` of the frontend.

| Page | Lighthouse mobile | Lighthouse desktop | Layout shift (mobile / desktop) |
| --- | --- | --- | --- |
| Home | 93 | 100 | 0.024 / 0.044 |
| Stations | 75 | 98 | 0.006 / 0.014 |
| A video | 73 | 84 | 0.210 / 0.304 |
| A station | 60 | 76 | 0.472 / 0.490 |

On an emulated slow 4G connection with a slow processor the home page showed its content after 2.6 s, in 52 requests and 691 kB.

What weighed on it:

| Finding | Effect |
| --- | --- |
| The footer was drawn above content that was still loading and then pushed away | All of the 0.2 to 0.5 layout shift on detail pages |
| Every module shared by several pages was a script file of its own | 38 script requests for the home page, in two rounds |
| The list of all stations (100 rows) was downloaded on every page | 23 kB of JSON per page |
| Brand emblem stored at 224 x 224 and shown at 43 px; full logo in the footer | 41 kB and 179 kB |
| Covers and thumbnails are used as entered, at any size | 0.4 to 1.3 MB of images per page |
| API responses are not compressed | 60 to 80 kB of JSON per page |

The first four are fixed in increment 1A (frontend). After it the same four pages score 95, 75, 90 and 86 on mobile and 100, 98, 100 and 100 on desktop, layout shift is 0.001 or less on mobile, and the home page shows its content after 1.9 s in 22 requests. The stations page stays at 75 on mobile because of the fifth finding, which is the subject of increment 1C; the sixth belongs to the backend part of 1A.

Backend performance has not been measured: see section 2.

## 2. Constraints of the workspace

When this plan was first written, the workspace could not reach `api.nuget.org`, so the backend could not be built there and the first frontend increment was checked against a stand-in API. That host has since been allowed: the backend is restored, built and tested in the workspace, its migrations are generated by `dotnet ef`, and the frontend is exercised in a browser against the backend's own code.

The second constraint is gone too: since the evening of 29 December the workspace can pull the SQL Server image, and everything that needs a database has been run on SQL Server 2022 (the Developer edition in a container on the same machine).

What the workspace still cannot do: it has no camera, no microphone, no screen and no phone; it cannot reach YouTube, Vimeo or any other streaming provider; and it has Chrome on Linux only. The live studio was therefore verified with Chrome's synthetic camera and microphone, and external streams with a live HLS stream made by `ffmpeg` on the same machine. `SETUP.md`, section 6, is the procedure for real devices.

## 3. Gap analysis

| # | Brief | Today | Planned in |
| --- | --- | --- | --- |
| 2 | Performance | Lazy routes, code splitting, debounced and cancellable search, query caching, paging, no autoplay. Missing: optimized brand images, font preload, infinite scrolling, response compression, output caching | Phase 1, re-measured in every phase |
| 3 | Premium UI/UX, dark and light | Consistent light theme with the brand identity; skeleton, empty and error states on most pages. No dark mode | Phase 1 |
| 4 | Channels and subchannels | Flat list of stations grouped by category | Phase 1 |
| 5 | Image upload, storage, media library | None; images are URLs | Phase 1 |
| 6 | Configurable home page, hero banners | Fixed section order; hero text from settings | Phase 1 |
| 10 | Subscriptions, supporters, payments | None | Phase 2 |
| 14 | Follow, favorites, watch later, history, continue watching, notifications | Enrollment and lesson progress only | Phase 2 |
| 7 | Learning paths, quizzes, certificates | Academies, courses, modules, lessons, enrollment, progress | Phase 3 (paths), Phase 4 (certificates) |
| 11 | Lecturer profiles | Free-text instructor name on a course | Phase 3 |
| 8 | Advanced search, search inside videos | One search over content, stations, courses and questions | Phase 3 (filters), Phase 4 (transcripts) |
| 13 | Audio library | Listen page and audio player | Phase 3 |
| 12 | Live experience, schedule, reminders | Live flag per station, HLS player | Phase 3 |
| 9 | AI assistant | None | Phase 4 |
| 15 | Competitions, points, leaderboards | The existing إقرأ يسألونك is a question-and-answer service, not a competition | Phase 4, as a new module beside it |
| 18 | Subtitles, transcripts, translation review | UI in 30 languages and content translations exist; no review status, subtitles or transcripts | Phase 4 |
| 16 | Kids mode | A children's page and age groups on content | Phase 5 |
| 17 | Global map | None | Phase 5 |
| 19 | Partnerships | None | Phase 5 |
| 21 | Analytics and reports | Totals on the dashboard | Phase 5 |
| 20 | Dashboard organization | Grouped sidebar; not collapsible | Phase 1, extended with each module |

## 4. Rules for every change

1. **Additive database changes only.** New tables and nullable or defaulted columns. Nothing is dropped or renamed. Every migration is generated by EF Core and shipped with an idempotent SQL script.
2. **Existing endpoints keep their routes, parameters and fields.** New data arrives as new fields or new endpoints under `/api/v1`.
3. **Authorization on the server.** Every new administration endpoint has its own permission; premium access, kids restrictions and partner scoping are enforced by the API, never only by the interface.
4. **No new heavy dependency on the first screen.** Maps, players, the assistant, the cropper and charts load on demand. Budget for the home route: at most 230 kB of compressed script, checked in the build.
5. **Every visible string in all 30 languages**, checked by the existing translation test. New translations are machine drafts until reviewed, as today.
6. **No invented data.** Empty sections are not rendered; analytics come from recorded events.

## 5. Design decisions

- **Channels (built).** `Station` is the channel: a nullable `ParentStationId`, so the forty existing stations stay as main channels with their ids, slugs and content. Two levels (channel and subchannel). Social links in their own table; views are summed from the channel's content. The premium flag and the follower count come with Phase 2, which defines what they mean. Station categories remain as the thematic grouping, and a subchannel follows the category of its main channel.
- **Media (built).** `MediaAsset` and `MediaVariant` tables hold metadata; files go through an `IMediaStorage` interface with a local provider and an S3-compatible provider chosen by configuration. Upload validates type by content, size and dimensions, strips metadata, and produces WebP copies in several widths. Two things were built more simply than first planned. The copies are produced inside the upload request, not by a background queue: it takes about two seconds for a large photo, and a queue would add moving parts for no visible gain at this scale. And there is no `MediaUsage` table: an uploaded image's address contains a random token, so "used in" and safe deletion are answered by looking for that token in the existing `*Url` columns, which cannot drift out of date. Those columns stay, and external addresses keep working.
- **Home page (built).** `HomeSection` (key, order, enabled, schedule) for the six sections the page has, and `HeroBanner` (image, translated texts, an optional channel, two links, schedule, order). `GET /home` keeps everything it returned and gains `banners` and `sections`. Item counts of the built-in sections stay where they were, in the settings. Added on 29 December: `HomeRow` with its items and translated titles, for rows that an administrator composes by hand or lets fill automatically (latest or most viewed, optionally one content type and one channel); `GET /home` gains `rows`. The six built-in sections keep their fixed way of choosing content; a row is the unit that can be switched between manual and automatic.
- **Session renewal (built, 29 December).** The backend accepts a refresh token that was exchanged within the last 30 seconds once more and answers with a session of its own, so that two page loads at the same moment or a duplicated tab no longer look like theft. A sign-out, a password change, an administrator's reset, deactivation or deletion and a detected reuse close that window at once. The window is a setting (`Auth:RefreshTokenReuseGraceSeconds`, 0 for the strict rule). The alternative, a session id shared by the tabs of one browser with one token family per id, would have needed a schema change and a change of the token contract; it remains possible later.
- **Personal images (built, 29 December).** A profile picture uploaded by its owner is a `MediaAsset` with an owner. It is stored and served like every other image, but is outside the library and is deleted when its owner replaces or removes it, so members cannot fill the storage with pictures nobody shows. Uploads are limited per client address.
- **Podcasts (built, third delivery).** `Podcast` is the series and `PodcastEpisode` its episodes; `PodcastCategory` is shared with the live broadcasts. An episode's recording is one address: an uploaded file, an external file, an HLS playlist, a YouTube or Vimeo link, or the recording of a broadcast. Audio and video files are `MediaAsset` rows of a new type, stored through the same `IMediaStorage` as the images, as they are, without conversion. Scheduling is a publication time compared in the public queries, so nothing has to run for an episode to appear.
- **Live studio (built, third delivery).** The browser records the camera with `MediaRecorder` as fragmented MP4 and posts each part to the API; the API cuts the parts into HLS segments at key frames and serves an ordinary playlist. This was chosen over WebRTC with a media server because it needs nothing but the API and passes every proxy that passes the API. Its price is stated wherever the studio is described: a delay of six to ten seconds, one quality without transcoding, a browser that records MP4 (not Firefox), and a stream that lives in the memory of one API process. A recording is the same segments written to the storage with a playlist over all of them, so turning it into an episode copies nothing. External streams are addresses of a recognised kind; anything else is refused rather than stored and not played.
- **Access.** `SubscriptionPlan`, `Subscription`, `Payment`, `Coupon`. An `IPaymentProvider` interface with a manual-approval provider first; gateways plug in later through configuration. Entitlement is checked by the API when premium media is requested.
- **Learning paths.** Paths, stages and items that reference existing courses, lessons and content, plus quizzes and progress. Certificates are generated on the server.
- **Search.** One endpoint with filters over SQL Server. Transcripts are stored as timed segments and indexed, so search inside videos works without any AI service.
- **Assistant.** A separate module behind an `IAssistantProvider` interface, off by default, answering only from sources an administrator has approved and always citing them.
- **Map.** A bundled vector world map loaded only on the map page; no tile service.

## 6. Phases and increments

Each increment is delivered with code, tests, updated documentation and a statement of what was and was not verified. The next one starts only after it.

### Phase 1 — Foundation (done)

| Increment | Backend | Frontend |
| --- | --- | --- |
| 1A Performance and interface | Response compression; a server-side cache for the anonymous read endpoints, dropped on every successful write | Fewer and smaller requests, stable layout, right-sized brand images, deferred lower sections, dark and light themes, collapsible sidebar, breadcrumbs; the Lessons and Digital library sections and the suggested station categories restored |
| 1B Upload and media library | Media tables, local and S3 storage, upload with validation and conversion, library endpoints, replace, delete, address update after a move | Image field with drag and drop, crop, preview and progress in every form; picker; media library page; uploaded images in the size the screen needs |
| 1C Channels and subchannels | `ParentStationId`, links, hierarchy rules, filters, visibility through the parent, reorder | Parent and links in the station form, level filter and reordering, pages for main channels and subchannels, cards |
| 1D Home page | Banners and sections with schedule and order; `GET /home` extended | Banner carousel, sections in the stored order, management page |
| 1E Open items | Renewal window for refresh tokens; a person's own picture (`profile/avatar`); `StationCategories.ImageUrl`; content rows (`admin/home/rows`, `rows` in `GET /home`); stricter SQLite test hosts, the SQL Server query log and `verification/sqlserver-offline` | Notices between tabs and a renewal that survives a failed request; the early request for the home data in `boot.js`; the picture field of the account page and the picture in the header; the picture of a category; the rows card with its dialog and the public rows |

| 1F Stabilisation | Runs on SQL Server; requests abandoned by the visitor are no longer logged as errors; the SQL scripts set the session options `sqlcmd` lacks | The home page on phones: pictures under the first screen wait for the first banner picture, cards in rows ask for their real size, sections under the first screen are built after the first paint |
| Podcasts and live studio (ahead of Phase 2, on request) | Podcasts, episodes, categories, audio and video files, live broadcasts with ingest, HLS, viewers, schedule, recording and conversion; one migration | The podcast and live pages, the watch page, the dashboard modules, the studio, the players for HLS, files and provider frames |

Exit, as carried out: build and tests green on both projects, every endpoint and every workflow exercised against the running API on SQL Server, Lighthouse measured again.

Font preloading was part of the first draft of 1A. It was built, measured and taken out: it made no measurable difference on a slow connection and made Lighthouse's estimate of the largest paint much worse. Stand-in fonts with the measures of the real ones remove the visible jump instead.

### Phase 2 — Accounts and access

Subscription plans, coupons, manual payments and the provider interface; premium flags on channels and content with server-side checks; the supporter programme and badge; follow, favorites, watch later, watch and listening history, continue watching; notifications; a reorganized profile page.

### Phase 3 — Learning and media

Lecturers with profiles and follow; learning paths with stages, quizzes and progress; search filters; audio library with playlists, speed, resume and a mini player; what is left of the live schedule after the third delivery: a programme guide with the current and next programme, and reminders.

### Phase 4 — Knowledge

Transcripts and subtitles with search inside videos; translation review status and approval; competitions, points, levels, badges and leaderboards; certificates; the optional assistant.

### Phase 5 — Reach

Kids mode with parental controls; global map; partner applications and a restricted partner dashboard; analytics with date filters and export; final performance pass and the full set of delivery documents.

## 7. External services the owner must provide

| Service | Needed for | From |
| --- | --- | --- |
| S3-compatible object storage, optionally a CDN | Uploaded images in production, if they are not to live on the server's disk. Supported now; not yet run against a real service. | now |
| SMTP or an email API | Notifications, receipts, reminders | Phase 2 |
| Payment gateway account | Online payments; manual approval works without it | Phase 2 |
| Live stream sources (HLS) | Live channels of stations, and external live broadcasts. Broadcasts from the studio need no service. | now |
| A host with `https` and a reverse proxy that does not buffer the live addresses | The live studio: browsers give the camera to `https` pages only | now |
| A media server or streaming service, optional | Several qualities, transcoding, a shorter delay, many simultaneous viewers | when the audience outgrows what one API instance serves |
| Language model API | The assistant only | Phase 4 |
| Speech-to-text, optional | Producing transcripts automatically; manual upload works without it | Phase 4 |

No credential is ever stored in the repositories; each service is configured through environment variables.

## 8. Decisions needed from the owner

1. **The studio on real devices.** Try it with a camera, a phone and the browsers your team uses (`SETUP.md`, section 6) before the first public broadcast. The workspace could verify the software, not the devices.
2. **SQL Server** is no longer an open decision: everything has run on SQL Server 2022. Repeating the five checks of `SETUP.md`, section 3, on your own server is still the first thing to do there.
3. Where production files live: the server's disk, or a bucket with a CDN (`Media:Provider`). Recordings of broadcasts are the largest of them.
4. **Session renewal.** Fixed on 29 December with a window of 30 seconds in which a just-exchanged refresh token is accepted once more. Decide whether 30 seconds is the right value for you: shorter is stricter, 0 restores the old rule together with the old sign-out on a double reload (`Auth:RefreshTokenReuseGraceSeconds`).
5. Which payment gateway to target first (Phase 2).
6. Whether premium content is wanted at launch or only the supporter programme (Phase 2).

## 9. Risks

- The live studio has been seen working with one browser on one machine. Cameras, phones, Safari, real networks and real audiences can each behave differently; the first broadcasts should be rehearsals.
- A live stream lives in the memory of one API process. A second instance behind a load balancer, without routing the live addresses to one of them, breaks broadcasts in a way that looks random.
- SQL Server 2022 in a container is not Azure SQL and not an older server; the differences are small, and the checks of `SETUP.md`, section 3, find them in ten minutes.
- The scope is that of a multi-month product roadmap. Phases 2 to 5 will be cut into increments like Phase 1; nothing is called complete until it has been run.
- Thirty languages multiply every new screen. Drafts are produced with the feature, and native review remains outstanding for all 28 machine-drafted languages.
- The S3 provider has run against an emulator, and the address update after moving images on local storage. A first run against the real service and behind the real CDN belongs in a staging environment, not in production.
