# FADAA IQRAA — completed and remaining features

Status on 2 January 2027 for the pair `FadaaIqraa-Backend-Final.zip` and `FadaaIqraa-Frontend-Final.zip`: the platform expansion is complete, Phases A to F.

The first section below is this delivery, Phases C to F; its full account is `docs/FINAL_IMPLEMENTATION_REPORT.md`, and the plan of the six phases with its checklist is in `docs/EXPANSION_PLAN.md` and `docs/EXPANSION_PROGRESS.md`. The second section is Phase B (`docs/EXPANSION_PHASE_B_REPORT.md`), the third Phase 2 (`docs/PHASE2_IMPLEMENTATION_REPORT.md`), the fourth the delivery before that. Section 2 is the delivery of 29 December (Phase 1 stabilisation, podcasts and live studio), requirement by requirement. Sections 3 and 4 are the earlier deliveries. Sections 5 to 7 are what is left.

How to read the "Checked by" column:

- **U** — unit tests (backend xUnit, frontend Vitest)
- **I** — backend integration tests (the API in process). They ran on SQLite and on SQL Server 2022.
- **A** — `verification/api-check.mjs` over HTTP against the running API on SQL Server 2022
- **B** — scripted steps in a real browser (headless Chrome) on the built frontend against the running API on SQL Server 2022
- **L** — load runs: simulated viewers of a running stream against the API on SQL Server 2022 (verification report, section 2)

A requirement without a letter was implemented and not exercised by a check of its own; the text says so. "Tested" always means: tested with the means named in the verification report, which has the limits of a machine without camera, phone or screen.

## This delivery (2 January 2027): platform expansion, Phases C to F

The four remaining phases of the brief "Global Premium Platform Expansion" were built one after the other inside the existing project and are delivered together. Nothing was rebuilt; no page, endpoint, table or row of the Phase B delivery was removed, and every earlier API answer still carries the fields it carried before.

| Part | State | What it is | Not built, or different from the brief |
| --- | --- | --- | --- |
| **C. Video upload** | Complete | A file is chosen or dropped in the media library and sent in parts with progress, speed and time left; it can be paused, cancelled, retried and continued after an interruption. Large files do not pass through memory or the database | The parts travel through the API to the storage; the browser does not write to the bucket directly |
| **C. Conversion** | Complete | A background job turns a video into an HLS stream in every size from 240p up to the size of the original (1080p by default, 2160p when configured), with a poster and stills to choose from. A video is "ready" only after its stream was read back. MKV is accepted | One audio track per video; no pictures over the seek bar; no DRM |
| **C. Series** | Complete | Series, documentaries and programmes with seasons and episodes: dashboard pages, a public list and a page per series with a trailer, a season selector, the episodes and similar series; favourites for a series | No collections and no tags. Production company and director are not fields of their own: people are linked as scholars, reciters, teachers, presenters or guests |
| **C. Player** | Complete | Own controls: play, seek, volume, speed, size of the stream (automatic or chosen), subtitles, a wide view, full screen, picture in picture where the browser has it, keyboard keys, touch. It remembers where a member stopped, offers to resume, announces the next episode with a countdown that can be cancelled | Picture in picture was not exercised in the headless browser |
| **C. Watch progress** | Complete | Continue watching on the home page and in the library, a history that can be cleared item by item or whole | — |
| **D. Countries** | Complete | 249 countries as data, managed in the dashboard; an Explore page with search and continents; a page per country with its introduction, announcement, channels, content, series, podcasts, broadcasts, scholars, representatives and academies; a preferred country the visitor chooses | No interactive world map. No automatic suggestion of a country: nothing asks for a location |
| **D. Scholars and presenters** | Complete | A directory with profiles, search and filters; work linked to a person; follow; verification by an authorised administrator only | — |
| **D. Representatives** | Complete | A public page and profiles; an application form; review in the dashboard with the statuses of the brief; a limited role scoped to assigned countries; submissions that an administrator publishes | Supporting documents are links, not uploads. Representatives do not publish announcements themselves. Their profile text is not translated |
| **D. Channels** | Complete | Verified mark, country, About with figures and links, subchannels, series, content in sections, related channels | No playlists of a channel; podcasts and broadcasts are not tied to a channel |
| **E. Search** | Complete | One index with Arabic normalisation over content, channels, courses, questions, podcasts, episodes, series, people, countries, representatives, sections and broadcasts; suggestions while typing; recent and trending searches; ten filters; correction of a misspelled word; highlighting; pages | Member playlists are private and are not searched. The index is a table read with pattern matching, not a search engine |
| **E. Personal library** | Complete | One page for favourites, watch later, continue watching, history, followed channels and scholars, saved series and playlists; private playlists; preferences for recommendations and notifications | No downloads |
| **E. Recommendations** | Complete | Simple rules with a stated reason for each item (followed channel or scholar, saved series, chosen sections and languages, history, country, popularity); two personal sections of the home page | No AI call is involved |
| **E. Notifications** | Complete on the site and by e-mail | A bell with the unread count, a notification page, mark as read, preferences per kind; reminders for upcoming broadcasts; announcements from the dashboard; e-mail when the server is configured and the member chose it | **Web push was not built** |
| **E. Editorial workflow** | Complete | Draft, under review, approved, scheduled, published, unpublished (back to draft), archived; approval by a reviewer as a condition when switched on; a history per item; source, warning, references and surah on an item | Availability by country is not enforced: an item has a country of origin only |
| **E. Islamic content pages** | Complete | A Quran page with the 114 surahs, and pages for knowledge, Hajj and Umrah, family, and Ramadan that administrators compose from sections; a Ramadan season that leads the home page between two dates | The pages are composed by administrators; nothing is filled in automatically |
| **F. Reports** | Complete | Members, active members, registrations, views, watch time, most viewed items, most followed channels, countries, languages, uploads and conversions, applications, for a chosen period; all from the database | Watch time is counted from this version on, by the platform's own player; active members are counted from this version on |
| **F. Search engines** | Complete | Titles and descriptions per page, Open Graph and Twitter tags, canonical and alternate links per language, structured data, sitemaps, `robots.txt`, private pages kept out; a page of tags for programs that draw link previews | Link previews need one optional rule at the web server (setup guide, 8.3) |
| **F. Performance** | Measured | The scripts of the first screen, the first paint of every page and the texts of a page were reworked after measuring; the numbers are in `docs/PERFORMANCE.md` of the frontend and in the report, section 8 | No load test was run. Nothing here claims a number of simultaneous users |

