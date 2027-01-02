# FADAA IQRAA — Platform expansion, Phase B: implementation report

> **This report belongs to the delivery of 1 January 2027** (expansion Phase B) and is kept for reference. The current delivery, `FadaaIqraa-Backend-Final.zip` and `FadaaIqraa-Frontend-Final.zip`, is described in [FINAL_IMPLEMENTATION_REPORT.md](FINAL_IMPLEMENTATION_REPORT.md); its section 7.5 gives the result of running the checks of this report again on the final build. Where this report says "later phases", those phases are now delivered.

Date: 1 January 2027; the checks ran on 31 December 2026 and 1 January 2027 (UTC). Covers the pair `FadaaIqraa-Backend-ExpansionPhaseB.zip` and `FadaaIqraa-Frontend-ExpansionPhaseB.zip`, which replace the Phase 2 delivery of 31 December. Use them as a pair.

Phase B is the second of the six phases of the plan ([EXPANSION_PLAN.md](EXPANSION_PLAN.md)): the premium home page, the Beta announcement with a feedback form, the new navigation, the card family, and the management of the home page in the dashboard. It was built inside the existing project. Nothing was rebuilt, no page, endpoint, table or row of the Phase 2 delivery was removed, and every earlier API answer still carries the fields it carried before. Phases C to F (media and series, countries and people, discovery and the member, performance and SEO) are not part of this delivery; what each of them still owes to this phase is listed in section 10. The progress of the whole expansion is in [EXPANSION_PROGRESS.md](EXPANSION_PROGRESS.md).

**How to read this report.** Every statement about testing belongs to one of four groups, and the report keeps them apart:

- **Tested**: executed here on this source with the real parts: the API of this delivery (`FadaaIqraa.API`, Release build, Production settings) on SQL Server 2022, the production build of the frontend, a real browser (Google Chrome, headless, driven by Playwright). The result was observed.
- **Simulated**: executed here, but with a stand-in for something that could not be the real thing. The stand-in is named.
- **Needs configuration**: works only after you set or provide something. What and where is said.
- **Not tested**: was not executed, with the reason.

Contents: 1 the short version · 2 what the first start does to your home page · 3 the features · 4 files · 5 database · 6 API · 7 test results · 8 performance · 9 configuration and deployment · 10 limits and what later phases add · 11 defects found during verification, and fixed.

## 1. The short version

| Part of the brief | State | Tested | Not tested, or left to a later phase |
| --- | --- | --- | --- |
| 2. Beta announcement bar | Complete | API, dashboard page, the bar, dismissal and "show again", schedule, feedback form and its dashboard page, 30 languages, phone size | Real phones; browsers other than Chrome |
| 3. Cinematic hero | Complete for what exists as data today | Cinematic and classic layouts, phone picture, featured item and featured broadcast with their details and the favourite and watch-later buttons, language targeting, carousel, no video fetched with the page | Country of origin and presenter on the banner wait for countries and people as data (Phase D). A preview clip is a link you provide; uploading and processing clips is Phase C |
| 4. Homepage sections | Complete | 13 rules, 5 card styles, filters, manual lists, limits, schedule, language targeting, hiding of empty sections, hiding of a list that repeats the list above it, the cap on the number of sections, 33 templates, paging while the visitor scrolls | Targeting by country waits for countries as data (Phase D) |
| 5. Cards | Complete for the kinds of items that exist | Standard, cinematic, poster, featured and ranked content cards; channel, podcast, episode and live cards; skeletons; rails with arrows; favourite and watch-later buttons | Series, scholar and country cards come with those entities (Phases C and D); watch progress on a card comes with the player (Phase C) |
| 17. Navigation | Complete for the destinations that exist | Nine entries, three of them mega menus; every earlier destination reachable; a bottom bar on phones; keyboard; right-to-left and left-to-right; both themes | The entries "Countries" and "Scholars" are added with their pages in Phase D |
| 18. Homepage management | Complete | One list of blocks and sections with drag and drop, arrow keys and arrow buttons; templates; switching on and off; schedule; page settings; banners; permissions | — |
| 15. Watch later (first part of the personal library) | Complete | API, buttons on cards and on the banner, the library page, the personal section of the home page | The refusal at the limit of 1,000 items is not covered by an automated test. The rest of the personal library is Phase E |

**One thing happens by itself at the first start of this version:** the home page gets the recommended sections (section 2). It is reversible and can be switched off before you deploy.

**In numbers.** Backend: 349 unit tests and 170 integration tests pass, the integration tests on SQLite and on SQL Server 2022; 0 warnings and 0 errors in Debug and Release. `verification/api-check.mjs`: 1,104 checks over all 272 endpoints of the OpenAPI document (254 before, 18 new) pass on a fresh SQL Server database with the default settings, with no error line in the API's log. Frontend: 704 tests in 61 files pass; the type check is clean; 1,784 interface texts in each of the 30 languages (1,606 before), none missing. A real browser: the 24 steps written for this phase pass, and so do 387 steps of the earlier deliveries (section 7.5). A database of the Phase 2 delivery with data was upgraded three ways without losing a row (section 5.3). Measured against the Phase 2 delivery in Lighthouse with the sample data, the home page keeps its score of 100 on a wide screen and goes from 86 to 87 up to 90 to 92 on the phone preset, shows its largest element after 2.12 s instead of 2.90 s there, and does not move while it loads; the first complete build of this phase had been slower than Phase 2, which that comparison found and the delivered build corrects (sections 3.8, 8.2 and 11).

**What this delivery does not claim.** It was not deployed anywhere, no production database was touched and no cloud resource was created. Nothing was measured under load in this phase; the platform is not claimed to serve any particular number of visitors (section 8.4).

## 2. What the first start does to your home page

The home page of the Phase 2 delivery was six fixed blocks plus the content rows you had added. The new home page is one ordered list of **blocks** (the six built-in ones: live now, channels, content showcase, academies and courses, knowledge portals, questions and community) and **sections** (rails of items chosen by a rule or by hand).

At the first start of this version the application does the following **once**, on a new database and on an upgraded one:

