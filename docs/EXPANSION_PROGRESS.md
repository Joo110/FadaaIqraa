# Fadaa Iqraa expansion: progress checklist

The plan is in [EXPANSION_PLAN.md](EXPANSION_PLAN.md). An item is ticked only when it is built **and** its check has run; the check is named after the item. "Built" without a named check means not ticked.

Last update: 2 January 2027, with the final delivery (`FadaaIqraa-Backend-Final.zip`, `FadaaIqraa-Frontend-Final.zip`). All six phases are closed; the items that stay unticked were not built, and each says what was built in its place. The report of Phases C to F is [FINAL_IMPLEMENTATION_REPORT.md](FINAL_IMPLEMENTATION_REPORT.md).

## Phase A: inspection, plan, design system

- [x] Existing backend inspected (entities, endpoints, migrations, storage, workers, permissions). Recorded in section 2 of the plan.
- [x] Existing frontend inspected (routes, modules, layouts, shared components, theme, translations). Recorded in section 2 of the plan.
- [x] Every part of the brief mapped to what exists and what has to be built. Section 2 of the plan.
- [x] Architecture decisions written down. Section 3 of the plan.
- [x] Design system defined (tokens, type scale, components, rules). Section 4 of the plan. Its implementation is the first item of Phase B.
- [x] Phases, their order and their closing checks defined. Section 6 of the plan.
- [x] Needs from the owner listed with cost and fallback. Section 7 of the plan.

## Phase B: home page, announcement, navigation, cards, home management

Delivered on 1 January 2027; the report is [EXPANSION_PHASE_B_REPORT.md](EXPANSION_PHASE_B_REPORT.md). Checks: **U** unit tests, **I** integration tests on SQLite and SQL Server, **A** `api-check.mjs` on SQL Server, **V** frontend tests, **B** steps of the browser suite `pb-home` against the real API.

- [x] Design tokens, rail, card family, skeletons. V; B2.2, B2.3
- [x] Announcement bar: API, dashboard page, public bar, dismissal, schedule, 30 languages. U, I, A, V; B1.1, B1.2, B1.4, B1.5, B6.7, B6.8
- [x] Feedback: form, API, dashboard page. I, A, V; B1.3, B6.9
- [x] Watch later: API, buttons, library page. U, I, A, V; B5.1, B5.2
- [x] Daily view counts per item. I, A (the trending rule reads them)
- [x] Hero linked to real items: desktop and phone covers, on-demand preview, translations, targeting by language. I, A, V; B3.1, B6.6. Targeting by country moves to Phase D, with countries as data
- [x] Section engine: rules, manual lists, display styles, limits, schedule, targeting by language, hiding of empty sections, hiding of a list that repeats the list above it, the cap. U, I, A; B2.1, B6.5. Repetition is prevented between lists, not item by item; targeting by country moves to Phase D
- [x] Section templates for the sections named in the brief (33). U, I, A; B6.4
- [x] Homepage builder in the dashboard with drag and drop and a keyboard alternative. V; B6.1, B6.2, B6.3, B6.4
- [x] New home page. V; B2.1 to B2.4
- [x] New navigation: mega menus, phone bottom bar, every existing destination reachable. V; B4.1, B4.2. The entries "Countries" and "Scholars" come with their pages in Phase D
- [x] First screen: the announcement, the banners and the first sections are drawn with the page instead of after it; found and corrected by comparing with the Phase 2 delivery in Lighthouse. V (the tests of `firstPaint`, the boot script, the first screen and the first picture); report, sections 3.8, 8.2 and 11
- [x] Migration applied to a database of the Phase 2 delivery with data, nothing lost. The upgrade run of the report, section 5.3: three ways, 28 checks
- [x] Tests: unit 349, integration 170 on SQLite and 170 on SQL Server, API check 1,104 checks over 272 endpoints, frontend 704 in 61 files
- [x] Browser checks of the new features (24 steps); regression of the earlier suites (387 steps); every page in 30 languages (3,480 loads, and 435 with less motion); accessibility and contrast of 87 pages and 65 dialogs and states in both themes; page weights and Lighthouse against the Phase 2 delivery. Report, sections 7.2, 7.5, 7.6 and 8
- [x] Both archives rebuilt and verified from scratch (report, section 7.2, last row); phase report

Carried from this phase into later ones: country of origin and presenter on a banner, country targeting, the two menu entries (D); series and episode cards, watch progress on cards, upload of preview clips (C); notification of new feedback (E); the first picture of the list pages on a phone and a leaner home answer (F).