**At the first start of this version** a database of Phase B gets four more sections on its home page, each once; `Seed__Home__ApplyRecommendedLayout=false` for that start keeps the page as it is (setup guide, 2.6). The 249 countries, the new permissions and the roles `Representative` and `Reviewer`, the new settings and the search index of the existing content are added at that start as well.

In numbers: 29 new tables and 27 new columns in four migrations that drop nothing; 118 new endpoints (390 in all) and two health addresses; 1,059 new interface texts in each of the 30 languages (2,843 in all); backend tests 545 unit and 196 integration, the latter on SQLite and on SQL Server 2022; 906 frontend tests in 85 files; 70 scripted browser steps for these phases and the regression of the earlier deliveries on the final build; every page opened in 30 languages; and the upgrade of a Phase B database with data, three ways, without a lost row (report, sections 5 and 7).

## The delivery before it (1 January 2027): platform expansion, Phase B

The brief "Global Premium Platform Expansion" is built in six phases (A: inspection and plan; B: home page, announcement, navigation, cards, home management; C: media and series; D: countries, representatives, people, channels; E: discovery and the member; F: performance, SEO, final checks). Phases A and B were done with that delivery; Phases C to F are the section above.

| Part of Phase B | State | Left to a later phase |
| --- | --- | --- |
| Beta announcement bar with a feedback form and its two dashboard pages | Complete | Notifying someone of new feedback (E) |
| Cinematic hero: two layouts, phone picture, featured item or broadcast, on-demand preview clip, language targeting | Complete for the data that exists | Country of origin and presenter on a banner (D); uploading and processing preview clips (C) |
| Home page sections: 13 rules, 5 card styles, filters, 33 templates, schedule, language targeting, empty and repeated lists left out, a cap, sections that arrive while the visitor scrolls | Complete | Targeting by country (D) |
| Cards and rails for content, channels, podcasts, episodes and broadcasts | Complete | Series, scholar and country cards; watch progress on cards (C, D) |
| Navigation: nine entries, three panels, a bottom bar on phones, a Discover page | Complete | The entries "Countries" and "Scholars" (D) |
| Watch later: button, list, personal section | Complete | History, playlists, continue watching (C, E) |
| Management of the home page: one list with drag and drop, keys and buttons; templates; page settings | Complete | — |
| The first screen: the announcement, the banners and the sections are drawn with the page instead of after it; measured against the Phase 2 delivery (report, sections 3.8 and 8.2) | Complete for what this phase adds | The performance work of the whole platform, and the list pages on a phone (F) |

**At the first start of this version the home page is arranged once** with the fifteen recommended sections; your blocks keep their order and state, your rows stay, and the content showcase moves to the end, switched off. `Seed__Home__ApplyRecommendedLayout=false` for that start keeps the page as it is (report, section 2).

In numbers: 5 new tables and 18 new columns in one migration; 18 new endpoints (272 in all); 178 new interface texts in each of the 30 languages (1,784 in all); 40 new backend unit tests and 12 new integration tests (349 and 170 in all, the latter on SQLite and on SQL Server 2022); 112 new frontend tests (704 in all); 24 scripted browser steps for this phase; the regression of the earlier deliveries on the final build; and the upgrade of a Phase 2 database with data, three ways, without a lost row (report, sections 5.3 and 7).

## Before that (31 December 2026): Phase 2, five features

Five features were added to the platform, and nothing else: no page, endpoint, table or row of the earlier deliveries was removed or changed in meaning, and subscriptions, payments and donations were not touched. `docs/PHASE2_IMPLEMENTATION_REPORT.md` lists every point of the brief with what was done and how it was checked, the files, the migration, the 45 new endpoints, the test results in four separate groups (tested, simulated, needs your credentials, not tested), the configuration of the AI provider, of Google and of Apple, and the deployment steps.

| Feature | State | What stands between it and production |
| --- | --- | --- |
| 1. Favourites and channel following | Complete. Tested through the API, the database and a real browser | Nothing |
| 2. The assistant, with approved references | Complete. Everything around the model was tested; **the model was a local stand-in** | An AI provider (key and model), references added in the dashboard, and your own trial of the answers with the real model (report, section 9) |
| 3. Real-time comments on live broadcasts, with moderation | Complete. Tested with three browsers, two API processes on one database, a restart with viewers connected, and 800 connected listeners | A proxy that passes the WebSocket (setup guide, 8.2), or the comments arrive with a delay of up to six seconds |
| 4. Prayer-time bar under the main menu, with the Adhan | Complete. The calculation was compared with a second implementation; position, phone and the moment of a prayer were emulated in Chrome | An Adhan recording you may use (the site ships none and plays a tone until one is set) |
| 5. Sign-in with Google and Apple | Complete. Token verification and every account rule were tested; **Google and Apple were a local stand-in** | A Google OAuth client and an Apple Services ID (report, sections 10 and 11) |

Until an AI provider and the client ids are configured, the assistant's button and the two sign-in buttons are not shown, and nothing else is affected.

In numbers: 14 new tables and 3 new columns in one migration that only adds; 45 new endpoints (254 in all) and one WebSocket hub; 366 new interface texts in each of the 30 languages; 13 new backend unit tests and 34 new integration tests (309 and 158 in all, the latter on SQLite and on SQL Server 2022); 80 new frontend tests (592 in all); 59 scripted browser steps for the five features; and the whole regression of the earlier deliveries on the final build (report, 6.6).

## Earlier (30 December 2026): final stabilisation of the Podcast and Live Studio

The module of 29 December, made steadier, measured and checked harder. Nothing else was added: there is no new page, no new setting and no change to the database (no migration). The one new function is the one you asked for, podcasts in the site-wide search. The verification report has the figures behind every line of this section.