1. It adds the fifteen recommended sections, each with its title in the 30 languages: featured, new from the channels you follow, trending, recently added, watch later, most watched, documentaries, lessons, upcoming broadcasts, podcasts, original productions, latest podcast episodes, children, replays of broadcasts, my favourites. A section that has nothing to show is not drawn, so a small catalogue gets a short page.
2. It arranges the page: the recommended sections in the order above, with the built-in blocks between them **in the order you had given them and switched on or off as you had left them**; the rows you had added keep their content, their order and their state, and follow the personal sections.
3. It moves the **content showcase** block to the end of the page and **switches it off**, because the new sections show the same lists (featured, latest, most viewed) as rails. The block is not deleted: one press in the dashboard switches it on again.

The log line of that start says what was done: `The recommended home page layout was applied: 15 sections added, 4 sections kept.` It is never repeated: a later start changes nothing, also after you delete or reorder sections.

**To keep your home page exactly as it is**, set `Seed__Home__ApplyRecommendedLayout=false` (or `"Seed": { "Home": { "ApplyRecommendedLayout": false } }`) for the first start of this version. The page then shows your blocks and rows in their earlier order, drawn as rails in the new design, and the button "Add the recommended sections" in Dashboard → Home page adds the fifteen sections whenever you want them. The setting is read only at that first start.

**To undo it afterwards**: in Dashboard → Home page, delete the sections you do not want, switch the content showcase on and drag it to its place. Every step is one press and takes effect at once.

This behaviour was checked on a new database (`api-check.mjs`, integration test `HomePresetTests`) and on a database of the Phase 2 delivery with a home page that had been rearranged (section 5.3).

## 3. The features

"Checked by": **U** unit tests, **I** backend integration tests (on SQLite and on SQL Server), **A** `api-check.mjs` over HTTP on SQL Server, **V** frontend tests (Vitest), **B** scripted steps in a real browser against the real API on SQL Server.

### 3.1 Announcement bar and feedback (brief, section 2)

| Point | How it is met | Checked by |
| --- | --- | --- |
| Above the main navigation, subtle | One line above the header, 48 px high on a desktop and 56 px on a phone; a long text is cut after two lines and opens when it is pressed | B1.1, B1.5, V |
| Beta badge, feedback button | Both can be switched off in the dashboard | B1.1, B6.7, V |
| Dismissible, remembers the dismissal | Stored in the browser per announcement and revision; "Show it again" in the dashboard raises the revision, so a rewritten text reaches the people who had closed the earlier one | B1.4, B6.7, I, V |
| 30 languages | Arabic and English are the wording of the brief; the other 28 are drafts (section 10) and editable in the dashboard | B1.5, U, I |
| Administrators edit, enable, disable, schedule | Dashboard → Announcement bar (permission `settings.manage`); start and end time | B6.7, B6.8, I, A |
| Not unnecessarily large; no extra request | The bar arrives inside the answer of the home page; other pages ask for it once and reuse the answer for five minutes | B1.1, B1.2 |
| Feedback | A dialog with a kind, a message of 5 to 2,000 characters and an optional e-mail address; stored with the page and the language; at most 5 per 10 minutes from one address; Dashboard → Visitor feedback lists, filters, marks as reviewed, archives and deletes (permissions `feedback.view`, `feedback.manage`) | B1.3, B6.9, I, A, V |

### 3.2 Cinematic hero (brief, section 3)

| Point | How it is met | Checked by |
| --- | --- | --- |
| Large backgrounds, gradient, large title, short description | Layout "Cinematic": the picture fills the top of the page. Banners that existed before keep the layout "Classic" they had, and it stays available | B3.1, regression `flows-home`, V |
| Separate desktop and phone covers | A second, upright picture for narrow screens; without it the main picture is used | B3.1, V |
| Featured documentaries, programs, recitations, live | A banner can feature a published item or a broadcast: its category, language and duration, a live badge, "Watch now", "More details", "Add to favourites" and "Watch later" come from the item. A banner whose item is not public is not shown | B6.6, I, A, V |
| Administrators control featured content | Dashboard → Home page → banners. Optionally (`homepage.autoFeaturedHero`, off by default) the hero is filled from the items marked as featured while no banner is shown | I, V |
| Optional muted previews; no large video with the page | A banner may carry a link to a short clip. It is fetched only on a wide screen, after the banner has been on screen for a moment, never with the page, and not when the visitor asked for less motion or to save data | B3.1 (no video request with the page), V |
| Carousel navigation, smooth transitions | As before: arrows, dots, automatic change that stops for a visitor who asked for less motion | regression `flows-home` |
| Category, language, duration | From the featured item | B6.6 |
| Country of origin, scholar or presenter | **Not in this phase**: neither exists as data yet (Phase D) | — |

### 3.3 Sections of the home page (brief, section 4)

A section has a title in 30 languages, a rule, a card style, a limit, a schedule and the languages it is shown in.

