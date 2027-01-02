# Fadaa Iqraa: Global Premium Platform Expansion. Implementation plan

Status: all six phases are done. Phases A (inspection, plan, design system) and B (home page, announcement, navigation, cards, home management) were delivered on 1 January 2027 and are reported in [EXPANSION_PHASE_B_REPORT.md](EXPANSION_PHASE_B_REPORT.md); Phases C to F were delivered on 2 January 2027 and are reported in [FINAL_IMPLEMENTATION_REPORT.md](FINAL_IMPLEMENTATION_REPORT.md), which also says which items of this plan were not built and what was built in their place. The plan was written on 31 December 2026 against the Phase 2 delivery (`FadaaIqraa-Backend-Phase2.zip`, `FadaaIqraa-Frontend-Phase2.zip`).

The progress of every item below is tracked in [EXPANSION_PROGRESS.md](EXPANSION_PROGRESS.md). Nothing in this document is a claim that something works: a feature counts as done only when the checklist says "verified" and names the check.

## 1. What this plan is

The brief asks for a streaming platform of the size of several products: a configurable cinematic home page, a series system, direct video upload with processing, a professional player, country pages, representatives, a directory of scholars, a notification system, a personal library, search, an editorial workflow, analytics, SEO, and all of it in 30 languages on the existing stack.

It is built in the six phases the brief names. Each phase ends with the platform in a working, tested state and with the two complete project archives, so that every phase can be run and deployed on its own. Each phase is about as large as Phase 2 was, or larger. No phase is reported as complete before its checks have run.

Rules carried over from the earlier briefs and kept throughout:

- The existing stack and Clean Architecture stay: .NET 9, ASP.NET Core, EF Core, SQL Server; React, TypeScript, Tailwind CSS.
- Nothing that exists is removed or broken; existing API contracts keep working.
- Database changes are additive EF Core migrations; no table or row of a running installation is deleted.
- Every new text exists in all 30 languages; Arabic and English are written by hand, the other 28 are machine-drafted and marked as unreviewed, as before. Religious content is never machine-translated into "approved" content.
- No mock data, no placeholder screens, no fake statistics, no hard-coded secrets.
- No code comments in the backend source.
- External services (object storage, CDN, e-mail, push) are integrated behind interfaces and stay off until configured; nothing is reported as connected that is not.
- Nothing is deployed, no production database is touched and no paid cloud resource is created by this work.

## 2. Starting point: what exists and what each part of the brief needs

Inspected: 65 tables behind 64 entity classes, 35 controllers with 254 endpoints, 9 migrations, 20 frontend modules with 32 public and 30 dashboard routes, 10 translation namespaces with 1,606 texts in each of 30 languages.