## Phase C: media and series

Checks: **U** unit tests, **I** integration tests on SQLite and SQL Server, **A** `api-check.mjs` on SQL Server, **S3** the same API check against an S3-compatible emulator, **V** frontend tests, **C** steps of the browser suite `pc-media` against the real API with a real video file.

- [x] Upload sessions: a large file is sent in parts through the API, each part checked, and the upload continues where it stopped. U, I, A, S3; C1.2, C1.6
- [ ] Direct multipart upload to object storage. **Not built.** The browser sends the parts to the API, and the API writes them to the storage as they arrive (on S3 as a multipart upload). Nothing is held in memory or in SQL Server, and other requests are not blocked; what it costs is that the upload passes through the API host
- [x] Upload interface: progress, speed, remaining time, pause, cancel, retry, resume. V; C1.2
- [x] Job queue and worker. The worker runs inside the API process (`Jobs:Enabled`); a dedicated worker is a second instance of the same API with the setting on while the web instances have it off. A job whose worker disappeared is taken over when its lease runs out. A separate worker program was not built, and two worker processes at once were not tried. U, I, A
- [x] Processing: probe with `ffprobe`, HLS in every size up to the size of the source and the configured limit (240, 360, 480, 720, 1080, 1440, 2160; the limit is 1080 unless `Media:Processing:MaxHeight` is raised), poster and eight stills, MKV accepted and converted. U (with a real `ffmpeg`), A, S3; C1.3, C1.4
- [x] Media statuses; "Ready" only after the stream was read back from the storage. U, A; C1.3, C2.1, C2.2
- [x] Subtitles: WebVTT and SubRip files per language, stored as WebVTT. U, A; C1.5, C3.3
- [ ] Extra audio tracks. **Not built** in the conversion: it writes one audio track. The player offers a choice of audio when a stream has several
- [x] Media library for video: preview of the stream, poster, subtitles, convert again, delete (refused while an item uses the video). U, A, V; C1.4, C1.5. Publishing and archiving belong to the item that shows the video, as before
- [x] Series, seasons, episodes: API and dashboard (three kinds: series, documentary, programme). U, I, A, V; C2.3, C2.4
- [ ] Collections and tags. **Not built.** A series is the ordered list; members have private playlists (Phase E)
- [x] Series and documentary detail pages. V; C3.1, C3.8, C3.9
- [x] Player: own controls, quality, speed, subtitles, audio when the stream has several, picture in picture, keyboard, theatre mode, touch. V; C3.2, C3.3, C3.4, C4.1, C4.2. Picture in picture is offered where the browser has it; it was not exercised in the headless browser
- [x] Watch progress, resume, next episode with cancel, continue watching, history. U, I, A, V; C3.5 to C3.9
- [x] Phase checks: `pc-media` 21 steps; accessibility of 27 states in both themes (`pc-axe`), no finding. No archive and no report of its own: the brief for the remaining phases asks for one final delivery

Not built in this phase and not planned in this delivery: pictures over the seek bar while scrubbing, DRM, offline downloads.

## Phase D: countries, representatives, people, channels

Checks as above, and **D** steps of the browser suite `pd-directory`.

- [x] Countries as data: 249 entries of ISO 3166-1 seeded once, managed in the dashboard, names in the language of the interface, flags served by the site itself. U, I, A, V; D1.1, D1.4, D4.1
- [x] Country pages and Explore Countries; a preferred country that the visitor chooses (no location is asked for). V; D1.1, D1.2, D1.3
- [x] People directory: profiles, verification by an administrator only (`people.verify`), follow, links to content, series and podcasts. U, I, A, V; D2.1, D2.2, D4.2, D4.3
- [x] Representative applications and review; the application stays private. U, I, A, V; D3.1, D3.2, D3.6
- [x] Representative profiles; the limited role `Representative` (one permission, no dashboard); content submitted for the assigned countries goes under review and is published by the administration. U, I, A, V; D3.3 to D3.7
- [x] Channel pages: verified mark, country, About with figures and links, subchannels, series, content in sections, related channels. V; D4.4. The hierarchy of channels is managed in the dashboard as before. **Not built:** playlists of a channel (a series is the ordered list of a channel)
- [x] The menu: the entry "Around the world" with the three pages; the row stays on one line in every language, and what does not fit moves under "More". V; D5.1
- [x] Phase checks: `pd-directory` 19 steps; accessibility of 42 states in both themes (`pd-axe`), no finding