| You asked for | What was done | Checked by |
| --- | --- | --- |
| Improve live streaming stability for larger audiences | The API does about half the work per request of a viewer and no longer slows down with the size of the audience: 6,000 simulated viewers of one stream play without a stall on the two-core test machine, where the build of 29 December left nearly all of them stalled. Recording no longer makes the stream wait. The stream is now answered alike for every viewer, so a cache or CDN in front of the API can serve one copy to all; a tested nginx configuration is in `docs/SETUP.md`, 8.1 | U, I, A, L |
| Test concurrent viewers and longer broadcasts | Up to 9,000 simulated viewers; a real browser among 300 and among 2,000 simulated ones; a broadcast of one hour from a real browser, on air throughout, with a complete recording of 3,618 seconds and three renewals of the session on the way | L, B |
| Verify recording integrity after connection interruptions | A broadcast now survives close to two minutes without a connection (107 seconds were tried), a connection that is too slow, a restart of the API and an outage of the database without losing a second of its recording. Verified with a camera picture that numbers its seconds | U, I, A, B |
| Test real camera and microphone broadcasting where possible | No physical device exists in the workspace. With Chrome's synthetic devices: three cameras and microphones changed on air, a camera fed from a file with known content, and a camera that changes its picture size by itself. The last case broke the broadcast before and is handled now | U, B (synthetic devices) |
| Verify YouTube and Vimeo playback | **Not possible**: the workspace cannot reach either provider. Everything up to the provider's frame was verified, and the rules for recognising addresses were made one for both sides | U, I, A, B (up to the frame) |
| Improve mobile compatibility | A turned phone, a screen that stays awake, a player that retries, a player that fits a phone held sideways, notices for a slow connection and for sound older iPhones cannot play, fewer requests from watch pages | U, B (phone sizes in Chrome; no real phone) |
| Add podcasts to the global search | Podcasts and episodes are found by the search of the header | U, I, A, B |
| Preserve all existing functionality | All earlier tests and browser workflows pass on the final build | U, I, A, B |

**What a person sees that is new**

- In the studio: a notice when more than five seconds of the broadcast wait to be sent ("the connection is slow…"), and a notice on a computer that can only send Opus sound, which older iPhones cannot play. A turned phone gives viewers a break of two to three seconds instead of a broken picture.
- On the search page: two more groups of results, podcasts and episodes.
- On a phone held sideways: the player and the studio's preview fit the screen.
- For viewers: a live stream that is interrupted is taken up again by the player on every browser, also on those that play HLS themselves.

**What changed in the API, all of it additions**

| Address | Change |
| --- | --- |
| `GET /search` | two more lists in the answer, `podcasts` and `episodes` |
| `GET /live-broadcasts/{id}/state` | `pollSeconds`: how long a watch page should wait before it asks again (4 to 12, by the size of the audience) |
| `POST /admin/live-broadcasts/{id}/start` | `ingestTimeoutSeconds`: how long the API waits for a silent broadcast before it ends it |
| `POST /admin/live-broadcasts/{id}/segments` | one request may carry several parts of the recording, in order |
| `GET /live/{id}/index.m3u8`, `…/p{part}/init.mp4`, `…/s{number}.m4s` | answered alike for every caller: `Access-Control-Allow-Origin: *`, no `Vary`, no `Content-Language`. Every other address keeps the origins of `Cors:AllowedOrigins` |

**How the studio behaves on a bad connection now**

- What cannot be sent waits in order: as much of the broadcast as the API will still take after a silence (120 seconds unless `Live:IngestTimeoutSeconds` says otherwise) and at most 96 MB. It is counted by the time it took to record, so the notice in the studio shows real seconds. When the connection is back they are sent several at a time (up to eight parts or 6 MB per request), so the broadcast has caught up within a second or two.
- A request that got no answer is sent again unchanged until the API has it. Nothing arrives twice, nothing is skipped.
- After a restart of the API the same recording goes on in a new session; nothing that waited is thrown away.
- Beyond the limit, which only a connection that stays too slow can reach, the studio does not try to catch up: it continues from now, with a cut in the recording. After 120 seconds without anything arriving the API ends the broadcast and keeps the recording up to there.
- Ending a broadcast waits for what has not been sent yet, for as long as the API keeps accepting it.

**Interface texts**: two new texts in the dashboard, in all 30 languages (688 dashboard texts and 552 public ones per language). Arabic and English were written; the 28 others are machine drafts, as before.

**Defects found and fixed in this round**: nine in what was delivered on 29 December and one in this round's own new code, listed in the verification report, section 10. The ones that matter most: the stream stalled for nearly every viewer at 6,000 viewers; behind a cache or CDN viewers could be refused parts of the stream; a database outage or a restart of the API on air cost part of the recording; a camera that changed its picture size broke the broadcast until its end.

## 1. Summary

| Area | State |
| --- | --- |
| Everything the platform had before this round | Kept. All earlier tests and browser workflows pass on the final build, now on SQL Server |
| **SQL Server** | **Run for the first time**: migrations, integration tests, the whole API check, the browser workflows, and the upgrade of a database from the MVP with its data |
| Phase 1 stabilisation | Done; two defects that only SQL Server could show were found and fixed (2.2) |
| Mobile home page performance | Improved and measured: Lighthouse mobile 63–74 → 85–89 with picture banners, 89 → 95 without (2.1) |
| Podcast section, public and dashboard | Done and tested end to end |
| Live studio (camera and microphone of the browser) | Done. A real broadcast was sent from the studio page and played by separate browsers; the camera was Chrome's synthetic one (2.4, 2.9) |
| **Stability of the live studio** (this delivery) | Measured with thousands of simulated viewers, a broadcast of one hour and recordings checked second by second after interruptions; nine defects of the earlier delivery found and fixed (first section) |
| Podcasts in the site-wide search (this delivery) | Done |
| External live streams | Done. HLS tested end to end with a real live stream; YouTube and Vimeo implemented, playback not testable here (2.5) |
| Recording, and recording into podcast episode | Done and tested end to end |
| Interface texts of the new sections in 30 languages | Done; 28 of them are machine drafts awaiting review |
| Other Phase 2 features, Phases 3 to 5 | Not started |

## 2. This delivery

### 2.1 Phase 1 stabilisation (brief, section 1)

| Requirement | State | Evidence |
| --- | --- | --- |
| Build the entire backend | Done | Debug and Release, 0 warnings, 0 errors; also from the delivered archive in an empty folder |
| Generate and verify all EF Core migrations | Done | Eight migrations; no pending model changes; applied to SQL Server by the tool, by the application and by the SQL scripts, each ending in the same schema line for line |
| Test the backend against SQL Server | Done | 104 integration tests on SQL Server 2022; 687 checks over all 209 endpoints against the API on SQL Server |
| Connect the frontend to the real backend and SQL Server | Done | Every browser check of this round ran against `FadaaIqraa.API` (Release build, Production settings) on SQL Server |
| Run all backend, frontend, integration and browser tests | Done | Backend 211 + 104 (+ 104 on SQL Server); frontend 400; browser 328 scripted steps and the page sweeps (verification report) |
| Resolve all remaining Phase 1 issues | Done for defects; the open feature items are listed in section 5.2 with the reason for each | 2.2 |
| Improve mobile home page performance | Done | Measured before and after on the same machine, alternating: `docs/PERFORMANCE.md`, first section |
| Preserve all existing features and the current visual identity | Done | No page was redesigned; the earlier browser workflows (293 steps) pass unchanged |