- **Rules (13):** chosen by hand; latest; most viewed; trending (most viewed in the last 1 to 90 days, from daily view counts that are kept from this version on); featured; broadcasts on air; upcoming broadcasts; replays of broadcasts; podcasts; latest podcast episodes; and three personal rules for a signed-in member: favourites, new from followed channels, watch later.
- **Filters** for the content rules: kind of content, channel, category, language of the content, age group, "children of any age", rights (original production and the others), shortest and longest duration. The last two make the short and the feature documentaries of the brief.
- **Card styles (5):** standard, wide cinematic stills, upright posters, large featured cards, numbered list.
- **Templates (33):** the sections the brief names, as a gallery in the dashboard: discovery (featured, trending, popular this week, recently added, most watched, editor's picks, original productions), by kind (videos, lessons, audio, articles, books, podcasts, episodes), documentaries (all, short, feature-length), live (upcoming, replays, on air), audiences (children), seasons and occasions (Ramadan, Hajj, Eid, Friday and Dhul-Hijjah are lists you fill by hand and schedule; events follows the latest events), personal (three), and three that ask for a category, a channel or a language. A template comes with its title in 30 languages.

"Do not display all sections simultaneously", "avoid repetition", "prevent clutter", "hide empty sections":

| Rule of the page | Checked by |
| --- | --- |
| A section with nothing to show is left out | U, I, B2.1 |
| An automatic list that is 80 % or more the same as a list above it is left out (a list chosen by hand is never left out) | U, I |
| At most `homepage.maxSections` sections are drawn (12 by default, 1 to 40); blocks and personal sections are not counted | U, I, B6.5 |
| The page arrives with its first four filled sections; the rest is asked for in groups of six as the visitor scrolls, in the order of the dashboard | I, A, B2.1 |
| Personal sections are asked for separately and only for a signed-in member, so the public answer stays cacheable | I, A, B5.1 |
| A section is shown only in the interface languages it is targeted at (all, when none is chosen) | U, I |
| A section outside its schedule, or switched off, is not shown | U, I, B6.4 |

What is **not** done: the same item can appear in two different sections when both rules select it and the lists are less than 80 % alike. Targeting by country is Phase D.

### 3.4 Cards and rails (brief, section 5)

Every list of the home page is a rail: one line that scrolls sideways, with arrows when it holds more than fits (none on a phone, where it is swiped), a "view all" link into the catalogue narrowed the same way, and a skeleton while it loads. The built-in blocks (channels, live now, academies, courses, events, the content showcase with its tabs) are drawn as rails too. Cards show the picture, title, channel, kind, duration, views and date that the item has, the live and new marks, and the favourite and watch-later buttons. Pictures are requested in the size of the card and only when the rail comes near the screen; nothing is animated for a visitor who asked for less motion. Checked by B2.2, B2.3, regression `flows-phase1b` (arrows at three widths), V.

### 3.5 Navigation (brief, section 17)

Nine entries: Home, Discover ▾, Documentaries, Quran, Islamic Knowledge ▾, Live, Podcasts, Channels, My Library ▾. The three groups open a panel with five destinations each, every one with a line of explanation: Discover (all content, watch, listen, events, children), Islamic Knowledge (Sunnah, academies, courses, library, questions), My Library (favourites, watch later, following, my courses, my questions). Every destination of the earlier menu is still reachable. A panel opens under a pointer that moves onto its entry, stays open on a press, closes on Escape and when a destination is chosen, and is reachable with the keyboard. On a phone a bar at the bottom holds Home, Discover, Live and My Library, and "More" opens the whole menu. A new page, **Discover** (`/discover`), is the whole catalogue with filters for kind, category, language and order that stay in the address. Checked by B2.4, B4.1, B4.2, V.

### 3.6 Watch later (brief, section 15, first part)

A clock button on every content card, on the banner and on the page of an item; a page in the member's library; a personal section of the home page; at most 1,000 items for a member. Checked by U, I, A, B5.1, B5.2, V.

### 3.7 Management of the home page (brief, sections 4 and 18)

Dashboard → Home page, for people with `settings.view` (read) and `settings.manage` (change):

- **One list** of blocks and sections in the order visitors see. A line is moved by dragging its handle (the page scrolls by itself near its edges; Escape cancels), with the arrow keys while the handle has the focus, or with its two arrow buttons. Each line shows whether it is shown now, scheduled, expired, switched off, or has nothing to show.
- **Add section**: the template gallery, or an empty section with every field. **Add the recommended sections** adds the ones that are missing.
- Rename and translate titles, switch on and off, schedule, choose the card style, choose items by hand and order them, or let a rule fill the section; set the largest number of items.
- **Page settings**: the largest number of sections; filling the hero from featured items.
- **Banners**: as before, plus layout, phone picture, preview link, featured item or broadcast, target languages.

A member without the permission cannot open the page or call its endpoints. Checked by B5.3, B6.1 to B6.6, I, A, V, and the adapted steps of the earlier suites (section 7.5).

### 3.8 The first screen (brief, section 19, as far as this phase touches it)

The first complete build of this phase was slower on a phone than the Phase 2 delivery; the comparison in section 8.2 showed it, and it was corrected before delivery (section 11, items 8 to 11). What the delivered build does:

- **The page is drawn once, complete.** The script that runs before the application (`public/boot.js`) already asked for the home page early. It now also asks for the announcement on every other public page of a first visit, and tells the application what the first screen still waits for. The application gives those answers up to 300 ms before it draws (`src/app/firstPaint.ts`), and draws with them: the bar, the banners and the sections are there with the first paint instead of arriving a moment later and moving the page. On most connections nothing is waited for, because the answers arrive before the application itself has been downloaded.
- **A returning visitor waits for nothing that is already known.** The browser keeps the announcement and what stood at the top of the home page. A site without banners whose announcement is known is drawn at once, as before. A browser that saw a cinematic banner holds its height free if the answer is late, so nothing jumps when it arrives.
- **The first render is done in short steps** instead of one long one, and the date and number formatters are made once per language instead of once per card.
- No setting is needed for any of this, and nothing changes for the API: the same requests are made, earlier.

What it does not do: if the API takes more than 300 ms longer than the application to arrive, a first-time visitor still sees the bar, and on a site with banners the banners, come in after the page. Section 8.2 gives the numbers.

## 4. Files

Compared with the Phase 2 archives, documentation aside. Backend: 26 new files and 42 changed ones. Frontend: 30 new files and 202 changed ones, of which 150 are the translation files of the 30 languages.

**Backend, new.** `FadaaIqraa.API/Controllers`: `Admin/AdminAnnouncementController.cs`, `Admin/AdminFeedbackController.cs`, `Public/FeedbackController.cs`. `FadaaIqraa.Application`: `Common/Localization/SeedTexts.cs`, `Features/Announcements/AnnouncementService.cs`, `Features/Feedback/FeedbackService.cs`, `Features/HomeLayout/HomeBuilderService.cs`, `HomeLayoutPreset.cs`, `HomeSectionEngine.cs`, `HomeSectionTemplates.cs`, `Resources/SeedTexts.json`. `FadaaIqraa.Domain`: `Common/AudienceCodes.cs`, `Entities/Announcement.cs`, `ContentDailyView.cs`, `FeedbackEntry.cs`, `WatchLaterItem.cs`, `Enums/FeedbackEnums.cs`. `FadaaIqraa.Infrastructure/Persistence`: `Configurations/ExpansionConfiguration.cs`, `Migrations/20261231205828_AddExpansionPhaseB.cs` and its designer file. Tests: `IntegrationTests/AnnouncementAndFeedbackTests.cs`, `ExpansionHomeTests.cs`, `HomePresetTests.cs`, `UnitTests/Application/HomeLayoutPresetTests.cs`, `UnitTests/Domain/HomeLayoutTests.cs`. Database: `database/upgrade-to-expansion-phase-b.sql`.

**Backend, changed (42).** The home and library controllers and services, the content service (daily view counts), the home row and banner entities and their configuration, permissions and setting keys, the seeder and its options, `appsettings.json` (two rate-limit values, `Seed:Home`), the two message files, the model snapshot, four test support files, `verification/api-check.mjs`, `database/migrations-idempotent.sql` and `.env.example`.

**Frontend, new.** `src/layouts/components/PublicBottomBar.tsx`; `src/modules/announcement/` (bar, feedback dialog, hook, service, storage, types, the two dashboard pages); `src/modules/content/components/ContentTiles.tsx`; `src/modules/discover/pages/DiscoverPage.tsx`; `src/modules/home/components/HomeSections.tsx`, `SectionTemplatesDialog.tsx`; `src/shared/components/admin/TargetLanguagesField.tsx`; `src/shared/hooks/useMediaQuery.ts`, `usePointerSort.ts`; `src/shared/ui/Rail.tsx`; for the first screen (section 3.8) `src/app/firstPaint.ts`, `src/modules/announcement/services/earlyAnnouncement.ts` and `src/modules/home/services/heroMemory.ts`; ten test files.

**Frontend, changed (52 besides the translations).** The public layout, header and navigation; the home page, its blocks, the hero, the dashboard page and its two dialogs; the content card and browser; the library buttons, hooks and pages; `public/boot.js`, `src/main.tsx` and `src/app/App.tsx` (the first screen); the routers; shared hooks and utilities (among them the date and number formatters); tests.

No file of the Phase 2 delivery was removed.

## 5. Database

### 5.1 One migration that adds

`20261231205828_AddExpansionPhaseB`, the tenth migration:

- **Five tables:** `Announcements` and `AnnouncementTranslations`; `Feedback`; `WatchLaterItems`; `ContentDailyViews` (one row per item and day).
- **Twelve columns on `HomeRows`:** card style, category, content language, age group, children only, rights, shortest and longest duration, period in days, podcast category, target languages, template key.
- **Six columns on `HeroBanners`:** layout, phone picture, preview video, featured item, featured broadcast, target languages.
- Indexes and foreign keys for the above.

It drops no table and no column and deletes no row. Existing banners get the layout `Split` (what they were) and existing rows the card style `Standard`. Three statements change values, all in the two tables of the home page, because blocks and sections now share one order:

1. `HomeSections.DisplayOrder` is multiplied by 1000, and `HomeRows.DisplayOrder` is moved to follow the content showcase. The order visitors saw is the order they see.
2. When the content showcase was switched off, its rows were hidden with it. They are lines of their own now, so they are switched off (`IsActive = 0`) to stay hidden.

The new permissions (`feedback.view`, `feedback.manage`; the roles `SuperAdmin` and `Admin` get both), the new settings (`homepage.maxSections`, `homepage.autoFeaturedHero`), the announcement with its text in 30 languages and, once, the recommended sections are rows the application adds at its next start.

### 5.2 Scripts

| Script | Use |
| --- | --- |
| `database/upgrade-to-expansion-phase-b.sql` | The tenth migration alone, for a database of the Phase 2 delivery. Idempotent; runs with `sqlcmd`, SSMS or Azure Data Studio, with or without its `GO` lines |
| `database/migrations-idempotent.sql` | All ten migrations; for an empty database or any earlier state with the shipped migration ids |

**Tested** on SQL Server 2022: the complete script on an empty database, and the chain of upgrade scripts from the MVP schema, from the Phase 1 schema, from the delivery of 28 December, from the delivery of 30 December with data, and from the Phase 2 schema with rows of the home page, each produce a schema that is identical line for line to the one `dotnet ef database update` creates (13 comparisons, 1,106 lines each: 763 columns in 70 tables, 232 indexes and keys, 94 foreign keys, 10 migrations). Running a script a second time changes nothing.

### 5.3 Upgrade of a Phase 2 database with data

**Tested.** The backend of the Phase 2 delivery was built from its archive and started on an empty SQL Server database; the sample data was created through its API (65 tables, 704 columns, 687 rows in 44 tables), and its home page was rearranged: blocks in the order channels, live, showcase, community, learning, portals, with portals switched off, four rows and two banners. Three copies of that database were then upgraded:

| Copy | How | Result |
| --- | --- | --- |
| A | The new API applies the migration at its start | 10 migrations recorded |
| B | `upgrade-to-expansion-phase-b.sql` with `sqlcmd` (twice), then the new API with migrations at start switched off | 10 migrations recorded; the second run changed nothing |
| C | As A, after the content showcase had been switched off | The four rows stayed hidden |

On each copy, compared with the untouched Phase 2 database:

- **No table has fewer rows.** Every row of all 65 tables is there with the same values in every column it had, except the columns the upgrade is meant to change in `HomeSections` and `HomeRows`: the order, on or off where section 2 says so, and the stamps of the last change.
- More rows only where this phase adds them: `HomeRows` 4 → 19, `HomeRowTranslations` 2 → 437, `Permissions` 37 → 39, `RolePermissions` 100 → 104, `PlatformSettings` 38 → 40.
- The blocks kept the order and the state the administrator had given them; the showcase is the last line and off; the four earlier rows follow the personal sections in their order; the two banners kept the classic layout.
- A second start did not apply the recommended page again.
- Through the API after the upgrade (15 checks on each of A and B): the administrator of the Phase 2 database signs in; the home page answers with the earlier fields and the new layout; the announcement is there in Arabic and in English; favourites, content and broadcasts of the Phase 2 database are served. No error line in the API's log.
- The schema of copy A and of copy B are identical line for line.

28 checks of this run are marked PASS, none FAIL.

## 6. API

Eighteen new endpoints; 272 in all. No earlier endpoint was removed or changed its route.

| Endpoint | Who | Purpose |
| --- | --- | --- |
| `GET /api/v1/home/sections?offset=` | anyone | The next sections of the home page |
| `GET /api/v1/announcement` | anyone | The announcement, for pages other than the home page |
| `POST /api/v1/feedback` | anyone, rate limited | Send feedback |
| `GET /api/v1/me/home/sections` | member | The personal sections |
| `GET`, `PUT`, `DELETE /api/v1/me/watch-later[/{contentItemId}]` | member | The watch-later list |
| `GET`, `PUT /api/v1/admin/announcement` | `settings.view`, `settings.manage` | Read and change the announcement |
| `GET /api/v1/admin/feedback`, `GET …/summary`, `PUT …/{id}/status`, `DELETE …/{id}` | `feedback.view`, `feedback.manage` | The feedback page of the dashboard |
| `GET /api/v1/admin/home/layout`, `PUT …/layout/order`, `POST …/layout/recommended` | `settings.view`, `settings.manage` | The list of the page, its order, the recommended sections |
| `GET /api/v1/admin/home/section-templates`, `POST /api/v1/admin/home/rows/from-template` | `settings.view`, `settings.manage` | The template gallery |

Changed answers, all by addition: `GET /api/v1/home` keeps `banners`, `sections`, `rows` and every other field, and adds `layout` (the first part of the page in order) and `announcement`; banners and rows carry the new fields; `GET /api/v1/me/library/state` adds the watch-later ids and limit. The endpoints for rows and blocks of the earlier delivery (`/admin/home/rows`, `/admin/home/sections`) work as before: the API check calls them, and the suite `flows-home` restores the order of the blocks through the earlier endpoint.

Errors keep the earlier shape: a code and a sentence in the language of the request, never an exception text. New codes: `watch_later_limit_reached`, `too_many_rows` (a home page holds at most 60 sections).

## 7. Test results

### 7.1 Where the checks ran

A Linux container with 2 cores: .NET SDK 9.0.118, Node 22, SQL Server 2022 in Docker, Google Chrome (headless) driven by Playwright 1.63, Lighthouse, axe-core. The API ran as `FadaaIqraa.API` in its Release build with Production settings on SQL Server; the frontend as its production build behind a static server.

### 7.2 Tested

| Check | Result |
| --- | --- |
| Backend build, Debug and Release | 0 warnings, 0 errors |
| Unit tests | 349 passed (309 before) |
| Integration tests on SQLite | 170 passed (158 before) |
| Integration tests on SQL Server 2022 | 170 passed |
| `api-check.mjs` on a fresh SQL Server database, default settings | 1,104 checks passed, 0 failed (1,105 in a second run on the same database: a wait in the script counts every answer it gets); 272 of 272 endpoints called; 0 error lines in the API's log. The run includes the page of a new installation: the fifteen sections, their order, the showcase last and off. The script sets the recommended sections aside while it runs and puts the page back as it found it; on a home page that an administrator arranged it stops before it changes anything |
| SQL scripts against the migrations | 13 schema comparisons identical (section 5.2) |
| Upgrade of a Phase 2 database with data, three ways | 28 checks passed (section 5.3) |
| Frontend type check | Clean |
| Frontend tests | 704 passed in 61 files (592 in 51 before) |
| Translations | 30 languages, 1,784 texts each (878 of the public site, 906 of the dashboard), none missing, placeholders aligned with the Arabic source |
| Browser, this phase (`pb-home`, 24 steps) | 24 passed, 0 failed on the delivered build, with no error in a browser console and no error line in the API's log. It passed in the same way in four runs on the builds before it, and in one run a step failed: B6.5 took a "saved" message that the step before had left on the screen for its own, and read the answer of the API before its change was stored. The step waits for the stored value now; the product was not changed for it |
| Browser, earlier deliveries | Section 7.5 |
| Every page in 30 languages; accessibility; contrast | Section 7.6 |
| The two archives, extracted into empty folders | Both pass everything below from their own content alone. **Backend:** packages restored from nuget.org (155); Debug and Release builds with 0 warnings and 0 errors; 349 unit tests and 170 integration tests, the latter on SQLite and on SQL Server 2022; 10 migrations, no pending model change; the shipped script defines the same schema as one generated afresh, and on SQL Server `dotnet ef database update` and the shipped script give the same schema line for line; `api-check.mjs` against the archive's own build on SQLite and on a fresh SQL Server database (1,105 checks each in this run; 1,104 or 1,105, as above), 272 of 272 endpoints, no error line in the API's log; no package with a known vulnerability. **Frontend:** `npm ci` (179 packages), `npm audit` without a finding, the translation check, the type check, the production build without a warning, 704 tests in 61 files. Neither archive holds `node_modules`, `bin`, `obj`, logs, a database file, a key, a certificate or an environment file with values |

What the 24 browser steps of this phase cover: the announcement (one request, a second page, feedback, dismissal, language and phone size); the page arriving in parts while the visitor scrolls, in the order of the API; the cards of each style; rail arrows and "view all"; the catalogue filters; the cinematic banner, its picture fetched once and early, no video with the page; the menu with pointer, press, Escape and keyboard; the phone bar; watch later from a card to the list, the database and the home page, and back; the refusal of the dashboard to a member; the builder list; dragging a line, arrow keys, arrow buttons; a section from a template with 29 translated titles, off, on, deleted; the largest number of sections; a banner that features an item; rewriting the announcement and showing it again; switching it off; feedback in the dashboard.

### 7.3 Simulated

- **Phones** were Chrome's emulation (touch, 390 px, device pixel ratio 2), not devices.
- **The pointer** in the drag-and-drop and menu steps was Playwright's mouse, moved in small steps as a hand does.
- In the regression of Phase 2, the AI provider and the identity providers were the local stand-ins described in the Phase 2 report; nothing of them changed in this phase.

### 7.4 Needs configuration, and not tested

- **Needs configuration:** nothing in this phase needs an account or a key. A preview clip needs a link to a clip you host.
- **Not tested:** real phones and tablets; Safari and Firefox (the earlier reports say what was checked there by other means; nothing browser-specific was added in this phase); a screen reader in use (the structure was checked with axe and with keyboard steps, not listened to); the home page with a catalogue of production size (section 8.4); the 28 drafted languages by native speakers.

### 7.5 Regression: what the platform did before

Each suite on freshly created data, against the real API on SQL Server. The suites ran on the build that has every correction of section 11 but the last one (item 14, which changed one element of one card and nothing else). After that correction the unit tests, the suite of this phase, the five suites of Phase 2 and the accessibility checks of section 7.6 (but for the one its table names) were run again on the delivered build; the other suites of this table, the sweep of section 7.6 and the measurements of section 8 were not repeated for it.

| Suite | Steps passed | Note |
| --- | --- | --- |
| `flows`, `flows2` (accounts, content, courses, questions, dashboard) | 63 and 111 of 174 | Unchanged |
| `flows-media`, `flows-channels` | 29 and 12 | Unchanged |
| `flows-refresh`, `flows-early`, sessions (reload, strict, two tabs) | 7, 15, 9, 4, 14 | Unchanged |
| `flows-home` (home page management of the earlier delivery) | 12 of 12 | **Adapted** |
| `flows-phase1b` (member picture, category picture, home rows) | 17 of 17 | **Six steps adapted** |
| Phase 2: library, social sign-in, live comments, prayer bar, assistant | 8, 11, 15, 11 and 14 (59 of 59) | **One step of the prayer suite adapted** |
| `flows-live` (podcasts and the live studio) | 35 of 35 | Unchanged |

**About the adapted suites.** Run unchanged on this build, `flows-home` failed 3 of its 12 steps, `flows-phase1b` 6 of its 17 and the prayer suite 2 of its 11. None of the eleven failures was a lost function; each was a step that addressed something this phase replaces on purpose, or a wait of the script itself:

- The steps opened the separate lists "Sections" and "Content rows" of the dashboard, which are one list now, and pressed "Add row", which is "Add section" now.
- One step expected a new installation to show the content showcase, which the recommended page switches off (section 2).
- One step expected the smaller picture of the classic banner for a banner it had created without choosing a layout; a new banner is cinematic by default and loads the larger picture.
- One step of the prayer suite counted eleven links in one row of the menu. The menu has nine entries now, three of which open a panel; the step reads the row and the panels and still requires every one of the eleven earlier destinations. A second step of that suite read the prayer bar before it had been drawn on a first, cold load; it waits for the bar now.

The steps were rewritten to do the same things through the new screen: compose a row by hand in a chosen order, add a row that follows the latest videos, see both on the public page in the order of the dashboard with the chosen items, move a rail with its arrows at three widths, change the order, switch a row off, delete both; create a banner in the classic layout and check its picture size; reorder, switch off and schedule blocks; restore the order through the earlier endpoint. They pass without a change to the product.

### 7.6 Every page, in every language

The 87 pages of the platform (45 as a visitor, 7 as a member, 35 as an administrator; seven of them are new in this phase) were opened in headless Chrome against the API on SQL Server: at 1440 px in all 30 languages (2,610 page loads), at 768 px in five languages (435) and at 390 px in the dark theme in five (435). The sweep fails a page for a request that fails, an error in the console, a key shown where a text should be, a wrong direction, or sideways scrolling.

**Result: 3,480 page loads, no finding.** The first sweep of this phase had one finding in every language: the address of the catalogue with a category that is not an identifier (section 11, item 12). That address is one of the swept pages now.

**Accessibility and contrast**, on the delivered build, in the light and in the dark theme, with axe-core (its rules for WCAG 2 A and AA) and a contrast check of every text whose background can be measured:

| What | Result |
| --- | --- |
| The 87 pages | No violation, no text below AA |
| 16 states of this phase that exist only after a press: the three panels of the menu, the sheet of the phone bar, the feedback form without and with its messages, on a wide screen and on a phone; the home page of a member with the personal sections and the library panel; the dialogs for choosing, composing and editing a section; the banner form; the feedback and announcement pages of the dashboard | No violation |
| 21 dialogs, menus and states of Phase 2 (with the stand-ins) | No violation |
| 17 states of the podcast and live forms and the studio | No violation (audited on the build before item 14 of section 11) |
| 11 dialogs and header states of the earlier deliveries | No violation |

The audit of the pages found nothing the first time it ran, and that was wrong: it ran after the sweep, whose page views had made the "most watched" list equal to the "trending" list above it, so the list of ranked cards was left out as a repeat and was not on the page. The audit of the Phase 2 states, run later on fresh data, found the defect of item 14 on the home page behind the assistant's window. The pages are audited on fresh data now, and the home page was audited once more in both themes with the ranked cards on it.

Every page was also opened at 390 px with less motion asked for, in five languages (435 loads, on the build before item 14): no finding. A screen reader was not used.

## 8. Performance

### 8.1 What the pages weigh

Production builds, Brotli sizes of the scripts a first visit loads before anything page-specific.

| What | Phase 2 delivery | This delivery |
| --- | --- | --- |
| Scripts of a first visit (entry, application, React, translations runtime, icons, data layer), Brotli | 197.4 kB | 206.2 kB |
| Of that, the application itself | 56.1 kB | 64.1 kB |
| Added by the heaviest list page (stations), Brotli | 20.8 kB | 20.0 kB |
| Script files in the build | 355 | 359 |
| Home page, everything transferred on a first visit, wide screen (Lighthouse) | 1,601 kB in 35 requests | 1,670 kB in 30 requests |
| Home page, everything transferred on a first visit, phone (Lighthouse) | 1,335 kB in 32 requests | 1,627 kB in 30 requests |

The scripts grew by 8.8 kB (4.5 %): the bar, the menu panels, the phone bar, the sections and the five card styles. The new dashboard pages, the feedback form and the catalogue page are loaded only when they are opened. The home page transfers more on a phone because it shows more cards with pictures close to the first screen: 1,147 kB of pictures against 864 kB, with the pictures of the sample data, which are plain files and not uploads in several sizes. They are fetched after the picture of the first banner, not alongside it.

### 8.2 The home page in Lighthouse, before and after

Lighthouse (performance category only) in headless Chrome on the container of section 7.1, first visit with an empty cache, Arabic. Measured on the build before the last correction of section 11 (item 14), which does not change what a page loads or how it is drawn. "Before" is the Phase 2 delivery as it was delivered: its frontend built from the archive, talking to its backend built from the archive, on its own fresh SQL Server database. "After" is this delivery on its own fresh database with the default settings, so with the recommended home page. Both databases got the same sample data from the same scripts, and the pages were measured in turns in one sitting. Two rounds for the home page; each figure is the median of 3 runs (wide screen) or 5 runs (phone preset: slow 4G and a processor slowed four times, simulated), and a range gives the two rounds.

| Page and preset | Build | Score | First contentful paint | Largest contentful paint | Total blocking time | Layout shift |
| --- | --- | --- | --- | --- | --- | --- |
| Home, wide screen | Phase 2 | 100 | 0.27 to 0.28 s | 0.67 to 0.71 s | 25 to 40 ms | 0.024 |
| Home, wide screen | this | 100 | 0.27 s | 0.57 s | 7 to 9 ms | 0.000 |
| Home, phone | Phase 2 | 86 to 87 | 0.97 to 1.02 s | 2.90 to 2.91 s | 360 to 382 ms | 0.000 |
| Home, phone | this | 90 to 92 | 0.99 to 1.02 s | 2.12 s | 303 to 347 ms | 0.001 |
| A list page (`/watch`), wide screen | Phase 2 | 100 | 0.27 s | 0.75 s | 6 ms | 0.001 |
| A list page (`/watch`), wide screen | this | 100 | 0.28 s | 0.73 s | 0 ms | 0.000 |
| A list page (`/watch`), phone | Phase 2 | 83 | 0.98 s | 4.43 s | 157 ms | 0.000 |
| A list page (`/watch`), phone | this | 83 | 1.01 s | 4.43 s | 147 ms | 0.000 |
| The new catalogue (`/discover`), wide screen | this | 98 | 0.28 s | 1.05 s | 6 ms | 0.000 |
| The new catalogue (`/discover`), phone | this | 97 | 0.98 s | 0.98 s | 191 ms | 0.000 |

What the table says, and what it does not:

- **The home page is not slower than it was, and on a phone it is faster to show its largest element** (2.12 s against 2.90 s), because the banners are drawn with the first paint instead of after the hero of a site without banners. This is with the sample data and on this machine; it is not a promise for your server and your pictures.
- **The first complete build of this phase was worse than Phase 2** on the phone preset: score 81, largest contentful paint 3.00 s, total blocking time 429 to 486 ms, layout shift 0.117 (and 0.062 on `/watch` on the phone preset, 0.09 to 0.16 on `/discover` on a wide screen). That is what this comparison was made for. The causes and the corrections are items 8 to 13 of section 11; the figures above are from the corrected build, which is the delivered one.
- **A list page on a phone still takes 4.4 s to show its largest element**, exactly as in Phase 2. That element is the picture of the first card, which the page can only ask for after the list has arrived. It was not made worse and it was not improved; it belongs to the performance work of Phase F.
- The score of a single run moved by several points from run to run on this machine (the ten phone runs of the home page of this build: 87 to 94), which is why medians of several runs in two rounds are given.
- Not measured: real phones, real networks, a catalogue of production size.

### 8.3 Response times of the new and changed endpoints

Both backends on the same machine, Release builds on SQL Server 2022, the sample data, requests from the same machine over a kept connection: 60 requests one at a time (median and 95th percentile), then 16 at once for 2.5 seconds.

| Request | Median | 95th percentile | Size | Size with Brotli | Requests per second, 16 at once |
| --- | --- | --- | --- | --- | --- |
| `GET /home`, Phase 2 | 0.46 ms | 1.41 ms | 53.2 kB | 7.5 kB | 4,620 |
| `GET /home`, this delivery | 0.43 ms | 0.88 ms | 123.5 kB | 8.6 kB | 2,166 |
| `GET /home/sections?offset=8` (the next part of the page) | 0.18 ms | 0.32 ms | 15.8 kB | 2.7 kB | 10,147 |
| `GET /announcement` | 0.12 ms | 0.25 ms | 0.3 kB | 0.3 kB | 15,456 |
| `GET /content?pageSize=12` (a page of the catalogue), Phase 2 | 0.13 ms | 1.91 ms | 9.4 kB | 1.2 kB | 12,800 |
| `GET /content?pageSize=12`, this delivery | 0.25 ms | 0.76 ms | 9.4 kB | 1.2 kB | 13,419 |
| `GET /me/home/sections` (signed-in member, nothing saved) | 6.03 ms | 13.21 ms | under 0.1 kB | — | 426 |
| `GET /me/watch-later` (signed-in member, nothing saved) | 1.59 ms | 2.78 ms | 0.1 kB | 0.1 kB | 1,540 |

These are answers from the output cache, except the two personal ones, which are read from the database for each member. Two things to know:

- **The home answer is 2.3 times as large uncompressed** (123.5 kB against 53.2 kB), because it still carries every field an older frontend reads and, next to them, the new layout with its sections. Compressed, as every browser asks for it, it is 8.6 kB against 7.5 kB. Uncompressed, the larger body halves how many answers a second this machine sends (2,166 against 4,620 in the test above, which asks without compression). A leaner answer for the new frontend is a candidate for Phase F; it was not done now because it would have changed an existing contract late in the phase.
- These figures say how the endpoints compare on one idle machine. They are not a load test (section 8.4).

### 8.4 Not measured

No load test was run in this phase. The home page was measured with the sample data (24 published items, 40 channels), not with a catalogue of production size; the rules of the sections are indexed queries with a limit, and the daily view counts are one row per item and day, but how they behave with hundreds of thousands of items was not measured. Nothing here is a claim about a number of concurrent visitors.

## 9. Configuration and deployment

### 9.1 New settings

| Where | Name | Default | Meaning |
| --- | --- | --- | --- |
| Environment or `appsettings` | `Seed__Home__ApplyRecommendedLayout` | `true` | Section 2. Read at the first start of this version only |
| Environment or `appsettings` | `RateLimiting__FeedbackPermitLimit`, `RateLimiting__FeedbackWindowSeconds` | `5`, `600` | Feedback messages from one address per window |
| Dashboard → Home page | `homepage.maxSections` | `12` | Largest number of sections drawn (1 to 40) |
| Dashboard → Home page | `homepage.autoFeaturedHero` | off | Fill the hero from featured items while no banner is shown |

No new secret, key or account. The frontend has no new environment variable.

### 9.2 Steps

Nothing below was executed against a production system by this work.

1. **Back up the database.**
2. **Decide about the home page** (section 2): to keep it as it is, add `Seed__Home__ApplyRecommendedLayout=false` to the environment of the API before its first start.
3. **Database:** either run `sqlcmd -S <server> -U <user> -P '<password>' -C -b -f 65001 -d <database> -i database/upgrade-to-expansion-phase-b.sql`, or `dotnet ef database update`, or let the API apply the migration at its start (`Database__ApplyMigrationsOnStartup=true`).
4. **Backend:** publish and start as before (`docs/SETUP.md`). Look for the line `The recommended home page layout was applied` in the log of the first start, or for its absence when you switched it off.
5. **Frontend:** `npm ci && npm run build`, deploy `dist/` as before. Deploy backend and frontend together: the new frontend needs the new API. (The home page of the Phase 2 frontend was loaded against the new API in the runs of section 8.2 and draws as before; its other pages were not exercised against the new API.)
6. **Afterwards:** open Dashboard → Home page and arrange the page; open Dashboard → Announcement bar and read the text in your languages; give the permissions `feedback.view` and `feedback.manage` to the roles that should read feedback (`SuperAdmin` and `Admin` have them).

**Going back.** Restore the backup of step 1 and start the backend of the Phase 2 delivery: that is the way back this report stands behind. The migration has a `Down` that removes the five tables and the new columns (the data in them would be lost: feedback, watch-later lists, daily view counts, the announcement, the new fields of sections and banners), but reverting with it and running the Phase 2 backend on the upgraded schema were **not tested** in this phase.

## 10. Limits, and what later phases add to this one

- **Countries.** Sections and banners are targeted by interface language today. Targeting by country, the "Countries" menu entry, country cards and the country of origin on a banner come with countries as data in Phase D.
- **People.** The "Scholars" menu entry, scholar cards and the presenter on a banner come with people as data in Phase D.
- **Series and the player.** Series and episode cards, watch progress on cards and "continue watching" come in Phase C.
- **Preview clips** are links to files you host; upload and processing belong to Phase C.
- **Repetition** is prevented between lists (section 3.3), not item by item.
- **One announcement.** The bar shows one announcement at a time; there is no queue of several.
- **Feedback** is read in the dashboard; nobody is notified of a new message (notifications are Phase E).
- **Translations.** Arabic and English were written by hand. The other 28 languages are machine-made drafts, as in the earlier deliveries: 176 new interface texts and 34 seeded texts (section titles, the announcement) in each. They contain no religious content. They should be read by a native speaker before they are relied on.
- **Trending** starts from the day this version runs: views from before are in the total count of an item, not in the daily counts.

## 11. Defects found during verification, and fixed

All were found by the checks of this phase before delivery.

1. **A menu panel reopened by itself** after a destination had been chosen: the page scrolled to its top, the menu row came to lie under the resting pointer, and the browser reported that as entering the entry. A panel now opens only when the pointer moves. Found by step B4.1 in the real browser; the component test had passed.
2. **A press right after hovering closed the panel** the hover had just opened. A panel opened by the pointer now stays open on a press.
3. **Reordering with the arrow keys lost the focus** after the first key: the handle was disabled while the new order was stored. It stays focusable and ignores presses until the order is stored. Found by step B6.3.
4. **A rewritten announcement reached a returning visitor up to five minutes late** on the home page, because the copy kept in the browser was preferred. The home page now always takes the announcement from the answer it has just received. Found by step B6.7.
5. **The tabs of the content showcase showed the cards of the previous tab** for a moment. They show the skeleton until the cards of the chosen tab arrive.
6. **Two error codes had no sentence** in the interface (`watch_later_limit_reached`, `too_many_rows`) and would have shown the general one. Both have their sentence in 30 languages.
7. **The Beta mark made the bar taller** than its text. It sits in the line of the text now.

Found by the measurements and the sweep of section 7.6 and 8.2, on the first complete build of this phase:

8. **The announcement pushed the page down** on a first visit: on every page but the home page it was asked for after the page had been drawn (layout shift 0.06 on a phone, 0.03 on a wide screen, 0.16 on the catalogue page), and on the home page whenever the answer came after the application had started. Fixed as described in section 3.8. Measured afterwards: 0.000 to 0.001.
9. **The home page showed the hero of a site without banners for a moment** before the banners replaced it. A cinematic banner is lower than that hero on a phone, so everything under it jumped up: layout shift 0.117 in Lighthouse, 0.61 in the runs in which the announcement arrived late as well. Fixed by drawing the page with the answer (section 3.8).
10. **Every card built its own date and number formatters**, four objects of the browser each; on the home page with its rows of cards that kept a slowed phone busy for 150 to 200 ms. They are made once per language now, each when it is first needed.
11. **The pictures under the first banner could wait four seconds** instead of a moment: when the picture of the banner was already there as the page was drawn, the long wait that exists for a picture that never comes was started over. This had been possible before and became the usual case with fix 9; it has its own test now.
12. **An address of the catalogue with a category that is not an identifier** (typed by hand, or left over from something else) ended in an error box, because the API refuses it. The page now ignores it. Found by the sweep of every page in 30 languages.
13. **The filters of the catalogue moved sideways** when the list of categories arrived. The category filter holds its place from the start.
14. **The place on a ranked card was a label on an element that may not carry one** (axe-core: `aria-prohibited-attr`, on each of the ten cards of the "most watched" section), so a screen reader could pass over it. The place is written in words for screen readers now and the figure is for the eye. Found by the audit of the Phase 2 states on this build; why the audit of the pages had missed it is in section 7.6.