| Brief | Exists today | To build |
| --- | --- | --- |
| 2. Beta announcement | Nothing comparable | Announcements with translations, schedule and dismissal; a feedback form and its dashboard page |
| 3. Cinematic hero | `HeroBanner`: title, text, one image, a channel, two links, schedule, order; a banner carousel on the home page | Link to a real item (video, series, broadcast, podcast) so that category, language, duration, country and presenter come from the item; separate desktop and phone covers; optional muted preview that loads only on demand; favourite and watch-later buttons; translations and targeting |
| 4. Home sections | `HomeRow` (manual, latest, popular; by type or channel; schedule) and six fixed `HomeSection` blocks that can be reordered and scheduled | One section engine: rule-based and manual sections, translated titles, display styles, limits, schedules, targeting by country and language, automatic hiding of empty sections, no repeated items, a cap on the number of sections; a template gallery for the sections the brief lists |
| 5. Cards | `ContentCard` and a few specific cards | A card family (landscape, poster, standard, featured, series, episode, podcast, channel, person, live, country) with progress, badges, actions, skeletons and rails |
| 6. Series | Single items (`ContentItem`, eight types), podcasts with episodes, courses with lessons | Collections, series, seasons; an episode is a `ContentItem` that belongs to a season, so favourites, the player, the workflow and search keep working for it |
| 7. Video upload and processing | Media library: images with variants; audio and video files in one request up to 500 MB, stored as they are; storage in a local folder or S3 | Chunked, resumable upload with progress, speed and remaining time; direct multipart upload to object storage; background processing with FFmpeg to HLS in several qualities; thumbnails; subtitles; extra audio tracks; seven media statuses; a job queue |
| 8. Player | `VideoPlayer` with the browser's own controls, hls.js for streams, a separate audio player; live playback with comments and viewer count | Own controls: quality, speed, subtitles, audio language, picture in picture, skip, keyboard, theatre mode, next and previous episode, autoplay with cancel, resume, progress reporting, error recovery, touch gestures, return to live |
| 9. Countries | A free-text country on the user profile | Countries as data (ISO list, names from CLDR in 30 languages), country pages, Explore Countries, preferred country, country on content, channels, people and broadcasts |
| 10. Representatives | Roles and permissions without any scope | Applications with private data, public profiles, review in the dashboard, a role with country-scoped permissions, review of submitted content |
| 11. Channels | `Station` with parent and child, category, logo, cover, followers (Phase 2), a channel page | Verification badge, country, language, playlists, series, upcoming programmes, popular and latest rails, an About tab; hierarchy management |
| 12. Scholars and presenters | A free-text author name on content | People as data with roles, verification by authorised administrators only, links to content, a directory with search and filters, follow |
| 13. Islamic content | Shortcuts to the Quran, Sunnah and children's channels; content categories | Quran section (reciters, browsing by surah, recitations, tafsir, audio-only playback), knowledge by topic, Hajj and Umrah, a children and family area with approved content only, a scheduled Ramadan mode |
| 14. Search | One request that searches six kinds of items by substring | An index with Arabic normalisation, suggestions, recent and trending searches, filters, typo tolerance for short queries, highlighting, pagination |
| 15. Personal library | Favourites and followed channels (Phase 2) | Watch later, continue watching, history, followed scholars, saved series, playlists, preferences, rule-based recommendations |
| 16. Notifications | A bell in the dashboard header that lists what waits for an administrator | Notifications for members with a centre, unread count, preferences; e-mail and web push behind interfaces |
| 17. Navigation | Eleven flat menu entries | Eleven entries of the new structure with mega menus that keep every existing destination; a bottom bar on phones |
| 18. Dashboard | 30 routes; statistics computed from real rows | Homepage builder, uploads and processing, series, people, countries, representatives, notifications, announcements, feedback, reports and analytics with date filters |
| 19. Performance | Code splitting, lazy sections, image variants, output cache, measured page weights | Budgets kept through the redesign; measurements before and after every phase |
| 20. Languages | 30 languages, translated entities with fallback | The same for every new entity and text |
| 21. Editorial workflow | Draft, In review, Published, Archived; scheduling by date; rights and licence reference; age group | Approved, Scheduled and Unpublished states, review history, reviewers for religious content, ownership, sources, warnings, availability by country |
| 22. SEO | Titles, descriptions and no-index per page, set in the browser | Open Graph, canonical and alternate-language links, structured data, sitemaps from the API, previews for crawlers that do not run scripts |
| 23, 24. Database, API, tests | As described in the Phase 2 report | The same standards for everything new |

## 3. Decisions about the architecture

### 3.1 One playable unit

A video, a documentary, an audio recording or a lesson is a `ContentItem` today, and everything is built around it: the workflow, translations, favourites, the player, search, the home rows. It stays the one playable unit. A series does not get a second kind of video; an episode is a `ContentItem` with a season and a number. What is new sits around it:

- `Series` (title and description with translations, backdrop, poster, trailer, genre, country, original language, release year, production company, director, channel, tags, people, featured, workflow) and `Season` (number, title).
- `Collection`: an ordered, curated set of items of any kind with its own page; a home section can show a collection.
- `Tag` for free classification, next to the existing categories.
- `Person` with roles (scholar, reciter, teacher, presenter, guest), translations, country, languages and verification, linked to items, series and episodes with the role they have there. The existing author name stays and is shown where no person is linked.
- A country code on items, channels, podcasts, broadcasts, people and series.

Podcasts and courses keep their own structure; they appear in the new rails, the library and search through the same card and section interfaces.

### 3.2 Media: upload, processing, delivery

- **Upload.** An upload session is created first; the file then travels in parts. With local storage the parts go to the API; with object storage the browser sends them straight to the bucket with signed part addresses and the API never sees the bytes. A session can be resumed after an interruption, cancelled, and retried part by part. The dashboard shows percentage, size, speed and remaining time from what was actually sent.
- **Processing.** Jobs are rows in the database, taken by a worker with a lease, so that several workers never take the same job and a crashed job is retried. The worker runs inside the API process for a small installation and as a separate process of the same build on its own machine for a large one; nothing else changes between the two. It uses `ffprobe` for duration and resolution and `ffmpeg` for HLS in 360p, 480p, 720p, 1080p, and 2160p when the source has it, never larger than the source. It writes thumbnails, converts MKV, keeps extra audio tracks and subtitles as HLS renditions.
- **Statuses.** Draft, Uploading, Processing, Ready, Published, Failed, Archived. Ready is set only after the packaged stream has been read back and decoded.
- **Storage.** The existing storage interface grows by reading, multipart upload and deleting by prefix; the local and the S3 implementation both get them. Large files never pass through SQL Server, and in production not through the API either.
- **Delivery.** All addresses come from one public base address, so a CDN in front of the bucket needs a setting and no code.