**The upgrade of existing data** was tried in earnest: a database created by the original MVP code, filled through the MVP's own API (40 stations, members, content, a question), was upgraded on SQL Server with `dotnet ef database update` and, separately, with the SQL scripts. Every column of every table the MVP had holds the same values afterwards; members sign in with their old passwords; the whole API check passes on the upgraded database.

**Mobile home page.** What changed: the page no longer starts downloading pictures further down while the first banner picture is still on its way; cards in sideways rows ask for a picture of the size they are shown at instead of a larger one; and the sections under the first screen are drawn after the first paint instead of with it. Measured with picture banners: largest picture 4.9 s → 2.8 s and blocking time 590–865 ms → 318–424 ms on Lighthouse's simulated phone; on a throttled connection (slow 4G, processor four times slower) 2.9–3.4 s → 2.5 s and 321–448 ms → 61–92 ms. The target of 90 on the simulated phone is met without banners (95) and narrowly missed with two picture banners (85 and 89 in two series).

### 2.2 Found and fixed in this round

| Finding | How it was found | Fix |
| --- | --- | --- |
| The SQL scripts in `database/` failed when run with `sqlcmd -i` as the setup guide said: error 1934, nothing created. `sqlcmd` starts with `QUOTED_IDENTIFIER OFF`, and SQL Server refuses to create a filtered index in that state. `dotnet ef database update` was never affected. | Running the scripts on SQL Server for the first time | Each script now sets the session options it needs and runs with `XACT_ABORT ON`; the two scripts that hold native language names carry a byte order mark; the documented command has `-b -f 65001`. All four scripts were then run with `sqlcmd` from every state they are meant for. |
| A request whose visitor had left (page closed, navigation) was logged as an unhandled error with a stack trace and answered with 500. SQL Server reports a cancelled command differently from SQLite. | The API log of the browser runs on SQL Server | Such requests are recognised, logged as one information line and answered with 499; EF Core's connection errors are logged as warnings. Three tests. |
| Changing the quality or the camera while on air did not change the picture viewers received. Chrome's recorder keeps the format the camera was first opened with. | The browser workflow, which checks the size of the picture the viewer gets | The studio releases the camera before opening it again, or applies the new size to the running camera. Unit tests and the workflow. |
| The studio reported "reconnecting" twice for one interruption | A new unit test | Reported once per change |
| The dashboard's control buttons of the studio left the screen on a phone | Screenshots at phone width | Laid out as a grid on narrow screens |

### 2.3 Podcast section (brief, section 2)

| Requirement | State | Notes | Checked by |
| --- | --- | --- | --- |
| A dedicated podcast section on the public site and a management module in the dashboard | Done | Public: `/podcasts`, `/podcasts/{podcast}`, `/episodes/{episode}`. Dashboard: Podcasts, the episodes of a podcast, Podcast categories | U, I, A, B |
| Create, edit, delete and publish podcasts | Done | A podcast is a draft until it is published; unpublishing hides its episodes | U, I, A, B |
| Podcast series and individual episodes | Done | A podcast is the series; an episode belongs to one podcast and can carry a season and an episode number | I, A, B |
| Upload audio files | Done | MP3, M4A, AAC, OGG, WAV, FLAC and WebM audio; recognised by content, not by name; 500 MB by default (`Media:MaxFileUploadBytes`); progress bar; the duration is read from the file | U, I, A, B |
| Upload video files | Done | MP4, MOV, WebM and OGV; same rules. The file is stored and served as uploaded: there is no transcoding, so a visitor's browser must be able to play the format (MP4 with H.264 plays everywhere) | U, A, B |
| External audio and video addresses | Done | A direct link to a media file, an HLS playlist, or a YouTube or Vimeo link | U, I, A, B (media file) |
| Upload cover images | Done | For podcasts and for episodes, through the existing image field with crop and library | B |
| Titles, descriptions, hosts, guests and categories | Done | Presenters on the podcast, guests on the episode, categories shared with live broadcasts | I, A, B |
| Schedule episode publication | Done | The episode appears by itself at the chosen time | U, I, A, B |
| Mark episodes as featured | Done | Podcasts as well | I, A, B |
| Reorder episodes | Done | With the arrows of the dashboard list | I, A, B |
| Multilingual content across all 30 languages | Done | Titles and descriptions of categories, podcasts, episodes and broadcasts can be entered in every content language, with the existing translation editor; visitors get their language with fallback to Arabic. The interface texts of the section exist in all 30 languages | U, I, A, B (Arabic and English) |
| Play counts | Done (added) | Counted when playback starts; drives "Most played episodes" | I, A, B |

### 2.4 Live studio (brief, section 3)

Everything in this table was exercised in a browser with Chrome's synthetic camera and microphone. "B" therefore means: the software path works from the studio page to the viewer's screen. It does not mean that a physical device was involved; see 2.9.

| Requirement | State | Notes | Checked by |
| --- | --- | --- | --- |
| Broadcast from the computer or phone, camera and microphone, without external software | Done | The studio page of the dashboard; nothing to install | B (computer) |
| Select a camera and microphone | Done | Lists of the devices the browser reports; a change on air is applied without ending the broadcast | U, B (three synthetic cameras and three microphones, changed on air) |
| Preview the camera before going live | Done | Nothing is sent before "Go live" | B |
| Enable or disable the camera and microphone | Done | Also on air | U, B |
| Broadcast title and description, thumbnail, category | Done | In the broadcast's form, with translations | I, A, B |
| Start and stop live broadcasts | Done | | U, I, A, B |
| Schedule upcoming broadcasts | Done | A broadcast with a start time is listed under "Upcoming broadcasts". A camera broadcast still needs its person to press "Go live"; an external one starts and ends by its times | I, A, B |
| Monitor connection status | Done | "Connecting", "On air", "Reconnecting", "Broadcast stopped" in the studio; "Signal received" or "No signal" in the dashboard list | U, B |
| Current number of viewers | Done | In the studio, in the dashboard and on the watch page; the highest number is kept | I, A, B |
| Reconnect automatically after temporary interruptions | Done | Parts that could not be sent are sent when the connection returns; after a longer break the stream restarts by itself. A viewer's player goes on by itself after a break of a few seconds. After a break long enough for the page to show its waiting notice (no picture for eight seconds), and after a restart of the API, the picture is back on the page by itself and the viewer presses play again | U, I, B (31 and 107 seconds without a connection, a connection too slow for the picture, restarts of the API and of SQL Server on air: no second of the recording lost) |
| Record broadcasts | Done | Switch per broadcast; the recording is a complete HLS recording in the media storage | I, A, B (checked with ffprobe) |
| Convert recorded broadcasts into podcast episodes | Done | A draft episode with the texts, translations and thumbnail of the broadcast | I, A, B |
| The broadcast must actually reach public viewers | Done | Played by a separate browser process on a computer-sized and a phone-sized screen, about six seconds behind the camera | B |
| Choice of quality (360p, 720p, 1080p) | Done (added) | To fit the connection of the device that sends | U, B |
| Take a broadcast over from another window or device | Done (added) | "Continue the broadcast here" | U, I, B |