Not built in this phase: an interactive world map; translations of a representative's profile text; file uploads by representatives (they submit links); announcements written by representatives themselves (the administration writes the text of a country page); podcasts and live broadcasts tied to a channel.

## Phase E: discovery and the member

Checks as above, and **E** steps of the browser suite `pe-discovery`.

- [x] Search index with Arabic normalisation; suggestions; recent searches (kept in the browser) and trending searches; filters; correction of a misspelled word; highlighting; pages of results. U, I, A, V; E1.1 to E1.4
- [x] Personal library: one page for what was saved, followed and started; history; private playlists; saved series; preferences. U, I, A, V; E2.1, E2.2, E2.3, E3.1
- [x] Recommendations by simple rules, each with its reason, and personal home sections ("Recommended for you", "From your country"). No AI call is made for them. U, I, A, V; E3.2, E3.3
- [x] Notifications: events (new content of a followed channel, person or saved series, live now, reminders, decisions on an application, announcements), centre, unread count, preferences. Nothing is sent about what was published before a member followed. U, I, A, V; E4.1 to E4.4
- [x] E-mail sender behind an interface, off until `Email:Host` and `Email:FromAddress` are set. U, A; tried with a local mail server that takes a message without encryption and without sign-in (4 checks). **Not tried against a real mail service**
- [ ] Push sender. **Not built.** Notifications reach a member on the site and, when configured and chosen by the member, by e-mail
- [x] Editorial workflow: Draft, Under review, Approved, Published, Archived as statuses; "Scheduled" is a published item whose date is still ahead, and unpublishing returns an item to Draft; review history; the role `Reviewer`; approval can be made a condition of publishing (`editorial.requireApproval`). U, I, A, V; E5.1, E5.2
- [x] Quran page with the surahs; knowledge, Hajj and Umrah, family, and Ramadan pages composed by administrators; Ramadan season on the home page between two dates. U, I, A, V; E6.1, E6.2, E6.3
- [x] Phase checks: `pe-discovery` 20 steps; accessibility of the states of Phases E and F, 40 in both themes (`pef-axe`), no finding

Not built in this phase: web push; playlists that are shared or public; collections.

## Phase F: performance, SEO, final checks

Checks as above, and **F** steps of the browser suite `pf-final`.

- [x] Analytics: watch time reported by the player, active members per day, and dashboard reports with a period filter, all from the database. U, I, A, V; F1.1 to F1.5
- [x] SEO: Open Graph and Twitter tags, canonical and alternate links for every language, structured data, sitemaps written by the API, `robots.txt`, a preview page for programs that draw link previews. U, I, A, V; F2.1 to F2.5; the proxy rule for previews tried through nginx (6 checks)
- [x] Performance pass with measurements before and after: the scripts every page loads first went from 222.3 kB to 210.5 kB (Brotli; Phase B: 206.2 kB, before the features of Phases C to F), a public list page adds 24.5 kB instead of 39.6 kB; two defects of the first screen found against the Phase B delivery and corrected (report, section 8.2). Lighthouse against the Phase B delivery: report, section 8. The two findings carried from Phase B: the first picture of a list page is now asked for with priority (without a measurable change of the largest content in the laboratory: 4.4 s on `/watch` on the phone preset in both deliveries, because the picture can only be requested once the list has arrived); the home answer still carries the fields of the older frontend
- [x] Health addresses for a load balancer or a monitor (`/health/live`, `/health/ready`), and a request log that can be switched on (`RequestLog:Enabled`). I, A; by hand on the real API, with the database taken away for the not-ready answer (503 `Unhealthy` within 40 ms of the database going away, `Healthy` again within two seconds of its return)
- [x] `appsettings.example.json` and `.env.example` in the backend; `.env.example` in the frontend
- [x] Full regression on SQL Server: unit 545, integration 196 on SQLite and 196 on SQL Server, API check 1,919 checks over all 390 endpoints, frontend 906 tests in 85 files; the browser suites of every delivery (411 steps); every page in 30 languages (5,280 loads); accessibility and contrast of 131 pages in both themes
- [x] Upgrade of a Phase B database with data, three ways, nothing lost (44 comparisons, none fails)
- [x] `FadaaIqraa-Backend-Final.zip` and `FadaaIqraa-Frontend-Final.zip` in `FadaaIqraa-Final-Delivery`, verified from scratch
- [x] Final implementation report: [FINAL_IMPLEMENTATION_REPORT.md](FINAL_IMPLEMENTATION_REPORT.md)
