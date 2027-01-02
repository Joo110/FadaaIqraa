# FADAA IQRAA — Platform expansion, final delivery (Phases C to F): implementation report

Date: 2 January 2027; the checks ran on 1 and 2 January 2027 (UTC). Covers the pair `FadaaIqraa-Backend-Final.zip` and `FadaaIqraa-Frontend-Final.zip` in `FadaaIqraa-Final-Delivery`, which replace the Phase B delivery of 1 January. Use them as a pair.

The brief "Global Premium Platform Expansion" was built in six phases ([EXPANSION_PLAN.md](EXPANSION_PLAN.md)). Phases A and B were delivered before ([EXPANSION_PHASE_B_REPORT.md](EXPANSION_PHASE_B_REPORT.md)). This report covers the four that remained: **C** media and series, **D** countries, representatives, people and channels, **E** discovery and the member, **F** performance, search engines and the final checks. They were built one after the other inside the existing project, without a stop between them, as the brief for the remaining phases asked. Nothing was rebuilt; no page, endpoint, table or row of the Phase B delivery was removed, and every earlier API answer still carries the fields it carried before. The checklist of all six phases is [EXPANSION_PROGRESS.md](EXPANSION_PROGRESS.md).

**How to read this report.** Every statement about testing belongs to one of four groups, and the report keeps them apart:

- **Tested**: executed here on this source with the real parts: the API of this delivery (`FadaaIqraa.API`, Release build, Production settings) on SQL Server 2022, the production build of the frontend, a real browser (Google Chrome, headless, driven by Playwright), a real `ffmpeg`. The result was observed.
- **Simulated**: executed here, but with a stand-in for something that could not be the real thing. The stand-in is named.
- **Needs configuration**: works only after you set or provide something. What and where is said.
- **Not tested**: was not executed, with the reason.

Contents: 1 the short version · 2 what the first start of this version does · 3 the features · 4 files · 5 database · 6 API · 7 test results · 8 performance · 9 configuration and deployment · 10 limits · 11 defects found during verification, and fixed.

## 1. The short version

### 1.1 The six phases

| Phase | State | Closed by |
| --- | --- | --- |
| A. Inspection, plan, design system | Complete (delivered 1 January) | The plan and its checklist |
| B. Home page, announcement, navigation, cards, home management | Complete (delivered 1 January) | Phase B report |
| C. Media library, video upload, conversion, player, series | Complete, with three parts of the brief not built (below) | 21 browser steps with a real video file; unit, integration and API checks; the same API check against an S3 emulator |
| D. Countries, representatives, scholars and presenters, channels | Complete, with the optional world map not built | 19 browser steps; unit, integration and API checks |
| E. Search, personal library, recommendations, notifications, editorial workflow, Islamic content pages | Complete, with web push not built | 20 browser steps; unit, integration and API checks; an e-mail through a local mail server |
| F. Reports, search engines, performance, final checks, final archives | Complete | 10 browser steps; measurements against the Phase B delivery; the regression of every earlier delivery; every page in 30 languages; the upgrade of a Phase B database |

### 1.2 The brief, part by part

| Part of the brief | State | Not built, or different from the brief |
| --- | --- | --- |
| 6. Documentary and series system | Complete | No collections and no tags. Production company and director are not fields of their own; people are linked to a series as scholars, reciters, teachers, presenters or guests |
| 7. Direct video upload and processing | Complete | **The browser does not upload to the bucket directly**: the parts travel through the API, which writes them to the storage as they arrive. The conversion writes one audio track. Media statuses are those of the file (uploading, converting, ready, failed); draft, published and archived belong to the item that shows it |
| 8. Video player | Complete | An audio menu appears when a stream has several tracks; the platform's own conversion produces one. Picture in picture was not exercised in the headless browser |
| 9. Every country | Complete | No interactive world map (optional in the brief). No automatic suggestion of a country: the visitor chooses, and nothing asks for a location |
| 10. Global representatives | Complete | Supporting documents are links, not uploaded files. Representatives do not publish announcements themselves; the administration writes the announcement of a country. A representative's profile text is not translated |
| 11. Channels | Complete | No playlists of a channel. Podcasts and broadcasts are not tied to a channel, so a channel page does not list them |
| 12. Scholars and presenters | Complete | — |
| 13. Islamic content | Complete as pages that administrators compose | Nothing is filled in automatically: a themed page shows the sections an administrator gave it, and appears in the menu once it has one with items |
| 14. Search | Complete | Member playlists are private and are not searched. The index is a table in SQL Server read with pattern matching; it is not a search engine and nothing is claimed about its behaviour at a very large size |
| 15. Personal library and recommendations | Complete | No downloads |
| 16. Notifications | Complete on the site and by e-mail | **Web push was not built** |
| 17. Navigation and design | Complete | — |
| 18. Dashboard and analytics | Complete | Watch time and active members are counted from this version on |
| 19. Performance and scalability | Measured and reworked (section 8) | No load test. No distributed cache: the answer cache lives in each API process. Nothing here claims a number of simultaneous users |
| 20. Languages | Complete: every new text in 30 languages | The 28 translations other than Arabic and English are machine drafts. A representative's profile has no translations; one audio track |
| 21. Editorial workflow | Complete | "Scheduled" is a published item whose date is still ahead, and "unpublished" returns an item to draft: both work, neither is a stored status of its own. Availability by country is not enforced; an item carries its country of origin |
| 22. Search engines | Complete | Link previews need one optional rule at the web server (setup guide, 8.3) |
| 23. Database and API | Complete | — |

### 1.3 In numbers

Backend: 545 unit tests and 196 integration tests pass, the integration tests on SQLite and on SQL Server 2022; 0 warnings and 0 errors in Debug and Release. `verification/api-check.mjs`: 1,919 checks over all 390 endpoints of the OpenAPI document (272 before, 118 new) pass on a fresh SQL Server database, with no error line in the API's log; the same run passes with the media in an S3-compatible emulator. Frontend: 906 tests in 85 files pass; the type check is clean; 2,843 interface texts in each of the 30 languages (1,784 before), none missing. A real browser: the 70 steps written for these four phases pass, and so do 411 steps of the earlier deliveries on the final build. Every page of the site and the dashboard was opened in all 30 languages (5,280 loads). The contrast of every text was measured on 131 pages, and the automated accessibility rules were run on those pages and on 174 dialogs and states, in both themes. A database of the Phase B delivery with data was upgraded three ways without losing a row (section 5.3). Against the Phase B delivery in Lighthouse with the same sample data: the same scores on the desktop (98 to 100) and 0 to 2 points less on the phone preset (84 to 99); with the network and the processor really slowed, the first content of a page arrives 64 to 112 ms (3 to 5 %) later than in Phase B, which is the measured price of the new features on the first screen (section 8).

### 1.4 What was found by the final checks