### 2.5 External live streaming (brief, section 4)

| Requirement | State | Notes | Checked by |
| --- | --- | --- | --- |
| HLS (`.m3u8`) streams | Done | Played by the platform's player | U, I, A, B (a real live stream from another origin) |
| YouTube Live | Done, **playback not tested** | The link is recognised and shown in YouTube's own frame (the privacy-enhanced address). YouTube cannot be reached from the workspace, so the frame was created with the right address and its content never loaded | U, I, A, B (recognition and address only) |
| Other providers | Vimeo (videos and events) and direct links to media files. **Others are not supported** (Facebook, Twitch and so on): their address is refused when saving, rather than accepted and not played | U, I, A; B (media file) |
| Add and edit live stream addresses | Done | | I, A, B |
| Preview supported streams | Done | Inside the form, before saving | B (HLS) |
| Set broadcast status | Done | Scheduled, on air, ended | I, A, B |
| Schedule start and end times | Done | The server sets an external broadcast on air and ends it at its times | I, A |
| Upload thumbnails | Done | | B |
| Publish or unpublish broadcasts | Done | "Show" and "Hide" | I, A, B |
| Switch between camera and external stream | Done | In both directions, also on air; the viewers' pages show the new source without reloading, and its player starts with a press on play | I, A, B |

### 2.6 Public podcast and live section (brief, section 5)

| Requirement | State | Notes | Checked by |
| --- | --- | --- | --- |
| Live now, Upcoming broadcasts, Previous broadcasts | Done | On `/live` and on the podcast page; a section without content is not shown | U, I, A, B |
| Latest episodes, Featured podcasts, Popular episodes, Podcast categories | Done | Also "Featured episodes" and "All podcasts" | U, I, A, B |
| Audio and video players | Done | The existing players, extended: HLS, files, YouTube and Vimeo frames; one player at a time, nothing loaded before play | U, B |
| Live indicators | Done | On cards, on the watch page, in the header of the home page section | U, B |
| Podcast and episode details pages | Done | | U, B |
| Search and filtering | Done | Episodes by text, category, audio or video, latest or most played. The site-wide search of the header does not include podcasts yet | U, I, A, B |
| Responsive mobile and desktop layouts | Done | | B, page sweep at 390, 768 and 1440 px |
| The home page shows active live broadcasts by itself | Done | A section directly under the opening of the home page while a broadcast is on air, whatever sections the page is set to show; gone when none is | U, I, B |
| The watch page follows the broadcast | Done (added) | Scheduled → on air → recording, and a change of source, without reloading | U, B |

### 2.7 Administration and permissions (brief, section 6)

| Requirement | State | Notes | Checked by |
| --- | --- | --- | --- |
| Only authorised administrators start and manage broadcasts | Done | Six permissions: `podcasts.view`, `podcasts.manage`, `podcasts.publish`, `live.view`, `live.manage`, `live.broadcast`. Enforced by the API; the dashboard only follows | I, A, B (a member gets 403 on five calls and the "not permitted" page) |
| Normal users watch published broadcasts | Done | No account needed | I, A, B |
| Full podcast and broadcast management in the dashboard | Done | | B |
| Validation and error handling | Done | In the forms and on the server; refusals carry a code and a translated message | U, I, A |
| Activity logging | Done | Every change of a category, podcast, episode or broadcast, including starts, stops, source switches and schedule events | I, A, B (rows counted in SQL Server) |

### 2.8 Technical requirements (brief, section 7)

| Requirement | State |
| --- | --- |
| .NET backend, Clean Architecture | Done. Entities and rules in Domain, services in Application, storage and persistence in Infrastructure, controllers and the worker in API; no new dependency |
| React and TypeScript frontend | Done. One new dependency was already there (hls.js); none was added |
| SQL Server, EF Core migrations | Done. One additive migration, `AddPodcastsAndLive`; run on SQL Server |
| All 30 supported languages, RTL and LTR | Done. 210 new interface texts in each language; pages checked in all 30 for missing texts, direction and overflow |
| Light and dark modes | Done. Contrast and accessibility checks in both |
| Responsive design; the existing platform design | Done. The new pages are built from the existing components |
| Integrate with the existing media library | Done. Audio and video files are library items with their own tabs, usage and delete protection; covers and thumbnails use the existing image field |
| No mock implementations | Done. Nothing in the delivery simulates a stream, a viewer or a recording |

### 2.9 What the live studio does not do, and what was not tested

**By design, in this version**

- One quality per broadcast, chosen by the broadcaster; no adaptive bitrate and no transcoding.
- A delay of six to ten seconds. No real-time conversation with viewers; no chat.
- The stream is held in the memory of one API process: one instance, or the live addresses routed to one instance. The price of needing no media server.
- Broadcasting needs a browser that records MP4 with H.264: Chrome and Edge 126 or later, Safari. Not Firefox, which can watch.
- Screen sharing, several cameras at once, overlays and guests by link are not part of the studio.
- A camera broadcast that has ended cannot go on air again; a new broadcast is created.
- The recording keeps what was sent. Since 30 December an interruption of the studio's connection of close to two minutes, a slow connection, a restart of the API and an outage of the database leave no cut; a change of camera, microphone or quality, a turned phone and a reloaded studio page leave a cut of two to three seconds, and a longer interruption a longer one.
- A recording in which the camera, the microphone or the quality was changed consists of several parts. Browsers play it through; tools built on `ffmpeg` read only its first part correctly (verification report, 4.4).

**Not tested, because the workspace cannot**

- A physical camera and microphone, on any computer.
- Any phone, as camera or as viewer. "Phone" in the checks means Chrome at the size of a phone screen.
- Safari, Firefox and Edge, as broadcaster or as viewer.
- iPhone playback of a stream sent from Chrome on Linux (Opus sound).
- YouTube and Vimeo playback.
- More than one real viewer at a time (thousands were simulated); a broadcast longer than one hour.
- A real network between broadcaster, server and viewers: everything ran on one machine. Interruptions were made by switching the browser's network off and slowing its upload.
- A commercial CDN in front of the stream; nginx was used as the cache.