### 3.3 The home page as data

- One list in the dashboard holds everything the home page shows: the hero, the built-in blocks that exist today, and sections.
- A section has a source (a rule with its parameters, a manual list, or a collection), a display style, a limit, a schedule, target countries and languages, and translated titles.
- A rule is added to the engine in the phase in which its data exists; there are no rules that return nothing by design. Phase B brings the rules that today's data supports (latest, most watched, trending, featured, by type, category, channel, language, age group, live now, upcoming, replays, podcasts, new episodes, favourites, followed channels, watch later). Phase C adds series and continue watching; Phase D countries, scholars and channels; Phase E recommendations.
- The API returns the hero and the first sections in one cached answer and the rest in pages as the visitor scrolls. Personal sections are requested separately and never cached for others. The server hides empty sections, shows an item only in the first section that has it, applies targeting and caps the number of sections.
- The sections the brief lists are offered as templates in the dashboard, each with its rule and its title in 30 languages. An existing installation keeps its current home page after the upgrade; nothing is added to it without the administrator.

### 3.4 Personal data of a member

Watch progress (position, duration, completed) per item and episode is the source of "continue watching" and of the history. Watch later, playlists, followed people and saved series follow the pattern of the Phase 2 favourites: unique indexes, limits, own data only. Recommendations are rules over this data (categories, channels, people and tags of what was watched, preferred languages and country, popularity), computed in SQL and cached per member; no model is called.

### 3.5 Notifications

Publishing an item, starting a broadcast or deciding an application creates an event; a worker turns events into notifications for the members who follow the source and allow that kind. In-app notifications work without any external service. E-mail and web push are senders behind an interface: off until SMTP settings or push keys are configured.

### 3.6 Countries and scoped permissions

Countries are rows (ISO 3166-1 code, continent, names in 30 languages from CLDR), not pages in code. A representative gets a role whose permissions apply only to the countries assigned to that person; every dashboard endpoint that a representative may reach checks the scope on the server. Application data stays in its own table and is never part of a public answer.

### 3.7 Search

The index is kept in ordinary tables, as the assistant's index is, so that it behaves the same on every SQL Server edition and in the SQLite test runs and does not depend on SQL Server's optional full-text component: one row per searchable item with normalised words (Arabic letters unified, diacritics removed) and prefixes for suggestions. It is updated when an item changes. Typo tolerance covers short queries by comparing letter groups; it is not a general spelling corrector.

### 3.8 Analytics

Views and watch time arrive with the player's progress reports. They are added up in memory and written in batches into daily rows per item, channel, country and language. The dashboard reads those rows with date filters. Every number is counted, none is estimated; a number that cannot be counted is not shown.

### 3.9 SEO with a single-page application

Titles, descriptions, Open Graph, canonical and alternate-language links and structured data are set per page. The API serves sitemaps. Crawlers that do not run scripts (most link previews) get nothing from a single-page application; for them the API can answer a path with a small page of metadata, which needs one rewrite rule at the host. That rule is documented and stays optional.

### 3.10 Scale

The design scales step by step without new moving parts: stateless API processes behind a load balancer (the comments already work that way), jobs and events in the database with leases, media on object storage behind a CDN, cached public answers. What it can carry is stated only for what is measured; this machine has two processor cores, so there will be no statement about millions of users.

## 4. Design system

The brand stays: dark green `#094b39`, deep green `#082d26`, gold `#c5a25b`, ivory and mist, the logo, Noto Sans and Noto Sans Arabic, light and dark themes driven by tokens. Added on top:

- **Cinematic surfaces.** The hero and detail pages of series use the deep green as a stage in both themes, with gradient overlays computed from tokens so that text keeps WCAG AA contrast on any image.
- **Type scale.** Display, headline, title, body, label, caption, each with a size and line height for Arabic and for Latin script; titles clamp to two lines, descriptions to three.
- **Spacing and shape.** One spacing scale, one radius scale (cards 12 px, chips full), two elevations.
- **Motion.** Three durations and one easing; hover lifts, carousel and rail movement. Everything stands still when the device asks for less motion.
- **Components.** Rail (snap, arrows, keyboard, right-to-left), the card family, skeletons that have the size of what they replace, badges (live, new, quality, language), progress bar, icon actions with accessible names, mega menu, bottom bar, announcement bar, empty and error states.
- **Rules.** Every component works in both directions and both themes, has a visible focus, a name for screen readers and no text inside it that is not a translation key.

The tokens and components are implemented with the first screens of Phase B, not as a separate library.

## 5. Navigation