The last round of checks did what it is for: it found defects in work that every earlier check had passed. They are listed in section 11 with their cause. The three that matter most: an upgrade script that stopped with an error when a database administrator would run it (the application's own upgrade worked); a measurement in the new menu that kept the processor of a slow phone busy for about a fifth of a second while every page was put on the screen; and a request log that had written nothing since the first delivery. All were corrected and checked again.

## 2. What the first start of this version does

Apply the four migrations first (section 5). They add tables and columns and drop nothing. At its first start on the upgraded database the API then adds rows of its own, once:

1. **249 countries** (ISO 3166-1), sixteen of them marked as featured. Later starts add only codes that are missing; what you change in the dashboard stays.
2. **Permissions and roles.** Ten permissions (countries, people, representatives, `content.review`, `notifications.send`). `SuperAdmin` holds every permission, so it receives all ten; `Admin` receives nine (not the one with which a representative submits content); `ContentManager` receives `countries.view`, `people.view` and `people.manage`. Two roles are added: `Representative`, which holds the single permission to submit content for assigned countries and sees nothing of the dashboard, and `Reviewer`, which may read content and approve it. Roles you created yourself are not touched.
3. **Settings**: autoplay of the next episode, approval before publishing (off), the Ramadan season (off) with its two dates.
4. **The search index** of what the database already holds. In the upgrade run of section 5.3 that was 687 entries for a small sample; a large catalogue takes correspondingly longer at that one start.
5. **Four sections of the home page**, each once and at its place in the recommended order: "Continue Watching", "Series and Programs", "Recommended for You", "From Your Country". Nothing you arranged is removed or switched off. Start the API that first time with `Seed__Home__ApplyRecommendedLayout=false` to keep the home page exactly as it is; in the upgrade run that start left all 70 earlier tables identical, row for row.

**Nobody is told about what was there before.** The migration marks every published item as already announced, so members who follow a channel are notified only about what is published after the upgrade. In the upgrade run a member followed a channel before the upgrade; no notification was written (section 5.3).

A second start adds nothing (checked in the same run).

## 3. The features

Labels of the interface are given in English; the Arabic ones are in the setup guide, section 5.6 to 5.9, which walks through each feature.

### 3.1 Upload and conversion (brief, section 7)

- **Upload.** In the media library a video is chosen or dropped and sent in parts (8 MiB by default). Each part is checked when it arrives; a damaged part is refused and sent again. The row shows the share sent, the speed and the time left; an upload can be paused, cancelled and retried, and an interrupted one continues with the parts that are missing, also after the page was closed (choose the same file again within 48 hours). Several files queue. The API writes each part to the storage as it arrives: to the local folder by offset, to S3 as a multipart upload. A file never passes through memory or the database.
- **What a file is** is decided by its first bytes, not by its name: MP4, MOV, WebM and MKV are accepted as video; a file that only calls itself a video is refused with a reason.
- **Conversion** runs as a background job with `ffmpeg`: an HLS stream in every size among 240p, 360p, 480p, 720p, 1080p, 1440p and 2160p that is not larger than the original nor than the configured limit (1080p unless raised), a poster and eight stills. The upload answers at once and other requests are not held up. A video is **ready only after its stream was read back from the storage**; an item that uses it cannot be published before. A failed conversion says why and can be started again; converting again keeps the old stream playing until the new one is in place.
- **The library** shows the state of every video without a reload, plays the stream, lets the poster be chosen among the stills, takes subtitle files (WebVTT or SubRip, one per language, stored as WebVTT), and refuses to delete a video that an item uses.
- **Jobs.** A table of jobs with attempts, a pause between them, and a lease: a job whose worker disappeared is taken over when the lease runs out. The worker is part of the API process and is switched per instance.
- Posters, backdrops and thumbnails are images of the media library, as before; a trailer is a link.

### 3.2 Series (brief, section 6)

Series, documentaries and programmes with seasons and episodes. In the dashboard: create and edit with a poster, a wide picture, a trailer, a section, a country, the original language, a release year, an age group, people, translations of title and description, featured; seasons; episodes taken from existing videos or created for the series; their order; draft, published, archived. On the site: a list with search and kinds, and a page per series with the wide picture, the details, the trailer in a dialog, "watch the first episode" or "continue" for a member who started, the season selector, the episodes with picture, description and length, similar series, a favourite button for the series and a watch-later button on each episode. A saved series appears in the library. A section of the home page shows series, and the personal section "Continue Watching" shows episodes in progress.

### 3.3 Player and watch progress (brief, section 8)

The platform's own controls on top of the browser's video element and `hls.js`: play and pause, seek, skip ten seconds, volume and mute, speed, the size of the stream (automatic, with the size that is playing shown, or chosen), subtitles that are off until chosen, an audio menu when the stream has several tracks, a wide view, full screen, picture in picture where the browser offers it, keyboard keys, and on a phone a tap for the controls and two taps to skip. A member's position is saved while watching; the item opens where it was left, with the beginning one press away; the next episode is announced at the end with a countdown that can be cancelled; autoplay can be switched off by the viewer in the player, and its default is a setting of the platform. "Continue watching" is a section of the home page and of the library; the history lists what was watched and can be cleared item by item or whole. The live player of the earlier deliveries, with its comments, viewer count and return to the live position, was not replaced; the multi-camera studio is as it was.

### 3.4 Countries (brief, section 9)

Countries are data: a code, names, a continent, a cover, an introduction and an announcement with translations, active and featured. The Explore page lists them with their flags (served by the site itself), a search, continents, featured ones first, and a count of what each has. A country page shows the introduction, the announcement, and what carries that country: channels, content, series, podcasts, broadcasts, scholars, representatives, academies. Content, series, podcasts, broadcasts, academies and channels have a country field in their forms. A visitor chooses a preferred country on any country page; it is kept in that browser only and sent with the requests that use it; it adds the section "From Your Country" to the home page and a weight to recommendations, and it offers its cities in the prayer settings. Names follow the language of the interface. Addresses are `/countries/<name or code>`.

### 3.5 Representatives (brief, section 10)

A public page "Fadaa Iqraa Global Representatives" with search and a country filter, and a profile per representative: photo, countries, city, role, biography, languages, expertise, responsibilities, published content, a contact only when approved, the badge. A member applies with the fields of the brief; the application is private and never part of a public profile. In the dashboard an administrator reads an application, marks it under review, rejects it with a reason or approves it with countries and a role title; a representative can be suspended and reinstated, or appointed directly. The statuses are pending, under review, approved, rejected, suspended. An approved member receives the role `Representative`: one permission, no dashboard. In a workspace of their own they write items for their assigned countries only (another country is refused by the API) and send them for review; an administrator publishes them from the content pages, where a filter lists what representatives sent and by whom.

### 3.6 Channels (brief, section 11)

A channel page now carries the verified mark (set by an administrator), the country, an About part with the figures and links, its subchannels, its series, its content in sections and related channels. Followers, the follow button, the cover and the hierarchy of main channels and subchannels are from the earlier deliveries.

### 3.7 Scholars and presenters (brief, section 12)

A directory of scholars, reciters, teachers, presenters and guests with search, filters by kind, country and language, and sorting. A profile has a photo, a biography, a country, languages, a specialisation, translations, and the work linked to the person: content, series, podcasts. People are named on an item, a series or a podcast in its form and shown on its page in the chosen order. A member follows a person and finds them in the library. **Verified** is set only by someone with the permission `people.verify`; a new profile is never verified by itself.

### 3.8 Islamic content pages (brief, section 13)

Five themed pages share the section engine of the home page: Quran, Islamic knowledge, Hajj and Umrah, children and family, Ramadan. An administrator composes each one in the home builder, with the same rules, card styles, filters and schedule as the home page. A page is reachable and appears in the menu once it has a section with items, and not before. The **Quran page** also opens once any published item names a surah: it lists the 114 surahs with the number of items for each (names from the package `quran-meta`), searches them, and a surah page lists its items. The **Ramadan season** is a switch and two dates in the settings: while it is on, the sections of the Ramadan page lead the home page under a band that names the season. Items carry an age group, and the family page shows what an administrator put there.

### 3.9 Search (brief, section 14)

One index table holds a normalised line per item and language (the forms of alef, of ya and alef maqsura, of ta marbuta and heh and of kaf are folded; diacritics and tatweel are dropped; Arabic and Persian digits become Latin ones; Latin accents are dropped). It is kept up to date when a text changes and can be rebuilt from the dashboard. The search looks through content, channels, courses, questions, podcasts, episodes, series, people, countries, representatives, sections and broadcasts, with every word in any order. The results page has filters for kind, section, country, language, person, channel, length, date, live or recorded, and quality, a sort order, counts per kind, the words marked in the results, pages, and an empty state. A misspelled word of four letters or more is corrected against the titles of the index, the page says so, and the original spelling can still be searched. The header suggests pages while typing (a quarter of a second after the last key, so a request is not sent per key), keeps recent searches in the browser only, and shows searches that were made at least twice in the last seven days. The catalogue is never loaded into the browser.

### 3.10 Personal library and recommendations (brief, section 15)

"My Library" is one page with a shelf for each list and its count: continue watching, watch later, favourites, history, followed channels, followed scholars, saved series, playlists. Playlists are private: create, rename, delete, add and remove items, change their order (50 playlists of 500 items each at most). Preferences hold the languages and sections recommendations should prefer, whether history may be used, and the notifications a member wants. **Recommendations are rules, not a model**: followed scholar, followed channel, a series in progress, chosen sections and languages, history, country, popularity; every recommended item says which rule chose it, and no AI call is made. They appear on a page of their own and as a section of the home page.

### 3.11 Notifications (brief, section 16)

A bell in the header with the unread count and the latest entries; a notification page with a filter for unread ones, mark as read, mark all as read, delete. Events: new content of a followed channel, a followed person or a saved series; a broadcast that goes on air (for members who asked for all of them) ; a reminder a member set on an upcoming broadcast; a decision on a representative's application; an announcement an administrator sends to all members from the dashboard. Each kind can be switched off in the preferences, and only what is published after a member started following is announced. Delivery runs in the background worker in batches. **E-mail** is an additional way: off until the server is configured, and sent only to members who chose it. **Web push was not built.**

### 3.12 Navigation and design (brief, section 17)

The menu has ten entries; "Around the world" opens the countries, the scholars and the representatives. The row stays on one line in every language: what does not fit moves behind "More", in an agreed order, and the personal library always stays. The account menu and the bottom bar of a phone lead to the library. The themed pages join the menu when they are active. The new pages use the design system of Phase B: the same cards, rails, skeletons, empty and error states, both themes, right-to-left and left-to-right.

### 3.13 Dashboard and reports (brief, section 18)

New dashboard pages: series with their seasons and episodes, countries, scholars and presenters, representatives and their applications, editorial review, notifications, reports; the media library gained the video tab, the upload tray and the processing states; the home builder gained a tab per themed page; the settings gained the groups for the player, the editorial workflow and the seasons, and a button to rebuild the search index. **Reports** show, for a period you choose (presets or two dates, a year at most): members, active members, new registrations per day, videos, documentaries, channels, series, podcasts, views in all and in the period per day, watch time, broadcasts on air and their viewers, the most viewed items with their watch time, the most followed channels, countries and languages by content, members and views, uploads and conversions (ready, converting, failed, open uploads, waiting and failed jobs), and the applications of representatives by status. Every figure is a query on the database; nothing is invented. A chart has a table of the same figures for screen readers and keyboards.

### 3.14 Editorial workflow (brief, section 21)

An item is a draft, under review, approved, published or archived. Publishing with a date in the future schedules it: it is listed as scheduled and visitors see it from that date. Unpublishing returns it to draft. With the setting "Require a reviewer's approval before publishing" on, an item is published only after someone with `content.review` approved it; a reviewer approves or asks for changes with a note. Every step is written to the history of the item with who did it and when, and the review page of the dashboard lists what waits. An item carries a source with a link, a content warning, references, a surah, an age group, a rights type with a licence reference, a language and a country of origin; the public page shows the warning, the source, the references and the surah.

### 3.15 Search engines (brief, section 22)

Every public page sets its title and description, a canonical address, one alternate link per language (`?lang=<code>`, which opens the page in that language), Open Graph and Twitter tags with the picture of the item, and structured data for what it is (video, audio, article, series, person, question, the site itself with its search). Personal pages, the dashboard and search results are marked `noindex`. The API writes the sitemaps (`/api/v1/seo/sitemap.xml` and one file per kind, 5,000 addresses each), and the build writes a `robots.txt` that names them. For programs that draw link previews without running scripts the API writes a page of tags for any address (setup guide, 8.3).

### 3.16 Languages (brief, section 20)

1,059 interface texts were added and exist in all 30 languages; no text of a reusable component is written into it. Arabic and English were written by hand, the other 28 are machine drafts that follow the wording of the earlier ones and should be reviewed by native speakers. Content has translations where it had them before and gained them for series, people and countries; when a translation is missing, the fallback order of the platform applies. Subtitles are per language. Dates and numbers follow the language. Religious content is not translated by the platform.

### 3.17 Health and logging (brief, section 19)

`GET /health/live` and `GET /health/ready` tell a load balancer or a monitor whether the process answers and whether it reaches the database. A request that ends with a server error is always logged with its path, status and duration; `RequestLog__Enabled=true` logs every request.

## 4. Files

The work is inside the two existing projects. In the backend, 93 source files were added (493 C# files now, 400 in the Phase B delivery): 14 in the domain, 33 in the application layer, 15 in the infrastructure, 16 in the API, 15 in the tests. In the frontend, 130 (513 TypeScript files now, 383 before), 24 of them test files (85 now).

| Where | New |
| --- | --- |
| `FadaaIqraa.Domain` | Entities for upload sessions and parts, background jobs, subtitle tracks, series and seasons, watch progress, countries, people, representatives and applications, the search index, playlists, member preferences, notifications, reminders, review entries, active days; their enumerations |
| `FadaaIqraa.Application/Features` | New folders `Jobs`, `SeriesCatalog`, `Countries`, `People`, `Representatives`, `Recommendations`, `Notifications`, `Analytics`, `Seo`; in `Media` the upload service, the processing job, subtitles; in `Library` the watch service, playlists and preferences; in `Search` the normaliser, the index and the matching; in `HomeLayout` the themed pages and the personal sections; in `Content` the review steps and the link to a video of the library |
| `FadaaIqraa.Infrastructure` | `Media/FfmpegVideoProcessor`, the part store for the local folder and for S3, the SMTP sender, four migrations, the seeding of countries, roles, settings and sections |
| `FadaaIqraa.API` | Thirteen controllers (uploads; series, countries, people and representatives, each for the site and for the dashboard; editorial; discovery; the member; the search engine pages), the job worker, the member activity middleware, the health check |
| `tests` | `UploadServiceTests`, `VideoProcessingTests`, `SeriesAndWatchTests`, `DirectoryTests`, `DiscoveryTests`, `AnalyticsTests`, `SeoDocumentTests`; integration tests `ExpansionMediaTests`, `ExpansionDirectoryTests`, `ExpansionDiscoveryTests`, `ExpansionFinalTests`, `ClosedConnectionTests` |
| `verification/api-check.mjs` | Four groups of checks for the four phases: 3,877 lines now, 2,448 before |
| `database` | `migrations-idempotent.sql` regenerated; `upgrade-to-expansion-final.sql` new |
| `FadaaIqraa.API/appsettings.example.json`, `.env.example` | Every setting with a placeholder where a value of yours belongs |
| Frontend `src/modules` | New modules `series`, `countries`, `people`, `representatives`, `member`, `notifications`, `hubs`; in `mediaLibrary` the upload manager and tray and the video details; in `search` the results page with its filters and the header suggestions; in `dashboard` the reports page; in `content` the workflow panel and the editorial page |
| Frontend `src/shared` | The player (`components/media/PremiumPlayer.tsx`, `playerEngine.ts`), the search engine tags (`seo/`), the language and country fields |
| Frontend `src/i18n/locales` | Three new groups of texts (`directory`, `member`, `hubs`) in 30 languages; 1,059 new texts per language |
| Frontend `public/flags` | The flags of the countries, from the package `flag-icons` (MIT licence) |
| `docs` | This report; the setup guide, the features list, the progress checklist and the performance report brought up to date |

No code comment was added to the backend source, as the first brief asked. The only comment lines in files newer than that brief are the five marker lines the EF Core tool writes into each pair of migration files (`// <auto-generated />`, `/// <inheritdoc />`), as in the migrations the project had before.

## 5. Database

### 5.1 Four migrations that add

| Migration | Tables | Columns |
| --- | --- | --- |
| `20270101120306_AddExpansionPhaseC` | `UploadSessions`, `UploadParts`, `BackgroundJobs`, `MediaTextTracks`, `Series`, `Seasons`, `SeriesTranslations`, `WatchProgress` | Seven on `MediaAssets` (processing state, progress and error, stream, poster, stills, renditions), four on `ContentItems` (video of the library, series, season, episode number) |
| `20270101143036_AddExpansionPhaseD` | `Countries`, `CountryTranslations`, `People`, `PersonTranslations`, `ContentPeople`, `SeriesPeople`, `PodcastPeople`, `PersonFollows`, `RepresentativeApplications`, `Representatives`, `RepresentativeCountries` | `CountryCode` on `ContentItems`, `Stations`, `Series`, `Podcasts`, `LiveBroadcasts`, `Academies`; `RepresentativeId` on `ContentItems`; `IsVerified` on `Stations` |
| `20270101171253_AddExpansionPhaseE` | `SearchEntries`, `SearchTermDaily`, `Playlists`, `PlaylistItems`, `MemberPreferences`, `MemberInterests`, `Notifications`, `BroadcastReminders`, `ContentReviewEntries` | `Page` on `HomeRows`; `AnnouncedAt`, `SourceName`, `SourceUrl`, `ContentWarning`, `References`, `SurahNumber` on `ContentItems` |
| `20270101190901_AddExpansionPhaseF` | `MemberActiveDays` | `WatchSeconds` on `ContentDailyViews` |

29 tables and 27 columns; no table, column or row is dropped or rewritten. New columns have a default (a media file is "not a converted video", a row of the home page belongs to the page `home`, a daily view row counts 0 seconds). One statement fills a new column from existing ones: `AnnouncedAt` of every published item becomes its publication date. The complete schema on SQL Server 2022 is 99 tables, 1,069 columns, 134 foreign keys and 233 indexes besides the primary keys (70, 763, 94 and 162 in the Phase B delivery). `dotnet ef migrations has-pending-model-changes` reports none.

### 5.2 Scripts

`database/migrations-idempotent.sql` holds all fourteen migrations; `database/upgrade-to-expansion-final.sql` holds the last four, for a database of the Phase B delivery. Both were run with `sqlcmd` on SQL Server 2022 and the result was compared, line for line of a schema listing (1,556 lines), with the database that `dotnet ef database update` creates:

| Start | Scripts run | Result |
| --- | --- | --- |
| Empty database | `migrations-idempotent.sql`, twice | Identical both times |
| The first delivery (MVP schema) | The six upgrade scripts in order, each twice | Identical |
| The delivery of 28 December | The five later scripts | Identical |
| Phase 1 | The four later scripts | Identical |
| Podcasts and live, with rows | The last three, and `upgrade-to-phase-2.sql` also as one batch | Identical; the rows kept |
| Phase 2, with a home page | The last two, and the Phase B script also as one batch | Identical; the home page kept |
| **Phase B, with content** | `upgrade-to-expansion-final.sql`, twice; and on another copy with its `GO` lines removed (one batch), twice | Identical; a published item got its publication date as `AnnouncedAt`, a draft none; a second run changed nothing |

Seventeen comparisons, all identical. The first version of the new script did not pass this check: see section 11.

### 5.3 Upgrade of a Phase B database with data

**Tested.** The backend of the Phase B delivery was built from its archive and started on an empty SQL Server database, and the sample data of every earlier delivery was created through its own API (70 tables, 763 columns, 1,193 rows). A member then did what members do: a favourite, a watch-later item, following a channel, feedback, views. That database was copied three times (backup and restore) and each copy was upgraded in another way:

| Way | What was done |
| --- | --- |
| 1 | The API of this delivery applied the four migrations when it started |
| 2 | `upgrade-to-expansion-final.sql` with `sqlcmd`, twice; then the API of this delivery with migrations at start switched off |
| 3 | As 1, with `Seed__Home__ApplyRecommendedLayout=false` |

| Check | Ways 1 and 2 | Way 3 |
| --- | --- | --- |
| Migrations recorded | 14, the last one `AddExpansionPhaseF` | The same |
| Every row of the 70 earlier tables, compared column by column with the untouched original | Two tables differ: the order numbers and stamps of the lines of the home page, which make room for the new sections. Without those columns: no table differs | **No table differs** |
| Tables with fewer rows than before | None | None |
| Sections of the home page | The 20 earlier ones unchanged and in their order; four added | Unchanged; none added |
| Countries | 249 | 249 |
| Published items not yet marked as announced | 0 | 0 |
| Published items in the search index | All 24 | All |
| Earlier media files that got a processing state | 0 | 0 |
| New roles | `Representative`, `Reviewer` | The same |
| A second start | Adds nothing to the home page | The same |
| The API after the upgrade (27 checks: sign-in of the earlier administrator and member, home, search of an earlier title, countries, series, media library, roles and permissions, reports, library, favourites, sitemap, health) | 27 of 27 | 27 of 27 |
| Notifications written to the member who followed a channel before the upgrade, after the worker ran for over a minute | 0 | 0 |
| Error lines in the API log | 0 | 0 |

The schema after way 2 and the schema after way 1 are identical (1,582 lines of the listing). All 44 comparisons of the run hold. The test databases were dropped afterwards.

**Not tested:** the upgrade of your own production database. Restore a copy under another name and run step 4 of the setup guide, section 3, before you touch the real one.

## 6. API

118 endpoints were added (390 in the OpenAPI document; 272 in the Phase B delivery). No earlier endpoint was removed or changed in a way an existing client would notice: answers gained fields and kept the ones they had, and the regression suites of the earlier deliveries pass against this API (section 7.5).

| Area | Endpoints (under `/api/v1`) |
| --- | --- |
| Upload of large files (`media.manage`) | `POST`/`GET /admin/uploads`, `GET`/`DELETE /admin/uploads/{id}`, `PUT /admin/uploads/{id}/parts/{number}`, `POST /admin/uploads/{id}/complete` |
| Video files (`media.manage`) | `GET /admin/media/processing`, `POST /admin/media/{id}/reprocess`, `PUT /admin/media/{id}/poster`, `POST`/`DELETE /admin/media/{id}/tracks[/{trackId}]` |
| Series | Public `GET /series`, `GET /series/{slug}`; dashboard `/admin/series` with create, read, update, delete, publish, unpublish, archive, restore, seasons, order, episodes (15) |
| Watching | `PUT`/`GET /me/progress/{contentItemId}`, `GET /me/series/{seriesId}/progress`, `GET /me/continue-watching`, `GET`/`DELETE /me/history`, `DELETE /me/history/{contentItemId}`, `POST /content/{id}/watch-time` |
| Countries | Public `GET /countries`, `GET /countries/{slug or code}`; dashboard `/admin/countries` (5) |
| People | Public `GET /people`, `GET /people/{slug}`; follow `GET /me/people`, `PUT`/`DELETE /me/people/{personId}`; dashboard `/admin/people` with verify and unverify (7) |
| Representatives | Public `GET /representatives`, `GET /representatives/{slug}`; member `GET /me/representative`, `POST`/`DELETE /me/representative/application`, `/me/representative/submissions` with submit and withdraw (7); dashboard `/admin/representatives` and `/admin/representatives/applications` with review, reject, approve, suspend, reinstate (12) |
| Search and discovery | `GET /search` (filters, counts, correction), `GET /search/suggest`, `GET /search/trending`, `GET /hubs`, `GET /hubs/{key}`, `GET /quran/surahs`, `GET /home/country-sections`; dashboard `POST /admin/search/rebuild` |
| The member | `GET /me/library`, `/me/playlists` (8), `GET /me/preferences`, `PUT /me/preferences/recommendations`, `PUT /me/preferences/notifications`, `GET /me/recommendations`, `GET /me/home/sections` |
| Notifications | `GET /me/notifications`, `GET /me/notifications/summary`, `POST /me/notifications/{id}/read`, `POST /me/notifications/read-all`, `DELETE /me/notifications/{id}`, `DELETE /me/notifications/read`, `GET /me/reminders`, `PUT`/`DELETE /me/reminders/{broadcastId}`; dashboard `GET /admin/notifications/status`, `POST /admin/notifications/announcements` |
| Editorial | `POST /admin/content/{id}/approve`, `POST /admin/content/{id}/request-changes`, `GET /admin/content/{id}/history`, `GET /admin/editorial/summary` |
| Reports | `GET /admin/dashboard/analytics?from=&to=` |
| Search engines | `GET /seo/sitemap.xml`, `GET /seo/sitemaps/{name}.xml`, `GET /seo/preview?path=&lang=` |
| Outside `/api` | `GET /health/live`, `GET /health/ready` |

Every new endpoint validates its input, returns the common answer shape, pages its lists, and is closed by a permission where it belongs to the dashboard; a representative's submissions are checked against the countries assigned to them. Internal exception details are not part of any answer. Changes made in the dashboard (series, countries, people, representatives, review steps, announcements, video files) are written to the activity log, as the earlier ones are. That the two archives fit each other was checked mechanically: the calls of the frontend were taken from its source and compared with the OpenAPI document of the running API, and every one of them exists there: 319 written as fixed paths, and 44 whose last part is chosen at run time (`publish`, `archive`, `verify` and the like), each of which was written out and checked. The frontend calls 363 of the 390 endpoints through its HTTP client and two more with `fetch` (the assistant's stream and the watch time). Of the other 25, three are the files of a live stream that the player fetches, three are the sitemaps and the preview page for crawlers, and 19 are offered by the API without a use in this frontend (single records behind dashboard lists, older catalogue lists, the list of themed pages, the move of the storage)

## 7. Test results

### 7.1 Where the checks ran

One Linux machine with two processor cores and 8 GB of memory, without a camera, a phone or a screen: .NET SDK 9.0.118, SQL Server 2022 in a container, Node 22, Google Chrome (headless) driven by Playwright, `ffmpeg` 6.1.1, nginx 1.25 in a container, an S3-compatible emulator (moto). The API ran as it does in production (`FadaaIqraa.API`, Release build, Production settings, its own fresh database for every group of checks). The frontend was its production build, served as static files. Nothing was deployed anywhere and no outside service was called.

### 7.2 Tested

| What | How | Result |
| --- | --- | --- |
| Backend builds | `dotnet build` of the solution, Debug and Release | 0 warnings, 0 errors |
| Backend unit tests | `dotnet test tests/FadaaIqraa.UnitTests` | 545 passed (349 in the Phase B delivery). The conversion tests run a real `ffmpeg` |
| Backend integration tests | The API in process, once on SQLite and once on SQL Server 2022 (every test class on a database of its own with the fourteen migrations) | 196 passed on each (170 before) |
| The API, endpoint by endpoint | `verification/api-check.mjs` over HTTP on a fresh SQL Server database: it uploads a small video in parts and waits for its conversion, builds a series, walks through an application of a representative, searches, reads notifications the worker delivered, reads the reports and the sitemaps | 1,919 checks passed, 0 failed; 390 of 390 endpoints called; no error line in the API log |
| The same with the media in a bucket | The same script with `Media:Provider=S3` against the emulator | 1,920 checks passed, 0 failed, all 390 endpoints called. The streams of the converted video, the pictures in their sizes, the audio file and the subtitles went into the bucket (57 objects written) and were read back from it; at the end nothing was left in the bucket or in the local folder, and the API's log held no error line |
| Frontend unit and component tests | `npm test` (Vitest) | 906 passed in 85 files (704 in 61 before) |
| Frontend build | `npm run build` (type check, then the production build) and `npm run i18n:check` | Clean; "Translation files are consistent"; 30 languages at 100 % |
| Phase C in a browser | `pc-media`, 21 steps with a real video file sent in parts: progress, pause and continue, conversion, poster, subtitles, a refused file, an item with a library video, a series, the player (sizes, speed, subtitles, keyboard), resume, next episode, history, a phone, English | 21 of 21 passed in each of five runs. One run of the main round left one error line in the API's log (section 11, item 10); the three runs on the corrected backend left none |
| Phase D in a browser | `pd-directory`, 19 steps: countries, a chosen country, a country page, names per language, the directory, follow, an application from start to a published submission, suspension, the dashboard pages, the menu in every language | 19 of 19 passed in two runs on fresh databases after the main round; no error line in the API's log. In the main round step D3.2 had failed: it read a row of the list in the instant after clicking the other tab and got the row of the tab it was leaving. The step now waits for the tab; the row it then reads showed the right status at once in both runs |
| Phase E in a browser | `pe-discovery`, 20 steps: suggestions, results and filters, a corrected word, recent searches, playlists, the library, preferences, recommendations with their reasons, an announcement and the bell, reminders, approval before publishing, the Quran page, a themed page, the Ramadan season, a phone | 20 of 20 passed; no error line in the API's log |
| Phase F in a browser | `pf-final`, 10 steps: the seconds really played are reported and counted, the reports and their periods, who may see them, the tags of a page, `?lang=`, `noindex`, `robots.txt` and the sitemaps, the preview page | 10 of 10 passed; no error line in the API's log |
| E-mail | A local mail server that accepts a message; the API configured for it; one member asks for e-mail, another does not; an announcement is sent | 4 of 4 checks passed: both members have the notification on the site, and exactly one e-mail left the platform, to the member who asked for it, as plain text in UTF-8 from the configured sender |
| Link previews through a web server | nginx 1.25 with the rule of the setup guide in front of the built site and the API: a browser, seven preview programs, two search engines, an Arabic address, `?lang=`, a missing page, a private page, files | 6 of 6 checks passed |
| Health addresses | In the API check and an integration test: live and ready answer `Healthy` without a sign-in, another method is refused. By hand on the real API: the database taken offline while the API runs | Live and ready answer `Healthy`. With the database taken offline, `/health/ready` answered 503 `Unhealthy` within 40 ms while `/health/live` stayed `Healthy` and cached public reads were still answered; two seconds after the database was back it answered `Healthy` again. While the database is away every probe and every background worker writes an error line |
| Request log | By hand on the real API: off, no line per request; `RequestLog__Enabled=true`, one line per request with path, status and duration, none for the health addresses and none with a query | As described |
| The two archives | Each extracted into an empty folder. Backend: restored from nuget.org, built in both configurations, unit and integration tests (SQLite and SQL Server), the migration tool and the SQL scripts, the API check on SQLite and on SQL Server. Frontend: `npm ci`, translation check, type check, build, tests | Every step passed. Backend: 155 packages restored from nuget.org alone; 0 warnings and 0 errors in both configurations; 545 unit and 196 integration tests, the latter also on SQL Server; 14 migrations, no pending model change, the shipped script equal to a regenerated one; the migration tool and the script produce the same 99 tables with 1,069 columns; the API check passes on SQLite (1,924 checks) and on SQL Server (1,922 checks) over all 390 endpoints, with no error line in the API's log. Frontend: 180 packages, no audit finding, 906 tests in 85 files |
| Known vulnerabilities in the packages | `dotnet list package --vulnerable --include-transitive` over the seven projects of the backend; `npm audit` in the frontend | None reported on 2 January 2027 |
| SQL scripts | Section 5.2 | 17 of 17 comparisons identical |
| Upgrade of a Phase B database | Section 5.3 | All 44 comparisons hold: no row lost, none changed besides the order numbers of the home page, a second start changes nothing, the script runs twice |

### 7.3 Simulated

| What | Stand-in | What that leaves open |
| --- | --- | --- |
| S3 | The emulator moto | AWS S3 itself, a CDN in front of it, and the CORS rule of a real bucket |
| E-mail | A mail server on the same machine that takes a message without encryption and without sign-in | STARTTLS and sign-in to a real mail service, delivery, spam filtering |
| The assistant and provider sign-in (earlier deliveries, in the regression) | A stand-in model and a stand-in identity provider, as in the Phase 2 report | As stated there |
| A slow phone | Lighthouse's phone preset, and Chrome with the network and the processor really slowed (section 8) | Real phones on real networks |
| Sample content | Items, pictures and a short video made for the checks | Your catalogue: its size, its pictures, its videos |

### 7.4 Needs configuration, and not tested

- **A real mail service** (`Email__*`): not tested; see 7.3.
- **A real bucket and CDN**: not tested; see 7.3. The bucket needs a CORS rule for the player (setup guide, section 8).
- **Web push**: not built.
- **Two worker instances at once**: not tried. One job is claimed by one statement, and a job whose worker disappeared is taken over after its lease; that part is tested in one process.
- **A 4K original**: the sample video is small. The 1440p and 2160p renditions are produced by the same code path as the others and were not exercised with a real 4K file.
- **Large catalogues and many users**: no load test was run. The response times of section 8.4 are from one small machine with sample data. Nothing here says how many simultaneous users the platform serves.
- **Browsers other than Chrome, real phones, screen readers**: not tested, as in every earlier delivery.
- **Picture in picture**: offered where the browser has it; not exercised in the headless browser.
- **The 28 machine-drafted translations**: checked for completeness and for fitting their place in every page (section 7.6), not for their wording.

### 7.5 Regression: what the platform did before

The suites of the earlier deliveries were run again on the final build against the final API:

| Suite | Steps | Result |
| --- | --- | --- |
| The flows of the first deliveries (sign-in, content, channels, academies, questions, dashboard) | 63 and 111 | 63 and 111 passed |
| Media library, channels, home, session renewal, early requests, sessions in several tabs, Phase 1 | 29, 12, 12, 7, 15, 9, 4, 14, 17 | All passed: 29, 12, 12, 7, 15, 9, 4, 14, 17 |
| Phase 2: library, provider sign-in, live comments, prayer bar, assistant | 8, 11, 15, 11, 14 | All passed: 8, 11, 15, 11, 14 |
| Live studio and broadcasts | 35 | 35 passed; a broadcast sent from the studio page was received and played by a separate viewer (with Chrome's synthetic camera, as in the earlier reports) |
| Phase B: home page, announcement, menu, builder | 24 | 24 passed |

All 411 steps passed, and the API's log held no error line after any of these suites. Four of them belong to two runners and so ran twice in this round (the flows of the first deliveries, the management of the home page, the assistant, the Phase B suite), with the same result both times. In the live suite a broadcast sent from the studio page was received and played by a separate viewer, with Chrome's synthetic camera as in the earlier reports.

These suites, the sweep of 7.6 and the measurements of section 8 ran on the delivered frontend build. The backend received one more correction after that round (section 11, item 10): it concerns a line in the log for a client that has already gone, a path that no answer to a waiting client passes through. After it the backend tests, the API check over all endpoints, the S3 run, the upgrade of section 5.3 and the Phase C suite were run again; the other browser suites were not.

### 7.6 Every page, in every language; accessibility

**Every page, in every language.** The built site was opened page by page against the API of this delivery on SQL Server, with the sample data of every phase: 65 pages of the public site, 16 of a signed-in member, 50 of the dashboard and the workspace of a representative, 132 in all. They were opened at 1440 px in the light theme in each of the 30 languages (3,960 loads), at 768 px in the light theme in Arabic, Turkish, Russian, Persian and Chinese (660 loads), and at 390 px in the dark theme in Arabic, English, Urdu, German and Japanese (660 loads): 5,280 loads. For every load the check looks for a request to the API that fails, an error or a warning in the browser's console, a file that does not arrive, a text that is a key instead of a sentence, a page wider than its screen, a missing main heading, an error notice, and a page with hardly any text.

Result: no failed request, no error or warning in a console, no file that did not arrive, no page wider than its screen and no missing heading in any of the 5,280 loads, and no error line in the API's log. The one report of untranslated keys was not one, as the next paragraph explains.

The check reported one thing that is not a defect of the site: on the activity log of the dashboard it took the names of three settings (`season.ramadan.enabled` and two more) for untranslated keys. They are names, written by the server into the entry that records a change of settings (section 10 says in which language such entries are written). The check was taught that, and the page was opened again in the 20 languages in which it had been reported, without a finding.

**Contrast.** The colour of every text was measured against what is behind it on 131 pages (65 of the public site, 16 of a member, 50 of the dashboard), in the light and in the dark theme, in Arabic; the threshold is 4.5 to 1, and 3 to 1 for large text. The first pass found one failure: a found word inside a summary on the search page in the dark theme (section 11, item 9). After its correction the whole pass was repeated on the delivered build: none of the 262 combinations of page and theme has a text below the threshold.

**Automated rules.** axe-core with the rules of WCAG 2.0 A and AA and 2.1 AA on the same 131 pages in both themes: no violation. What a page does not show by itself was opened and checked in both themes as well: 174 dialogs, menus, panels and states. 109 of them belong to Phases C to F (the upload tray, the details of a video and its subtitles, the forms of a series, the menus of the player; the forms of countries and people, the application form and its review; search suggestions, playlists, the notification panel, the review panel, the reports). The other 65 are the dialogs and states of the earlier deliveries, opened again on this build: 11 of the first deliveries, 17 of the podcast forms and the live studio, 21 of Phase 2 and 16 of Phase B. No violation.

**Not covered.** No screen reader was used and no person tried the site with the keyboard alone; the browser suites press the keys of the player and move through dialogs where a step says so. The automated rules find a part of what can be wrong, not all of it.

## 8. Performance

The measurements are laboratory measurements on the machine of the checks; they compare two builds with the same sample data and say nothing about a particular visitor. The full record, with the method and the earlier deliveries, is `docs/PERFORMANCE.md` of the frontend archive.

**The result in short.** With everything of Phases C to F added, the first screen costs a visitor a little more than in Phase B. The scripts every page loads first are 210.5 kB against 206.2 kB (they had reached 222.3 kB before the pass of 8.1). On a slow phone the first content of a page arrives about a tenth of a second later: 64 to 112 ms on the four pages measured, 3 to 5 %. Lighthouse gives the same scores on the desktop and 0 to 2 points less on its phone preset. Two defects of the first screen were found by the comparison and corrected (8.2). Lighthouse's simulated speed index is higher than in Phase B although the pages did not appear later in the recorded loads (8.3); that was left as it is.

### 8.1 The scripts of the first screen

A visitor who uses none of the new features should pay as little as possible for them, so before the final checks the scripts were gone through: what is not needed for the first screen is fetched when it is needed (the notification bell, the assistant's session, the dashboard's menu, the player, the live comments, the upload manager, the sign-in pages), and pages import the components they use instead of whole folders.

| Compressed with Brotli | Phase B | With the features, before the pass | Delivered |
| --- | --- | --- | --- |
| What every page loads first | 206.2 kB | 222.3 kB | 210.5 kB |
| Added by the stations page | 20.0 kB | 39.6 kB | 24.5 kB |

The first chunk still carries three things most visits never use: the suggestions of the header's search field, the list of the dashboard's addresses, and the table that says where the texts of every language are. Moving them out is the next step if the first screen is to be brought back to the time of Phase B.

### 8.2 Two defects of the first screen, found and corrected

The first comparison of the finished build with the Phase B delivery (1 January), with the network and the processor really slowed, showed that `/watch` kept the main thread busy far longer around its first content than in Phase B: 484 ms of blocked time against 208 to 257 ms in the same sitting. It also showed that pages whose texts are not part of the application asked for their data late.

1. **The menu row measured itself while the page was being put into the document.** To move what does not fit behind "More", the row of Phase D read the widths of its entries at a moment when that forces the browser to lay out the whole new page on the spot. A processor profile showed two thirds of the longest busy stretch inside that one function, also on a phone, which does not show the row. The widths are now read from a resize observer, which reports after the browser has laid the page out by itself and before it paints.
2. **A page was fetched, and only then its texts.** The texts of the directory, the member's library and the themed pages are not part of the application, and in the 29 languages other than Arabic no group of texts is. Such a page was downloaded, asked for its texts, and only then asked for its data. Every address now names the texts its page shows, and they are asked for together with the page.

What they changed, as far as two sittings on a machine in different states can be compared: the blocked time of `/watch` was 227 to 276 ms above Phase B's before the corrections and is 57 ms above it after them (8.3). On `/scholars`, a page whose texts are not part of the application, two loads before the corrections showed the largest content at 2,636 and 3,200 ms and asked for the page's data at 2,536 and 3,059 ms, after the first content; in five loads of this delivery the medians are 2,328 ms and 2,331 ms: the page asks for its data when it shows its first content.

### 8.3 Against the Phase B delivery

"Phase B" is that delivery as delivered, built from its archives, on a database of its own; "this" is the final delivery on a database of its own with the same sample data from the same scripts. The two were measured in turns on 2 January, first visit, Arabic.

**With the network and the processor really slowed** (slow 4G, processor four times slower, both applied in Chrome, a phone-sized screen; medians of five loads, milliseconds, Phase B → this delivery):

| Page | First content | Largest content | Main thread blocked |
| --- | --- | --- | --- |
| Home page | 2,192 → 2,304 | 2,192 → 2,304 | 112 → 206 |
| `/watch` | 2,236 → 2,300 | 5,140 → 5,228 | 57 → 114 |
| `/discover` | 2,352 → 2,464 | 2,352 → 2,464 | 111 → 257 |
| `/stations` | 2,244 → 2,340 | 2,244 → 2,340 | 143 → 202 |

**This delivery shows its first content 64 to 112 ms later than Phase B and keeps the main thread busy 57 to 146 ms longer.** That is the price of what the first screen gained: 4.3 kB more script to fetch before anything is drawn, and more of it to run.

**Lighthouse** (performance category; desktop: median of three runs; phone preset, slow 4G and a processor slowed four times **simulated** from a load at full speed: median of five):

**Phone preset** (Phase B → this delivery)

| Page | Score | First content | Largest content | Main thread blocked | Speed index | Layout shift |
| --- | --- | --- | --- | --- | --- | --- |
| Home page, first sitting | 98 → 97 | 0.95 s → 0.97 s | 2.09 s → 2.11 s | 119 ms → 133 ms | 1.37 s → 1.88 s | 0.001 → 0.001 |
| Home page, second sitting | 99 → 97 | 0.96 s → 1.48 s | 2.09 s → 2.27 s | 81 ms → 129 ms | 1.60 s → 2.73 s | 0.001 → 0.001 |
| `/watch` | 85 → 84 | 0.96 s → 0.99 s | 4.39 s → 4.47 s | 66 ms → 67 ms | 0.97 s → 1.93 s | 0.000 → 0.000 |
| `/discover` | 100 → 98 | 0.95 s → 1.52 s | 0.95 s → 1.52 s | 73 ms → 115 ms | 0.95 s → 2.84 s | 0.000 → 0.000 |
| `/stations` | 99 → 99 | 1.00 s → 0.96 s | 1.00 s → 0.96 s | 124 ms → 128 ms | 1.04 s → 1.92 s | 0.000 → 0.000 |

**Desktop** (Phase B → this delivery)

| Page | Score | First content | Largest content | Main thread blocked | Speed index | Layout shift |
| --- | --- | --- | --- | --- | --- | --- |
| Home page, first sitting | 100 → 100 | 0.26 s → 0.27 s | 0.56 s → 0.58 s | 0 ms → 0 ms | 0.58 s → 0.81 s | 0.000 → 0.003 |
| Home page, second sitting | 100 → 100 | 0.26 s → 0.28 s | 0.56 s → 0.54 s | 0 ms → 2 ms | 0.33 s → 0.69 s | 0.006 → 0.000 |
| `/watch` | 100 → 100 | 0.26 s → 0.27 s | 0.75 s → 0.77 s | 0 ms → 0 ms | 0.33 s → 0.58 s | 0.000 → 0.000 |
| `/discover` | 98 → 98 | 0.30 s → 0.24 s | 1.12 s → 1.07 s | 0 ms → 0 ms | 0.36 s → 0.58 s | 0.000 → 0.001 |
| `/stations` | 98 → 98 | 0.26 s → 0.26 s | 1.12 s → 1.11 s | 2 ms → 0 ms | 0.30 s → 0.70 s | 0.000 → 0.000 |

The scores are the same on the desktop and 0 to 2 points lower on the phone preset. Two of the simulated phone metrics differ by more than the scores suggest:

- **First content.** In Phase B every run gives 0.90 to 1.04 s. In this delivery a run gives either that or about 1.5 s: two of five runs on the home page in the first sitting and three in the second, two of five on `/watch`, four of five on `/discover`, none on `/stations`. The median therefore jumps on two of the five rows.
- **Speed index.** 0.5 to 1.9 s higher on the phone preset and 0.2 to 0.4 s higher on the desktop.

Neither shows in what the browser really did in those runs, before Lighthouse applies its model of a slow phone. In the first run of each page the first content was observed at 320, 322, 334 and 303 ms (`/stations`, `/discover`, `/watch`, home) in this delivery against 301, 367, 346 and 376 ms in Phase B, and the observed speed index was 328, 319, 338 and 324 ms against 307, 365, 354 and 405 ms. The model builds its estimate from the requests and from the main-thread tasks of 10 ms and more that it saw, and from when those would end on a slow connection. This delivery runs more script at its start: in the recorded load of `/stations`, nine tasks reached that length before the first paint where Phase B had seven. That is the difference found in the records. It was not isolated by an experiment, and nothing more was changed for it. The measurement that does not depend on the model is the table of the previous section: a tenth of a second.

The pages that are new, with sample data of every phase:

| Page | Desktop: score | Desktop: largest content | Phone: score | Phone: first content | Phone: largest content | Phone: blocked | Requests (desktop) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Home page with the Ramadan season on | 100 | 0.57 s | 96 | 1.47 s | 2.26 s | 129 ms | 31 |
| Series list | 100 | 0.26 s | 99 | 1.47 s | 1.47 s | 85 ms | 25 |
| A series with its episodes | 98 | 1.09 s | 81 | 0.99 s | 5.13 s | 96 ms | 30 |
| An item with the player | 100 | 0.80 s | 86 | 1.44 s | 3.86 s | 145 ms | 34 |
| Search results | 97 | 0.26 s | 98 | 1.01 s | 1.01 s | 161 ms | 33 |
| Countries | 100 | 0.26 s | 92 | 1.48 s | 1.48 s | 334 ms | 161 |
| Scholars and presenters | 100 | 0.26 s | 98 | 1.48 s | 1.48 s | 148 ms | 28 |
| The Quran page | 100 | 0.26 s | 99 | 1.00 s | 1.00 s | 93 ms | 34 |

On the desktop every new page scores 97 to 100. On the phone preset the list pages score 92 to 99; their simulated first content is 1.0 s or, in most runs of five of the eight pages, the 1.5 s described above. The two pages whose largest content is a picture score lower: a series with its episodes 81 (its wide picture, a sample picture that is not one of the platform's stored sizes, arrives at 5.1 s) and an item with the player 86 (the poster of the video, 3.9 s). The countries page makes 161 requests on a wide screen, nearly all of them flags of a few hundred bytes fetched as they come into view; on a phone, where fewer are in view, 35.

Two pages move a little when their fonts arrive. On the search page on a wide screen the row of filters shifts (layout shift 0.08 in the recorded run and 0.11 in the median of three; 0.01 in the sitting of 1 January): the filter for the language lists the languages by their own names, the fonts for those scripts arrive after the first paint, and the width of the field follows its longest entry. A fixed width for the filter fields would end it; it was found in the last sitting and is left as a known point. On the Quran page the block of surahs moves by 0.03 (desktop) and 0.06 (phone) for the same reason, within what is counted as good.

### 8.4 The API

Response times on the machine of the checks (two cores, shared with SQL Server and the measuring program), on SQL Server 2022 with the sample data. Public reads are answered from a cache for 30 seconds; "first after a start" is the first request of that kind after the API started.

| Request | First after a start | Median | 95th percentile | Size (Brotli) | Requests per second, 16 at once |
| --- | --- | --- | --- | --- | --- |
| Search, one word | 40 ms | 0.2 ms | 0.4 ms | 1.7 kB | 17,491 |
| Search, two words | 392 ms | 0.1 ms | 0.2 ms | 0.8 kB | 19,778 |
| Search with filters | 77 ms | 0.1 ms | 0.3 ms | 0.7 kB | 20,512 |
| Search suggestions | 94 ms | 0.1 ms | 0.2 ms | 0.5 kB | 29,066 |
| Series list | 5 ms | 0.1 ms | 0.2 ms | 0.5 kB | 21,413 |
| A series with its episodes | 11 ms | 0.1 ms | 0.2 ms | 0.9 kB | 21,371 |
| All countries (249) | 8 ms | 0.2 ms | 0.9 ms | 12.1 kB | 4,676 |
| A country page | 95 ms | 0.1 ms | 0.1 ms | 0.3 kB | 28,342 |
| Scholars and presenters | 4 ms | 0.1 ms | 0.1 ms | 0.4 kB | 24,786 |
| The Quran page | 6 ms | 0.1 ms | 0.2 ms | 0.6 kB | 21,947 |
| Public settings | 20 ms | 0.1 ms | 0.1 ms | 2.1 kB | 21,118 |
| Sitemap index (not cached) | 70 ms | 21.9 ms | 27.9 ms | 0.2 kB | 88 |
| Link preview of the home page | 19 ms | 1.8 ms | 1.9 ms | 0.7 kB | 1,270 |
| Member: library overview | 207 ms | 14.3 ms | 18.7 ms | 0.8 kB | 156 |
| Member: personal sections of the home page | 151 ms | 21.8 ms | 26.1 ms | 2.1 kB | 94 |
| Member: recommendations | 19 ms | 10.7 ms | 13.7 ms | 1.8 kB | 176 |
| Member: the bell (count) | 2 ms | 1.4 ms | 2.7 ms | 0.2 kB | 1,630 |
| Member: continue watching | 8 ms | 2.6 ms | 3.1 ms | 0.5 kB | 860 |
| Dashboard: reports of 30 days | 192 ms | 14.0 ms | 20.9 ms | 1.0 kB | 150 |

Public reads are answered from the cache in 0.1 to 0.2 ms once it is warm. The first request of a kind after a start of the API takes 4 to 95 ms, and 0.4 s for the first search with two words, while SQL Server prepares its plan. What is computed per member is not cached: the personal sections of the home page take 22 ms in the median, the library overview 14 ms, the recommendations 11 ms; the reports of 30 days take 14 ms and the sitemap index 22 ms. The home answer comes from the cache in 0.3 ms in both deliveries and is 8.6 kB compressed in Phase B and 8.8 kB in this one.

These figures are about half of those of the sitting of 1 January on the same machine, which was busier then. They compare requests with each other on a small machine with sample data; they are not a statement about capacity, and no load test was run.

### 8.5 Measured and left as it is; what still weighs

- The first screen is a tenth of a second slower than in Phase B on a slow phone (8.3); the next step is named in 8.1.
- The row of filters on the search page shifts on a wide screen when the fonts of other scripts arrive (8.3).
- The home answer still carries the fields of the older frontend next to the new layout. Leaving them out would save 0.4 kB of the 8.8 kB that travel; a second shape of the answer was not built for that.
- The public settings take 30 ms instead of 4 ms when their cache has expired, because they now say which themed pages have something to show. They are cached for 30 seconds like every public read.
- The first search after a start of the API takes up to 0.4 s on this machine while SQL Server prepares its plans (up to 1.0 s on 1 January, when the machine was busier); afterwards a search that is not in the cache takes 40 to 85 ms.
- The personal sections of the home page and the library overview are computed per member and are not cached; they are the most expensive reads of the site.
- The countries page shows 249 flags, small files fetched as they come into view, one request each.
- The poster of an uploaded video is one picture of up to 720 lines for every screen.
- A list page on a slow phone shows its largest element, the picture of its first card, only after the list itself was fetched, as in the earlier deliveries.
- **No load test was run, and no number of simultaneous users is claimed.**

## 9. Configuration and deployment

The setup guide ([SETUP.md](SETUP.md)) has every step with its commands; `backend/.env.example` and `FadaaIqraa.API/appsettings.example.json` list every setting. This is the short form.

### 9.1 Migrations

```bash
cd FadaaIqraa-Backend
dotnet ef database update --project FadaaIqraa.Infrastructure --startup-project FadaaIqraa.API
```

or, reviewed by a database administrator, `sqlcmd -S <server> -U <user> -P '<password>' -C -b -f 65001 -d <database> -i database/upgrade-to-expansion-final.sql` on a database of the Phase B delivery (`database/migrations-idempotent.sql` on an empty one). Take a backup first. Four migrations are applied to a Phase B database; they only add.

### 9.2 Backend

```bash
dotnet restore
dotnet build -c Release
dotnet test
dotnet run --project FadaaIqraa.API --launch-profile https
```

Required settings (user secrets in development, environment variables in hosting):

| Setting | Meaning |
| --- | --- |
| `ConnectionStrings__DefaultConnection` | SQL Server |
| `Jwt__SigningKey` | At least 32 random characters |
| `Seed__Admin__Email`, `Seed__Admin__Password` | The first administrator, created at the first start |
| `Cors__AllowedOrigins__0` | The address of the site |
| `Media__PublicBaseUrl` | The public address of the uploaded files, behind a proxy or a CDN |

New with this delivery, all optional:

| Setting | Default | Meaning |
| --- | --- | --- |
| `Media__Upload__ChunkBytes`, `MaxBytes`, `SessionHours`, `MaxOpenSessionsPerUser` | 8 MiB, 10 GiB, 48, 10 | Upload in parts |
| `Media__Processing__Enabled`, `FfmpegPath`, `FfprobePath`, `WorkPath`, `MaxHeight`, `SegmentSeconds`, `Preset`, `Threads`, `StillCount`, `MaxHours` | true, `ffmpeg`, `ffprobe`, temp folder, 1080, 6, veryfast, 0, 8, 12 | Conversion of videos. `MaxHeight=2160` for 4K |
| `Jobs__Enabled`, `PollSeconds`, `LeaseMinutes` | true, 5, 15 | The background worker; on one instance only when there are several |
| `Email__Host`, `Port`, `UserName`, `Password`, `UseSsl`, `FromAddress`, `FromName`, `TimeoutSeconds` | empty (off), 587, —, —, true, —, Fadaa Iqraa, 20 | E-mail notifications |
| `RateLimiting__WatchTimePermitLimit`, `WatchTimeWindowSeconds` | 600, 60 | Reports of watch time per client address |
| `RequestLog__Enabled` | false | A log line for every request |
| `Seed__Home__ApplyRecommendedLayout` | true | Whether the first start adds sections to the home page |

Unchanged: the settings of sign-in with Google and Apple, of the assistant's AI provider, of S3, of the live studio and of the rate limits, as the earlier reports and the setup guide describe them.

### 9.3 Frontend

```bash
cd FadaaIqraa-Frontend
npm ci
npm run build
npm test
npm run dev        # development, http://localhost:5173
```

| Setting (`.env.production` or the environment of the build) | Meaning |
| --- | --- |
| `VITE_API_BASE_URL` | The address of the API. Leave it empty when the site passes `/api` on to the API under its own address |
| `VITE_SITE_URL` | The public address of the site; `robots.txt` names the sitemap with it |
| `VITE_API_TIMEOUT_MS` | Optional, 20000 |

The `dist` folder is a static site: every address that is not a file is answered with `index.html`.

### 9.4 What the server needs besides the two projects

| Need | For | Without it |
| --- | --- | --- |
| SQL Server 2019 or later | Everything | — |
| `ffmpeg` and `ffprobe` on the machine of the worker | Converting uploaded videos | A video is kept as the file it is, or marked as failed with that reason until the tools are there |
| Storage for the media: the local folder, or an S3-compatible bucket (with a CDN in front of it for an audience of any size) | Uploaded files, streams, recordings | — |
| A mail service (SMTP with STARTTLS) | E-mail notifications | Notifications on the site only |
| An AI provider key; Google and Apple client ids | The assistant; provider sign-in (earlier deliveries) | Those features stay off |
| A web server or CDN for the site, with the rules of the setup guide (section 8) | Upload of parts, streams, live comments, link previews | Named there, feature by feature |

None of these was bought, created or configured outside this machine. **Nothing was deployed, no production database was touched, and no paid resource was created.**

## 10. Limits

What was not built, in one place:

- **Upload straight from the browser to the bucket.** The parts pass through the API host. That keeps every upload behind the permission check and needs no bucket policy for uploads; it costs bandwidth of the API host during an upload.
- **More than one audio track per video; pictures over the seek bar; DRM; downloads.**
- **Collections and tags.** A series is the ordered list; members have private playlists.
- **An interactive world map.**
- **Web push notifications.**
- **Playlists that are public, shared or searchable; playlists of a channel.**
- **Uploads by representatives** (they submit links), **announcements written by representatives**, **translations of a representative's profile**.
- **Podcasts and broadcasts tied to a channel.**
- **Availability of an item by country.** An item carries a country of origin; nobody is kept from seeing it.
- **A search engine.** The index is a table in SQL Server read with pattern matching. It is fast on the sample data (section 8.4); its cost grows with the size of the catalogue, and a dedicated engine is the step to take when it does.
- **A distributed cache.** The answer cache is per API process (30 seconds). With several instances each keeps its own.
- **The live stream** is still held in the memory of one API process (earlier reports).
- **Watch time** counts what the platform's own player plays, from this version on; a report counts 120 seconds at most. **Active members** are counted from this version on.
- **Scheduled and unpublished** are behaviours, not stored statuses (section 3.14).
- **The activity log** describes each change in a sentence the server writes in English, whatever the language of the dashboard, as it has since the first delivery; a changed setting appears in it under its name (`season.ramadan.enabled`).

What a reader should not take from this report:

- No number of simultaneous users is claimed, and no load test was run.
- Laboratory measurements on one small machine with sample data compare two builds; they do not predict what a visitor in a particular place will see.
- The 28 translations other than Arabic and English are machine drafts.

## 11. Defects found during verification, and fixed

In the order they were found during the last rounds of checks. Each was corrected, and the check that found it was run again.

1. **Followers were told about what was published before they followed.** The first notification round after a member followed a channel announced every published item of that channel to them. Found by the Phase E suite on a fresh database (steps E4.2 and E4.3). Followers of a channel or a person, and members who saved a series, are now told only about what is published after they followed or saved; unit test `Someone_who_starts_following_after_an_item_was_published_is_not_told_about_it`.
2. **A request that could not be read was logged as a server error.** When a browser gave up a part of an upload halfway, the API logged an unhandled error and answered 500 to a client that was no longer there (three error lines in the API's log during the Phase C suite). Such a request is now answered as a fault of the request (400, or 413 for a body over the limit) without any detail of the server, and logged as information; integration tests in `ClosedConnectionTests`.
3. **The assistant searched more than it needed.** The search of Phase E reads twelve kinds of results; the assistant of Phase 2 used it for every question and waited for all twelve, which delayed the first piece of an answer on a freshly started server (four steps of the Phase 2 assistant suite timed out). The assistant now asks for the six kinds it can cite and skips the correction of typing errors.
4. **The menu row measured itself while the page was being put into the document** (section 8.2). That forced a layout of the whole page before its first content, also on phones, which do not show the row. Found by comparing the finished build with the Phase B delivery with the network and the processor slowed; located with a processor profile; the sizes are now read from a resize observer. A component test holds the new behaviour. What the comparison with Phase B shows after this correction is in section 8.3.
5. **A page was fetched, and only then its texts** (section 8.2). Every address now names the groups of texts its page shows, and they are asked for together with the page; three unit tests.
6. **The upgrade script could not run in `sqlcmd` or SSMS.** `upgrade-to-expansion-final.sql` (and the full script on a Phase B database) stopped with "Invalid column name 'AnnouncedAt'": the migration of Phase E filled a column in the same batch that added it, which `dotnet ef database update` accepts and a script does not. Found by running every script against SQL Server. The statement is now executed as its own batch inside the migration, the scripts were generated again, and the comparison of section 5.2 covers a Phase B database with content (the published item gets its date, the draft does not).
7. **The request log had never written a line.** Since the first delivery the per-request log was attached to a logger that writes nowhere, so `Information` lines of requests did not exist in any environment. Found while documenting how to follow an upload in the log. It is attached to the configured logger now and has a switch of its own (`RequestLog:Enabled`, off in Production so that a busy site does not write a line per request; failed requests are logged either way); checked by hand on the real API.
8. **The rule for link previews in the setup guide broke on Arabic addresses.** The first version of the nginx rule passed the decoded path on to the API, and an address with Arabic letters was refused with 400. Found by running nginx itself with the rule. The rule now passes the address as the browser sent it (setup guide, section 8.3).
9. **Low contrast of a marked word in the dark theme.** On the search page a found word inside a summary stood in muted text on the gold mark: 3.3 to 1. Found by the contrast check of all pages. A marked word takes the full text colour in the dark theme (6.0 to 1).
10. **A client that left while a refusal was being written was logged as a server error.** Item 2 answers an unreadable request with 400. When the browser had closed the connection by the time that answer was written, the writing failed, and the request was logged as an error with status 500: one line in the last round of the Phase C suite, which drops three parts of an upload on purpose. Writing to a client that is gone is now taken for what it is (status 499 in the log, no error); a write that fails while the client is still there is reported as before. Two tests in `ClosedConnectionTests`; the Phase C suite was then run three times on the corrected backend: 21 of 21 steps each time, and no error line in the API's log.