How to try each of these is in `docs/SETUP.md`, section 6.

## 3. Earlier deliveries

### 3.1 Added on 29 December (second delivery)

| Item | What it is | Checked by |
| --- | --- | --- |
| Session renewal | Two page loads in quick succession, or a duplicated tab, no longer end the session. The server accepts a refresh token that was exchanged a moment ago once more (`Auth:RefreshTokenReuseGraceSeconds`, 30 seconds by default, 0 switches it off); every reason to distrust the session closes that window at once. | U, I, A, B |
| Early request for the home data | The first page asks the API for the home data while its scripts are still loading and tells the browser about the first banner picture. | U, B, measured |
| A member's own profile picture | Uploaded, replaced and removed on the account page; shown in the header; personal, not part of the media library. | U, I, A, B |
| Picture of a channel category | In the category form; shown on the channels page. | U, I, A, B |
| Content rows on the home page | Rows composed by hand or filled automatically, with title, order, schedule and translations. | U, I, A, B |
| S3 storage against an emulator | The whole API check with images in an S3-compatible emulator. Repeated in this round with the audio and video files of episodes and the recording of a live broadcast in the bucket (687 checks). | A |

### 3.2 Restored on 28 December

These were in the frontend delivered on 15 December and missing from `FadaaIqraa-Frontend-Multilingual-Final`. They were brought back on the multilingual contract and translated into all 30 languages.

| Feature | Where | Checked by |
| --- | --- | --- |
| A list of all lessons: choose a course, see and manage its lessons, publish and unpublish | Dashboard → Lessons (`/admin/lessons`) | U (6), B (6) |
| The digital library as its own dashboard section: content limited to books and articles, with its own "add" | Dashboard → Digital library (`/admin/library`) | U (8), page sweep |
| The suggested structure of station categories: a preview of eleven categories for the forty stations, applied through the API with one confirmation; the public station page hides categories without stations | Dashboard → Station categories; public `/stations` | U (6), B (5) |

## 4. Phase 1, item by item

### 4.1 Performance (brief, section 2)

**Frontend**

| Requirement | State | Notes | Checked by |
| --- | --- | --- | --- |
| Lazy loading of pages and components; route-based code splitting | Done | Every route except the home page is loaded on demand; the dashboard, the form libraries, the crop dialog, the library picker and hls.js are separate files | measured (`docs/PERFORMANCE.md`) |
| Load images only when necessary | Done | Images below the first screen load when they come near it | B |
| WebP and AVIF | Partly | Every uploaded image is stored and served as WebP. AVIF is not produced: the image library the backend uses (SkiaSharp) has no AVIF encoder. | I, B |
| Responsive image sizes | Done for uploaded images | Six widths are stored; the browser picks one through `srcset` and `sizes`. An image given by an external address is shown as it is. | U (5), B |
| Image placeholders while loading | Partly | The place of an image is held at its final size on a neutral ground, so nothing moves when it arrives. There is no blurred preview. | measured (layout shift) |
| Avoid unnecessary re-renders, dependencies and large libraries on the home page | Done | The home page needs 7 script files (185 kB with Brotli); no new runtime dependency was added to the frontend in Phase 1 | measured |
| Cache frequently accessed data; prevent duplicate requests | Done | Server data is cached and deduplicated by TanStack Query; public settings are shown from the last visit while they are fetched again | U |
| Pagination and infinite scrolling | Pagination done | Lists are paged everywhere, including the media library. There is no infinite scrolling. | U, B |
| Cancel outdated search requests; debounced search | Done | As in the received version | U |
| No video loaded before play; no autoplay on the home page; one player at a time | Done, with one qualification | The home page has no player. Players ask the browser for the file's metadata only (`preload="metadata"`) until play is pressed; hls.js is fetched only on a page that plays an HLS stream. | B |
| Slow connections and low-end phones | Measured and improved in this round | Loads were measured with a slow 4G profile and a slowed processor before and after the change of this round (2.1); see the performance report | measured |

**Backend**

| Requirement | State | Notes | Checked by |
| --- | --- | --- | --- |
| Asynchronous code, DTO projections, `AsNoTracking`, pagination, cancellation tokens | Done | As in the received version; the new services follow the same rules | I |
| Avoid N+1 queries | Done | New lists (media usage counts, subchannel counts, banner stations) are single queries | I |
| Appropriate caching | Done | Server-side cache of the 28 anonymous read endpoints (21 before this round), dropped on any successful write; the playlist, segments and state of a live broadcast are never cached | I (10), A |
| Avoid returning unnecessary data; optimise response times | Done | Responses are compressed with Brotli or gzip, except on the authentication endpoints | I, A, measured |
| Database indexes where necessary | Done for what was added | New foreign keys and lookups are indexed: the parent of a station, the links of a station, images by address token, by date and by kind, banners by state and order, sections by key | schema comparison |
| Optimise SQL Server queries | Run on SQL Server; not tuned beyond the indexes above | Every query of the tests, the API check and the browser workflows now runs on SQL Server 2022 without an error; the one warning EF Core writes is at the first start, when it looks for a database that does not exist yet. Timed on SQL Server on the test machine: without the cache, lists and lookups take 1.4 to 11.8 ms, the data of the podcast page 27 ms and the data of the home page 57 ms; from the cache, 0.2 to 0.5 ms (`docs/PERFORMANCE.md`). No query plan was studied and no load test was made. | I, A, B |
| Background processing must not block requests | Done for what exists | One background worker (new in this round) looks every five seconds for scheduled external broadcasts to start or end and for camera broadcasts whose studio is gone; it runs beside the requests and a failure of one pass is logged and tried again. Image conversion still runs inside the upload request and occupies one processor core while it lasts: about 1.7 seconds for a 12-megapixel photo with its six copies on the two-core test machine. Audio and video files are copied to the storage as they are, without conversion. | I, measured |

**Targets**

| Target | State |
| --- | --- |
| Lighthouse performance 90 or more on desktop | Met on every page measured (98 to 100); figures and conditions in `docs/PERFORMANCE.md` |
| Prevent layout shifts | Met on the pages measured (cumulative layout shift between 0.000 and 0.032). One shift that the early request introduced on slow connections was found by measuring and removed before delivery. |
| Lighthouse performance on a phone (not a target of the brief, which names desktop; asked for in this round) | Home page without banners: 95. With two picture banners: 85 and 89 in two series, up from 63 and 74. Largest picture after 2.8 s instead of 4.9 s on Lighthouse's simulated phone. Figures, conditions and what limits the rest: `docs/PERFORMANCE.md`, first section |
| Measure before and after | Done for the frontend (received build against this build) and for the backend's cached reads |