| New entry | Leads to | Existing destinations kept inside it |
| --- | --- | --- |
| Home | `/` | |
| Discover | new discovery page | Watch, Listen, Events, Children, collections |
| Documentaries | documentaries and series | |
| Quran | Quran section | today's Quran shortcut |
| Islamic Knowledge | knowledge by topic | Sunnah, Academies, Learn, Library, Ask Us |
| Live | `/live` | |
| Podcasts | `/podcasts` | |
| Channels | `/stations` | |
| Countries | Explore Countries (Phase D) | |
| Scholars | directory (Phase D) | |
| My Library | personal library | Favourites, Following, My courses, My questions |

Search, language, country, notifications, the account menu, the assistant and the prayer bar keep their place in or under the header. On phones a bottom bar holds Home, Discover, Live, Library and More. An entry appears in the menu in the phase in which its page exists.

## 6. Phases

Each phase ends with: builds without warnings, unit and integration tests on SQLite and on SQL Server, the API check extended to the new endpoints, frontend tests, complete translations, browser checks of the new features against the real API, the regression of everything earlier, accessibility and contrast checks, page weights and Lighthouse before and after, both archives rebuilt from scratch and verified, and a report that separates tested, simulated, needs-configuration and untested.

### Phase B: home page, announcement, navigation, cards, home management

1. Design tokens, rail, card family, skeletons.
2. Announcement bar with dashboard management, dismissal, schedule; feedback form and dashboard page.
3. Watch later (needed by the hero and the cards).
4. Daily view counts per item (needed by "trending" and "popular this week").
5. Hero linked to real items, desktop and phone covers, on-demand preview, translations, targeting.
6. Section engine with the Phase B rules, display styles, targeting, limits, templates.
7. Homepage builder in the dashboard: one list, drag and drop with a keyboard alternative, editors with translations.
8. The new home page and the new navigation with mega menus and the phone bar.

### Phase C: media and series

1. Upload sessions, chunked and direct upload, the upload interface.
2. Job queue, worker, FFmpeg processing, thumbnails, statuses, subtitles, audio tracks.
3. Media library for video: preview, replace, publish, archive.
4. Collections, series, seasons, episodes; dashboard pages; detail pages.
5. The player with its own controls; watch progress, resume, next episode, continue watching.

### Phase D: countries, representatives, people, channels

1. Countries as data, country pages, Explore Countries, preferred country.
2. People directory with verification and follow.
3. Representatives: applications, review, profiles, scoped role, submitted content.
4. Channel pages and hierarchy management.

### Phase E: discovery and the member

1. Search index, suggestions, filters, results page.
2. Personal library: history, playlists, preferences.
3. Recommendations and the personal home sections.
4. Notifications with centre, preferences, e-mail and push senders.
5. Editorial workflow with review history and reviewers.
6. Quran, knowledge, Hajj and Umrah, children and family, Ramadan mode.

### Phase F: performance, SEO, final checks

1. Analytics tables and the dashboard reports.
2. SEO: metadata, structured data, sitemaps, crawler previews.
3. Performance pass with measurements.
4. Full regression, documentation, `appsettings.example.json` and `.env.example`, the final archives `FadaaIqraa-Backend-Final.zip` and `FadaaIqraa-Frontend-Final.zip` in `FadaaIqraa-Final-Delivery`.

## 7. What the owner has to provide, and when

Nothing is needed for Phase B.

| For | Needed | Cost | Without it |
| --- | --- | --- | --- |
| Video processing (C) | FFmpeg on the machine that runs the worker | free software; processing needs processor time, so a second machine is advisable once videos are uploaded regularly | uploads are stored and stay in "Processing" |
| Video storage (C) | An S3 bucket, or disk space on the server | by use | local folder, suitable for development and small libraries only |
| Fast delivery (C, F) | A CDN in front of the bucket (CloudFront) | by use | videos are served from the bucket or the server directly |
| E-mail notifications (E) | SMTP account | depends on provider | in-app notifications only |
| Push notifications (E) | A key pair generated once | free | in-app notifications only |
| Link previews (F) | One rewrite rule at the frontend host | free | previews show the general site card |

Each of these gets its settings, its instructions and a check that says clearly whether it is connected.

## 8. Limits stated in advance

- Content: the platform can hold and present everything the brief lists, but it does not come with films, lectures or recitations. Sections stay hidden until content exists.
- Quran data (surah names, numbers, verses) is taken from a published data set, not written by hand, and named in the documentation.
- Multiple audio languages and 4K depend on the uploaded files.
- Offline downloads are not built; the brief makes them conditional on authorisation.
- Real phones, Safari and Firefox, a CDN and large audiences cannot be tested here; they are listed as untested in every report until someone tests them.