### 4.2 Interface (brief, section 3)

The brief asks to improve the existing design without replacing it. What was done is listed; no page was redesigned.

| Item | State | Checked by |
| --- | --- | --- |
| Light and dark themes, chosen by the visitor or following the device, in the public site and the dashboard | Done | U, B, page sweep in both themes |
| Text contrast at WCAG AA in both themes | Done on the pages audited; see the report for which | contrast audit |
| Dashboard: collapsible sidebar, breadcrumbs on every page, theme switch in the phone drawer | Done | U, B |
| No horizontal overflow, correct direction, no untranslated text, on every page in all 30 languages | Done at 1440 px in all 30 languages, and at phone and tablet width in a sample | page sweep |
| Loading, empty and error states on the new pages | Done | U, B |
| Consistent cards, spacing and typography across the new pages | Done by reusing the existing components; judged from screenshots, not by a designer | screenshots |
| A full visual redesign in the manner of streaming platforms | Not done | Out of scope of "do not drastically change the current design"; needs a design decision first |

### 4.3 Channels and subchannels (brief, section 4)

| Requirement | State | Notes | Checked by |
| --- | --- | --- | --- |
| Main channels with subchannels, managed dynamically | Done | Two levels | U (15), I (12), A, B (12) |
| Name, description, logo, cover image | Done | Logo and cover are uploaded or picked from the library | B |
| Parent channel | Done | With the rules: no third level, not its own parent, a channel with subchannels cannot become one | I, A, U |
| Live stream | Done | As before: a stream address and the launch status | B |
| Videos, programmes, lectures | Done as one content list | The channel page lists the channel's content with filters by type and by the channel's programmes (its sections). There are no separate "programmes" and "lectures" rows. | B |
| Categories | Done | A subchannel takes and follows the category of its main channel | I, A |
| Available languages | Done | The languages of the channel's published content | I |
| Views | Done | The sum of the views of the channel's content | I |
| Display order, and reordering from the dashboard | Done | Arrows in the list of main channels or of one channel's subchannels | U, A, B |
| Publication status; activate, deactivate, publish | Done | Visible or hidden, and planned or launched. Hiding a main channel hides its subchannels and their content. | I, A, B |
| Social media links | Done | Website, YouTube, X, Facebook, Instagram, Telegram, WhatsApp, TikTok | U, I, A, B |
| Create, edit, delete | Done | A channel that still has subchannels cannot be deleted | I, A, B |
| A page for every main channel and subchannel: cover, logo, information, live broadcast, content, related subchannels | Done | A subchannel's page names its main channel and links back | U, B |
| **Followers and the follow button** | **Not done** | Needs the following module of Phase 2. No button is shown. | — |
| **Free or premium access** | **Not done** | Needs the subscription module of Phase 2. No mark is shown. | — |
| Featured, latest and popular videos as separate rows on the channel page | Not done | The content list can be ordered by latest or most viewed instead | — |

### 4.4 Image upload and media management (brief, section 5)

**Where images can be uploaded**

| Place | State | Notes |
| --- | --- | --- |
| Main channel and subchannel logos, channel covers | Done | |
| Home page banners | Done | |
| Video thumbnails, lecture thumbnails, programme covers | Done | The picture of a content item of any type, and of a course |
| Academy logos (and covers) | Done | |
| Profile pictures | Done | Staff upload a user's picture from the dashboard. Every signed-in person, members included, uploads their own on the account page; it is shown in the header. A member's picture is personal: it is not listed in the media library and is deleted when replaced or removed. |
| Branding logos of the platform | Done | The favicon stays an address, because uploads are stored as WebP |
| Promotional images | Done | Any image can be uploaded to the library as "general" or "banner" and used by address |
| Category images | Done for channel categories; not for the other two kinds | A channel category has a picture, shown beside its heading on the channels page. Content sections and question topics have none: no page of the current design would show it, and a field without a place to appear would be decoration in the data only. |
| Lecturer pictures, learning path covers, subscription package images, competition covers | Not applicable yet | These features belong to Phases 2 to 4. The upload field and the storage are ready for them. |

**The upload experience**

| Requirement | State | Notes | Checked by |
| --- | --- | --- | --- |
| Upload from the device | Done | | U, B |
| Drag and drop | Done | On every image field and on the library page | U, B |
| Preview before uploading | Done where the image is cropped | The crop dialog shows the picture before anything is sent. The two branding logos and uploads made directly in the library are sent as chosen, without a preview step. | U, B |
| Progress indicator | Done | | U, B |
| Replacement and removal | Done | | U, B |
| Cropping | Done | Square for logos and profile pictures, 16:9 for covers and thumbnails, 21:9 for banners; drag and zoom | U, B |
| Resizing | Done on the server | Longest side limited to 2560 px, plus the smaller copies | I, B |
| File size and file type validation | Done | In the browser before sending, and on the server by the content of the file | U, I, A, B |
| Clear success and failure messages | Done | In all 30 languages | U, B |
| Dimension recommendations | Done | Shown under each field for its kind | U |
| JPG, JPEG, PNG, WebP | Done | | I, B |
| External addresses as an optional alternative | Done | | U, B |

**Storage**

| Requirement | State | Notes | Checked by |
| --- | --- | --- | --- |
| Local storage for development | Done | | I, A, B |
| AWS S3 or compatible storage for production | Done; run against an emulator, **not against AWS itself** | The complete API check passed with images stored in an S3-compatible emulator (moto 5.2.7): upload, smaller copies, content type and cache header as served, replace, delete. The bucket has to allow public reads (setup guide, section 7). | U (3, `S3MediaStorageTests`), A |
| Configurable providers; no code change to switch | Done | `Media:Provider`. For images that already exist, copy the files and call the address update once (backend README). | I, A |
| Automatic optimisation, WebP conversion | Done | | U (13), I |
| Thumbnails and multiple sizes | Done | 160, 320, 640, 960, 1280 and 1920 px | U, I, B |
| Unique file names | Done | A random folder per image | I |
| Image metadata | Done | Dimensions, sizes, format, description, kind, who uploaded it and when. Camera metadata is removed from the file. | I |
| Cleanup of unused files | Done on demand; automatic for personal pictures | Files are removed when an image is deleted or replaced; the library lists the images nothing uses and deletes them when asked. A member's own picture is removed by itself when it is replaced or taken away. | I, A, B |
| CDN compatibility | Done | A public base address, unchanging file names, a one-year cache header. Not run behind a real CDN. | I |
| No image bytes in SQL Server | Done | The database holds one row of metadata per image | schema |

**Media library**

| Requirement | State | Checked by |
| --- | --- | --- |
| Browse, search, filter by type, preview | Done | U (16), I, A, B (28 in all for upload and library) |
| Upload several images | Done | U, B |
| Reuse an existing image | Done | U, B |
| Replace an image everywhere | Done | U, I, A, B |
| Delete unused images | Done | U, I, A, B |
| Dimensions, file sizes, where an image is used | Done | U, I, A, B |
| Lazy loading and pagination | Done | U, B |
| Validation on the backend; only authorised users | Done | I, A, B |

### 4.5 Home page (brief, section 6)

| Requirement | State | Notes | Checked by |
| --- | --- | --- | --- |
| Hero banner: image, title, description, "Watch now", "Learn more" | Done | | U (18), I (18), A, B (12) |
| Hero banner: live indicator | Done | Shown only while the linked channel is live and has a stream | I, U |
| Hero banner: content category | Partly | The banner shows the linked channel, not a category | U |
| Hero banner: premium indicator | Not done | Optional in the brief; needs Phase 2 | — |
| Banners controlled by administrators, with scheduling and manual order | Done | | I, A, B |
| No heavy video background | Done | Banners are pictures | — |
| Sections: reorder, enable and disable, schedule | Done | For the six sections of the home page | U, I, A, B |
| Sections: select featured content | Done, as before | Through the "featured" mark of a content item | B |
| Sections: number of displayed items | Done, as before | In the settings, for stations and the three content rows | A |
| Sections: automatic or manual selection | Done through content rows | A row is either composed by hand or filled automatically (latest or most viewed, optionally one content type and one channel), and can be changed from one to the other. The six built-in sections keep their fixed way of choosing: the featured row by hand through the "featured" mark, latest and most viewed automatically. | U (11), I (7), A, B (5) |
| Rows: number of items, order, on and off, schedule | Done | Up to 12 rows of up to 50 items | U, I, A, B |
| Empty sections are not shown | Done | | U |
| Horizontal rows with swipe on phones, "view all", lazy loading | Done | The built-in rows become swipeable rails on phones, as before. The added rows are one line at every width: swiped on phones, moved with arrows or the keyboard on wider screens. Rows are drawn when they come near the screen. | measured, U, B |
| Rows for: continue watching, featured subchannels, recommended, programmes and series, learning paths, audio library, featured lecturers | Not done | Each depends on a feature of Phases 2 to 4 (watch history, recommendations, learning paths, lecturers, audio library). The brief's own rule applies: no empty sections. | — |

## 5. What is left

### 5.1 In the podcast and live sections

1. **The studio with real devices.** A physical camera and microphone, a phone as the camera and as a viewer, Safari and Edge. The procedure is in `docs/SETUP.md`, section 6. Until that is done, the accurate description of the studio is: it works from Chrome with a synthetic camera to separate viewers on the same machine, and it has been pushed hard there.
2. **YouTube and Vimeo playback**, seen once on a network that reaches them.
3. **Sound-only broadcasts on a real device.** A device without a camera goes on air with its microphone alone. This was tried once with a probe (the synthetic microphone, every camera request refused): the stream reached a viewer and the recording held sound only. It is not part of the repeated workflow and was not tried on a real device.
4. **Review of the 210 new interface texts** in the 28 machine-drafted languages.
5. ~~Podcasts in the site-wide search of the header.~~ Done on 30 December.
6. **A run against the real S3 service and a CDN.** The emulator run of this round covered images, audio and video files and a live recording; AWS itself was not used.
7. What the studio does not do by design (2.9), should it be wanted later: several qualities with transcoding and a shorter delay (both need a media server or a streaming service behind the API), more than one API instance for the stream itself (a shared store for the running stream), screen sharing, guests. ~~Chat.~~ Comments on broadcasts were added in Phase 2 and work across several API instances.
8. Not asked for and natural next steps: an RSS feed per podcast for podcast applications; reminders for upcoming broadcasts (part of Phase 3 of the plan).

### 5.2 Inside Phase 1

Running on SQL Server, the first item of this list in the previous delivery, is done. What remains are feature items, none of them a defect:

1. ~~Followers with the follow button.~~ Done in Phase 2. The free/premium flag of a channel and of a banner waits for the subscription module.
2. A run of the S3 provider against the real service you choose, and of the file addresses behind your CDN.
3. Review of the machine-drafted interface translations by native speakers (190 texts of Phase 1, the 210 of the podcast and live sections and the 366 of Phase 2, in 28 languages).
4. AVIF copies beside WebP. The image library of the backend (SkiaSharp) has no AVIF encoder; adding one means another native library. WebP is served to every browser the platform supports.
5. Pictures for content sections and question topics. No page of the current design shows one; it needs a design decision first.
6. Smaller items marked "partly" in section 4: a blurred preview while an image loads, infinite scrolling instead of pages, a content category on the banner, separate rows for featured, latest and popular videos on a channel page.
7. A decision on the renewal window of 30 seconds (3.1). It is a setting; nothing has to be built.

## 6. Not started: the other features of the earlier enhancement plan

In the order of the enhancement brief of December. Done since that brief: favourites and following, the assistant with references, comments on live broadcasts, the prayer-time bar, sign-in with Google and Apple (Phase 2); and with the expansion: profiles of scholars and presenters, advanced search, subtitles in several languages, reminders for broadcasts, reports, countries and representatives, the performance pass.

**Phase 2** — subscription packages; supporter programme; payment management and a payment provider. These were excluded by instruction.

**Phase 3** — learning paths; an audio library of its own; a programme guide for live broadcasts.

**Phase 4** — search in video transcripts; competitions; achievements; certificates. Voice for the assistant.

**Phase 5** — Kids Mode as a protected mode (the family page exists; a locked mode for children does not); an interactive global map; partnerships and institutions.

## 7. Open items

Listed so they are not forgotten:

- Password recovery and verification of e-mail addresses. The platform can now send e-mail (notifications), but neither flow was built. Because addresses are not verified by the platform, an account with a password is never linked automatically to a Google or Apple identity with the same address; its owner links it by hand from the account page.
- Sessions in HttpOnly cookies. The backend returns tokens in the response body, so the frontend keeps the refresh token in `sessionStorage`; the frontend README explains the risk and the change needed.
- Web push notifications.
- Uploading directly from the browser to the bucket; more than one audio track per video; pictures over the seek bar; DRM; downloads.
- A search engine behind the search (the index is a table in SQL Server).
- A load test, and tests in browsers other than Chrome, on real phones, and with a screen reader.
- Review of the 28 machine-drafted interface translations by native speakers.
