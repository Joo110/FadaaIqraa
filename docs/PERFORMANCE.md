# Performance report

The newest measurements are in the first section: what the five features of Phase 2 added to the pages, measured on 30 and 31 December 2026. The section after it is the mobile home page before and after the stabilisation round, measured on the evening of 29 December 2026 with the API on SQL Server. The sections after it are the record of the two earlier deliveries of Phase 1 (29 December at midday and 28 December), measured with the API on SQLite; one experiment (covers uploaded through the media library) was only run on the 28th.

Read the conditions before the numbers. They are laboratory figures from one small machine. They are good for comparing two builds measured in the same session. They do not predict what a visitor in a particular place will see.

## Phase 2: what the five features cost

Phase 2 puts three things on every public page: the prayer-time bar under the menu, the round button of the assistant (only while the assistant is switched on) and the hearts on the cards. The rule for all three was that the first screen must not wait for them.

- **The prayer bar** is a chunk of its own, requested alongside the page; the first paint does not wait for it. Its height is reserved in the layout from the start, so the content below does not move when it arrives. Its calculation runs once a day, and once more when the place or the method changes.
- **The list of cities** (86 kB compressed) is requested only when a visitor opens the city search.
- **The assistant's window** is requested when the button is pressed. While the assistant is off, there is no button and nothing is requested but its status.
- **The comments** bring the SignalR client only to the page of a broadcast that is on air.
- **Google's and Apple's scripts** are requested only on the login and registration pages, and only for a provider the backend reports as configured.
- **The hearts** need one request after sign-in for everything a member saved; a visitor who is not signed in causes none.

Scripts, compressed with Brotli, production builds of the previous delivery and of this one made the same way:

| | Before | Now |
| --- | --- | --- |
| What the home page loads first | 188.9 kB | 197.5 kB |
| The chunk the other public pages share | 11.3 kB | 19.3 kB |
| Style sheet | 12.6 kB | 13.6 kB |
| The prayer bar, a chunk of its own | — | 17.7 kB |
| The list of cities, on demand | — | 85.8 kB |
| The SignalR client, on the page of a broadcast on air | — | 12.4 kB |
| The assistant's window, on demand | — | 4.0 kB |

### Lighthouse, before and after

Lighthouse 13 in headless Chrome 158, on the build of the previous delivery and on this one in turns, against the same API and data: desktop preset (3 runs each) and the default phone preset with a slow processor and network (5 runs each). The home page was measured in four rounds and the page of a broadcast on air in two, in two sittings two and a half hours apart. Each cell gives the lowest and the highest median of its rounds. (A sitting in between was thrown away: a server that another check had left running on the port of the previous build answered there with an older build, so the "previous" figures of that sitting were not those of the previous delivery. The measuring script now refuses to start in that case.)

| Page and preset | Build | Score | First contentful paint | Largest contentful paint | Total blocking time | Layout shift | Requests | Transferred | Of that, scripts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Home, desktop (4 rounds) | previous | 100 | 0.26 to 0.28 s | 0.58 to 0.60 s | 5 to 10 ms | 0.030 | 32 to 33 | 1,570 to 1,571 kB | 207 kB |
| Home, desktop (4 rounds) | this | 100 | 0.26 to 0.27 s | 0.63 to 0.67 s | 4 to 19 ms | 0.024 | 34 to 35 | 1,601 to 1,602 kB | 236 kB |
| Home, phone (4 rounds) | previous | 90 to 94 | 0.97 to 1.02 s | 2.67 to 2.74 s | 168 to 288 ms | 0.000 | 29 to 30 | 1,303 to 1,304 kB | 207 kB |
| Home, phone (4 rounds) | this | 89 to 93 | 0.97 to 1.02 s | 2.77 to 2.86 s | 188 to 322 ms | 0.000 | 32 | 1,335 kB | 236 kB |
| A broadcast on air, desktop (2 rounds) | previous | 99 | 0.26 to 0.27 s | 1.02 to 1.03 s | 0 ms | 0.001 | 30 | 1,038 kB | 380 kB |
| A broadcast on air, desktop (2 rounds) | this | 98 | 0.26 to 0.27 s | 1.14 s | 0 ms | 0.001 | 37 | 1,095 kB | 432 kB |
| A broadcast on air, phone (2 rounds) | previous | 81 to 84 | 0.95 to 0.97 s | 3.84 to 3.96 s | 217 to 257 ms | 0.000 | 30 | 1,038 kB | 380 kB |
| A broadcast on air, phone (2 rounds) | this | 79 | 0.97 to 0.98 s | 4.32 s | 275 to 308 ms | 0.000 | 37 | 1,095 kB | 432 kB |

**What the numbers say.** On a desktop both pages keep their score to within a point. The home page shows its largest element 0.05 to 0.08 seconds later, the page of a broadcast 0.11 to 0.12 seconds later. On the phone preset, which slows the processor four times, the home page shows its largest element 0.03 to 0.19 seconds later in each of the four rounds; its score was lower in three of them (94 and 92, 92 and 89, 94 and 93) and higher in one (90 and 91), and the time its scripts hold the page differs between the builds by less than it differs between rounds. The page of a broadcast on air is slower on the phone preset in both rounds: its largest element appears 0.36 and 0.48 seconds later and it scores 2 and 5 points lower (81 and 79, 84 and 79). That page now loads the conversation with the picture: seven more requests and 52 kB more script as transferred. The home page transfers 29 kB more script, for the prayer bar, the state of the hearts and the button of the assistant. Layout shift did not grow on either page. These are comparisons of two builds on one small machine that also ran the API and the database; they are not forecasts for your server, and nothing here was made faster in this phase.

## Mobile home page: the stabilisation round

The brief of this round asks to improve the home page on phones. Three things were changed, all in how the page is drawn; nothing was removed from it.

1. **Pictures further down wait for the first one.** While the first banner picture is on its way, pictures below the first screen keep their place and are not requested. They used to start loading at once and share the connection with the picture a visitor is looking at. They are released 0.3 seconds after the banner picture has arrived, or after four seconds at the latest.
2. **Cards in sideways rows ask for the size they are shown at.** A card in a row is about 320 px wide on a phone; the page told the browser it could be as wide as the screen, so the browser fetched a larger copy than needed.
3. **Sections under the first screen are built after the first paint.** The home data used to be turned into every section in one piece of work; the opening is now painted first and the sections follow.

**Conditions.** As in the table of the next section, with these differences: the API ran on **SQL Server 2022** (a container on the same machine), and "control" is the build as it was immediately before these three changes, with everything else of this delivery in it. Control and new build were served side by side and measured in alternating series, because the machine's speed drifts within an hour: the same control build scored 63 in one series and 74 in the next.

**Lighthouse, simulated phone, median of five runs per series**

| Home page with two picture banners | Control, series 1 | Control, series 2 | This build, series 1 | This build, series 2 |
| --- | --- | --- | --- | --- |
| Performance score | 63 | 74 | 89 | 85 |
| Scores of the single runs | 56 to 73 | 66 to 82 | 86 to 91 | 84 to 92 |
| Largest picture painted (LCP) | 4.85 s | 4.87 s | 2.75 s | 2.76 s |
| Processor blocked (TBT) | 865 ms | 590 ms | 318 ms | 424 ms |
| First content (FCP) | 1.08 s | 0.99 s | 1.03 s | 0.97 s |
| Layout shift (CLS) | 0.000 | 0.000 | 0.000 | 0.000 |

| Other pages | Control | This build |
| --- | --- | --- |
| Home page without banners, phone | 89 (TBT 445 ms) | 95 (TBT 269 ms) |
| Home page with two picture banners, desktop | 99 (LCP 1.04 s) | 100 (LCP 0.60 s) |
| Home page without banners, desktop | 100 | 100 |

**Applied throttling (slow 4G, processor four times slower), median of five loads per series**

| | Control | This build |
| --- | --- | --- |
| With banners: first content | 2.66 s and 2.34 s | 2.35 s and 2.41 s |
| With banners: banner picture painted | 3.36 s and 2.85 s | 2.48 s and 2.56 s |
| With banners: processor blocked | 448 ms and 321 ms | 92 ms and 61 ms |
| With banners: pictures downloaded before the page is quiet | 83 kB | 66 kB |
| Without banners: first content, which is also the largest | 2.12 s | 2.11 s |
| Without banners: processor blocked | 217 ms | 43 ms |
| Without banners: pictures downloaded before the page is quiet | 40 kB | 23 kB |

A build with only the first two changes scored 77 on the simulated phone (largest picture 2.77 s, processor blocked 786 ms): the first two changes bring the picture forward, the third frees the processor.

**What this does and does not show.** The banner picture now arrives about two seconds earlier on the simulated phone and the page reacts sooner. A score of 90 on a phone is reached without banners and missed by one to five points with two picture banners. What is left is named under "What still weighs on the pages": the picture's address is known only after the API has answered. No real phone was measured.

### The API on SQL Server

The first time the API was timed on the database it is built for. Fifteen public reads over HTTP against `FadaaIqraa.API` (Release build, Production settings) on SQL Server 2022, which ran in a container on the same two-core machine; the sample data of the page sweeps (the 40 stations, 26 content items, two podcasts with four episodes, three broadcasts, banners and content rows). For each read: 60 requests one after the other for the median, then 16 at a time for 2.5 seconds for the rate. "Cache off" is an API started with `Performance:OutputCache:Enabled=false` on the same database; "cache on" is the API as shipped.

| Read | Median, cache off | Median, cache on | Requests per second, cache off | Requests per second, cache on | Body | Body with Brotli |
| --- | --- | --- | --- | --- | --- | --- |
| `/home` | 56.55 ms | 0.52 ms | 37 | 6,438 | 52,672 B | 7,496 B |
| `/stations?pageSize=100` | 8.37 ms | 0.31 ms | 237 | 8,222 | 26,892 B | 4,888 B |
| `/stations?pageSize=20` | 6.94 ms | 0.27 ms | 318 | 8,582 | 13,895 B | 2,882 B |
| `/content?pageSize=20` | 6.25 ms | 0.25 ms | 319 | 8,774 | 15,425 B | 1,498 B |
| `/content/featured` | 4.46 ms | 0.22 ms | 485 | 8,589 | 7,650 B | 1,051 B |
| `/categories/stations` | 2.08 ms | 0.26 ms | 888 | 9,404 | 928 B | 449 B |
| `/settings` | 2.14 ms | 0.24 ms | 804 | 9,014 | 7,272 B | 1,917 B |
| `/languages` | 1.44 ms | 0.28 ms | 1,532 | 9,164 | 5,304 B | 1,287 B |
| `/academies` | 2.05 ms | 0.24 ms | 1,052 | 8,841 | 4,105 B | 1,173 B |
| `/courses` | 4.03 ms | 0.25 ms | 576 | 9,437 | 806 B | 501 B |
| `/search?q=…` | 11.81 ms | 0.31 ms | 192 | 8,784 | 17,321 B | 1,986 B |
| `/podcast-hub` | 27.33 ms | 0.26 ms | 94 | 8,884 | 8,808 B | 1,588 B |
| `/podcast-episodes?pageSize=20` | 4.14 ms | 0.24 ms | 582 | 8,953 | 2,519 B | 881 B |
| `/podcasts?pageSize=12` | 3.57 ms | 0.21 ms | 648 | 9,008 | 1,140 B | 610 B |
| `/live-broadcasts` | 3.37 ms | 0.28 ms | 682 | 9,019 | 2,088 B | 741 B |
| All fifteen | | | | | 166,825 B | 28,948 B |

What a visitor gets is the "cache on" column, except for the first request after a change or after the 30 seconds have passed, which costs what "cache off" shows. The home data is the slowest read without the cache: it is put together from banners, sections, rows, stations, three content lists, academies and live broadcasts, one query after the other, and each query is a round trip to the database server. On SQLite inside the API's own process the same request took 11 to 22 ms (the tables further down). It was not tuned in this round, because the cache carries it; it is the first place to look if the home page must be fast without the cache. No load test was made and no query plan was studied.


**The two days must not be compared with each other.** On 29 December the machine was about half as fast as on 28 December. The clearest sign is the API alone, which involves no browser and none of the frontend: the same uncached request for the home data took 21.9 ms on the 29th and 10.9 ms on the 28th, and converting the same photo took 1.9 s instead of 1.65 s. Lighthouse scores on a phone depend on processor time and were lower that day for every build, the received one included. For that reason every comparison below is between builds measured within the same hour, and the received build was measured again on the 29th.

## What was measured, and how

| Item | Value |
| --- | --- |
| Browser | Chrome for Testing 158, headless |
| Lighthouse | 13.9.1, performance category only |
| Machine | 2 CPU cores, Linux container; browser, static host and API on the same machine |
| Static host | Brotli for text files, `immutable` caching for `/assets/`, HTTP/1.1 |
| API | The backend of this delivery: Release build, Production settings, compression and the 30-second cache of public reads switched on, **SQLite** as the database |
| Data | Created through the API: the 40 seeded stations and 10 academies, 26 content items, one course, two subchannels, two hero banners with pictures. Covers and thumbnails are sample JPEG files of 1280 × 720 and about 133 kB each, given by address. |
| Visit | Always a first visit: empty cache and empty storage |
| "Received" | `FadaaIqraa-Frontend-Multilingual-Final.zip` as received, built with `npm run build`, served the same way, against the same API and the same data |
| "Control" | This build with one difference: its `boot.js` does not ask for the home data early. Everything else is the same file for file. |

Two methods, because they answer different questions.

1. **Lighthouse with its default simulated throttling.** This is what PageSpeed Insights reports and what the brief's target refers to. Mobile is a mid-range phone on slow 4G, modelled; desktop is a fast connection. Median of five runs on mobile and three on desktop.
2. **Applied throttling.** Chrome itself is slowed down: 150 ms latency, 1.6 Mbit/s down, 750 kbit/s up and a processor four times slower, on a 412 × 823 screen. The timings are those the browser recorded. Median of five loads.

The two count bytes differently: Lighthouse waits until the page has settled and so includes pictures that load lazily further down, the throttled load stops three seconds after the network goes quiet.

## Results of 29 December

### Lighthouse performance score

| Page | Mobile: received | Mobile: this build | Desktop: received | Desktop: this build |
| --- | --- | --- | --- | --- |
| Home, no banner | 84 | 90 | 99 | 100 |
| Home, with two picture banners | not available in that build | 72 to 74 | not available | 99 |
| Home, with two picture banners and two content rows | not available | 71 | not available | 99 |
| Stations | 70 | 73 | 97 | 98 |
| A video | 76 | 89 | 83 | 100 |
| A station | 47 | 75 | 77 | 99 |

The brief's target is 90 or more on desktop. The received build misses it on two of these pages; this build meets it on all of them. On the simulated phone this build is ahead of the received one on every page measured, and reaches 90 only on the home page without banners.

The station page of the received build scored 45 to 47 in four of its five runs and 67 in one; it jumps while it loads (layout shift 0.46), and how much of the jump falls into the measured time differs from run to run.

### The early request for the home data

New in this delivery: `boot.js`, the script that runs before the application, asks the API for the home data at once and tells the browser about the first banner's picture. Measured against the control in alternation (this build, control, this build, control), two series of five loads each. Both figures of each cell are shown.

| Home with two picture banners | Control | This build |
| --- | --- | --- |
| Slow 4G: first content painted | 1.94 s, 1.93 s | 2.16 s, 2.21 s |
| Slow 4G: largest content painted (the banner picture) | 3.21 s, 3.19 s | **2.49 s, 2.54 s** |
| Lighthouse mobile: largest paint, simulated | 5.24 s, 5.22 s | 4.84 s, 4.85 s |
| Lighthouse mobile: score | 74, 72 | 74, 72 |
| Lighthouse desktop: score, largest paint | 98, 1.07 s | 99, 0.98 s |

| Home without banners | Control | This build |
| --- | --- | --- |
| Slow 4G: first and largest content painted | 2.15 s | 2.22 s |
| Slow 4G: layout shift | 0.003 | 0.001 |
| Lighthouse mobile: score | 90 | 90 |
| Lighthouse desktop: score | 100 | 100 |

What this says:

- On a slow connection the banner picture is on the screen about 0.7 seconds earlier than without the early request.
- It is paid for with about a quarter of a second on the first paint: on a slow line the early request shares the connection with the scripts.
- Lighthouse's phone score does not move. Its model still sees the picture as the last thing of the first screen, 0.4 seconds earlier than before. **The home page with picture banners therefore still scores about 16 to 18 points lower on the simulated phone than the home page without them**, as it did on 28 December (78 against 96 that day).
- A home page without banners neither gains nor loses.

One thing was found by this measurement and fixed before delivery. With the home data arriving early, two of the three numbers in the hero (academies, content languages) were drawn before the third (stations, which is a request of its own) and were pushed aside when it arrived: a layout shift of 0.014 on a slow connection, where the control had 0.003. The two numbers now wait for the third. The tables above are from the build with that fix.

### Content rows

Two rows were added to the home page with banners: one of five items chosen by hand, one that follows the three latest videos.

| Home with two picture banners | Without rows | With two rows |
| --- | --- | --- |
| Lighthouse mobile: score | 72 to 74 | 71 |
| Lighthouse desktop: score | 99 | 99 |
| Slow 4G: first content / largest content | 2.16 to 2.21 s / 2.49 to 2.54 s | 2.26 s / 2.70 s |
| Slow 4G: blocking time of the main thread | 110 to 150 ms | 330 ms |
| Slow 4G: requests / transferred | 23 to 24 / 520 kB | 24 / 520 kB |
| API answers of the page, compressed | 14 to 15 kB | 16 kB |

The rows cost no request of their own: they arrive with the home data, and their pictures are loaded when the row comes near the screen. They cost processor time on a slow phone, because eight more cards are built with the first screen's data.

### Layout shift (CLS, lower is better; "good" is below 0.1)

| Page | Mobile: received | Mobile: this build | Desktop: received | Desktop: this build |
| --- | --- | --- | --- | --- |
| Home, no banner | 0.017 | 0.000 | 0.037 | 0.006 |
| Home, with picture banners | not available | 0.000 | not available | 0.030 |
| Home, with banners and rows | not available | 0.000 | not available | 0.032 |
| Stations | 0.000 | 0.000 | 0.014 | 0.001 |
| A video | 0.000 | 0.000 | 0.282 | 0.001 |
| A station | 0.456 | 0.000 | 0.428 | 0.001 |

The 0.030 on the desktop home page with banners is the moment the banner takes the place that was held for the default heading; the two are not exactly the same height.

### Slow 4G with a slow processor (applied throttling, median of five)

| Page | | Received | This build |
| --- | --- | --- | --- |
| Home, no banner | First content and largest content painted | 3.14 s | 2.22 s |
| | Layout shift | 0.083 | 0.001 |
| | Requests / transferred | 52 / 631 kB | 22 / 475 kB |
| Home, with picture banners | First content / largest content painted | not available | 2.16 to 2.21 s / 2.49 to 2.54 s |
| | Requests / transferred | | 23 to 24 / 520 kB |
| Stations | First content painted | 2.40 s | 2.22 s |
| | Largest content painted | 5.51 s | 3.68 s |
| | Requests / transferred | 42 / 881 kB | 23 / 747 kB |
| A video | First content painted | 2.32 s | 2.11 s |
| | Largest content painted | 7.48 s | 6.54 s |
| | Layout shift | 0.213 | 0.002 |
| | Requests / transferred | 54 / 1,325 kB | 32 / 1,119 kB |

### Scripts needed to show a page (Brotli)

| Page | Received | This build |
| --- | --- | --- |
| Home | 38 files, 194 kB | 7 files, 185 kB |
| Stations | 28 files, 184 kB | 9 files, 194 kB |

The additions of 29 December (content rows, the notices between tabs, the picture in the header) added about one kilobyte to the scripts the home page transfers. `boot.js`, which now carries the early request, is a separate file of 1.4 kB compressed and grew by about as much.

### The API

Release build, Production settings, SQLite, eleven public reads, repeated requests from one client and then sixteen at once. "Off" is the same build with `Performance:ResponseCompression` and `Performance:OutputCache` switched off.

| Endpoint | Median, off | Median, on | Requests per second, off | Requests per second, on | Body | Body with Brotli |
| --- | --- | --- | --- | --- | --- | --- |
| `/home` | 21.89 ms | 1.22 ms | 74 | 2,326 | 45,683 B | 7,753 B |
| `/stations?pageSize=100` | 6.24 ms | 0.55 ms | 306 | 3,033 | 26,892 B | 5,249 B |
| `/stations?pageSize=20` | 5.26 ms | 0.46 ms | 382 | 3,632 | 13,895 B | 3,070 B |
| `/content?pageSize=20` | 4.44 ms | 0.46 ms | 378 | 4,816 | 15,416 B | 1,675 B |
| `/content/featured` | 3.22 ms | 0.27 ms | 575 | 8,601 | 7,645 B | 1,145 B |
| `/categories/stations` | 1.75 ms | 0.28 ms | 1,624 | 9,206 | 764 B | 365 B |
| `/settings` | 1.75 ms | 0.26 ms | 1,756 | 8,676 | 7,272 B | 2,097 B |
| `/languages` | 1.08 ms | 0.23 ms | 2,320 | 8,755 | 5,304 B | 1,469 B |
| `/academies` | 1.45 ms | 0.25 ms | 1,558 | 8,382 | 4,105 B | 1,266 B |
| `/courses` | 2.61 ms | 0.27 ms | 808 | 8,790 | 806 B | 501 B |
| `/search?q=…` | 6.38 ms | 0.29 ms | 261 | 8,179 | 17,312 B | 2,189 B |
| All eleven | | | | | 145,094 B | 26,779 B |

"On" measures answers served from the cache, which is what a visitor gets except for the first request after a change or after the 30 seconds have passed; that first request costs what the "off" column shows. The cache is dropped by every successful write, so the dashboard never shows a visitor a stale page for longer than a request. Compared with the table of 28 December further down, every endpoint is 1.6 to 2.6 times slower in the uncached column, those this delivery did not touch included, which points to the machine and not to the build. The uncached home request does one thing more than on the 28th: it asks for the content rows, one query. The sizes are the same to within a few bytes (the home answer gained the list of rows, empty in this data, and the list of station categories the picture field).

An upload is converted inside its request. A 12-megapixel photo (4000 × 3000, 616 kB as JPEG) took 1.86 to 1.89 seconds in five uploads to be decoded, scaled to 2560 × 1920 and stored as WebP with six smaller copies.

## What was changed

In the stabilisation round (the first section of this report): pictures below the first screen wait for the first banner picture (`ImageHold` in `SmartImage.tsx`, used by `HomePage.tsx`); cards in sideways rows name their real width (`RailImages`); the sections of the home page are built after the first paint (`useDeferredValue` in `HomePage.tsx`).

In the delivery of 29 December, midday:

1. **The home data and the first banner picture are asked for before the application starts** (`public/boot.js`), on the home page only. The application uses that answer instead of asking again.
2. **The numbers of the hero appear together**, so that an answer arriving late moves nothing.
3. **Content rows cost no request**: they come with the home data, and a row's pictures load when it comes near the screen.

In the delivery of 28 December (Phase 1, first part):

1. **Uploaded pictures in the size the screen needs.** The API stores each upload as WebP in up to six widths; `SmartImage` gives the browser the list and the width the picture is drawn at, and the picture's dimensions so that its place is held. A card on a phone downloads 19 kB where it downloaded 133 kB.
2. **Compressed API answers.** Brotli or gzip, chosen by the browser; the eleven reads above shrink from 145 kB to 27 kB.
3. **A server-side cache for anonymous reads**, dropped on every write.
4. **Nothing new on the first screen.** The crop dialog, the library picker, the media library and the home page settings are separate files for those who use them.

In the first increment (measured then against a stand-in API; the effects are visible in the "received" columns above):

5. **One file for what every page needs.** The bundler gave each module shared by several pages a file of its own, so the home page asked for more than thirty scripts in two rounds. They are now four files decided by who needs the code (`vite.config.ts`): `app`, `site`, `site-forms` and `admin`.
6. **The footer no longer jumps.** While a page was loading, the footer sat under the spinner and was pushed away when the content arrived. That was the whole of the 0.2 to 0.5 layout shift on detail pages.
7. **The first screen of the home page keeps its place**, and the public settings of the last visit are shown at once on the next one.
8. **Stand-in fonts with the measures of the real ones**, so lines do not move when the real font arrives.
9. **A hundred stations are no longer downloaded on every page.**
10. **Brand images in the size they are drawn at.**
11. **Lower sections of the home page are drawn after the first screen.**
12. **The loading screen is part of `index.html`** and is drawn before the scripts have arrived.

## Tried and taken out

- **Preloading the fonts.** It removed the brief moment of stand-in text on fast connections, but Lighthouse's estimate of the largest paint on mobile went from 0.75 s to 3.5 s, and under applied throttling it made no measurable difference.
- **Loading the whole first row of cards eagerly.** On a phone only the first card is on screen, and the others competed with it.

## What still weighs on the pages

| Item | Effect | What would remove it |
| --- | --- | --- |
| **A picture banner is the largest element of the home page.** It is requested before the application starts and no longer shares the connection with pictures further down, but its address is still known only after the API has answered | On slow 4G the picture is painted at 2.5 s where the first content is at 2.4 s. On Lighthouse's simulated phone the page scores 85 to 89 where the home page without banners scores 95. | Drawing the first screen on the server, or putting the address of the current first banner into the page when it is deployed. Neither is done. Until then: a banner without a picture costs nothing, and a smaller picture costs less. |
| **Pictures given by address** are shown as they are, at any size | 133 kB per card in the sample data; most of the weight of the pages above | Uploading them through the library (the experiment of 28 December below). Nothing converts a picture that the platform does not store. |
| **The cover of a station page** is drawn across the page and, unlike the banner, is still requested only after the application has asked the API | Mobile Lighthouse 75 on the station page, whose cover was an uploaded one served in the width of the screen | The same early request, extended to station pages, or the two remedies named for the banner |
| **Content rows** are part of the home data and are built with the other sections | Since the stabilisation round the sections under the first screen are built after the first paint, which removed most of the blocked time measured for rows on 29 December at midday; rows were not measured separately again | Building the cards of a row only when it comes near the screen, as its pictures already are |
| Fonts (Arabic 166 kB, its Latin subset 31 kB) | 198 kB | Not on the critical path; they load after the page is drawn |
| React, the router, the data and translation libraries, the icons | 138 kB | Fixed cost of the current stack |
| Image conversion runs inside the upload request | 1.7 to 1.9 s of one processor core per large photo | A queue, if many editors upload at once |

## 28 December, for the record

Measured on the build delivered that day, on a faster day of the same machine. The "received" columns are the received build measured in that session.

### Lighthouse performance score (28 December)

| Page | Mobile: received | Mobile: this build | Desktop: received | Desktop: this build |
| --- | --- | --- | --- | --- |
| Home, no banner | 92 | 96 | 100 | 100 |
| Home, with two picture banners | not available in that build | **78** | not available | 98 |
| Stations | 78 | 79 | 97 | 99 |
| A video | 72 | 91 | 83 | 99 |
| A station | 67 | 81 | 77 | 99 |

The brief's target is 90 or more on desktop. The received build missed it on two of these pages; this build meets it on all of them.

**The mobile figure for the home page with banners is a regression and is reported as one.** With a picture banner, the largest element of the first screen is a picture whose address the page only learns when the API has answered, so it is requested late: Lighthouse's largest paint moves from 0.97 s to 5.2 s on its simulated phone. Under applied throttling the first content still appears after 1.8 s, as without banners, and the picture after 3.0 s. A banner without a picture does not have this cost. The delivery of 29 December requests the picture earlier; the first half of this report has the figures.

### With pictures uploaded through the media library (28 December only)

The same pages after the covers of the thirteen stations that have one were uploaded through the library instead of being given by address. The API then stores each cover as WebP in several widths (133 kB as received, 19 kB for the 640-pixel copy on average), and a card asks for the width it needs.

| Page | Mobile, covers by address | Mobile, covers uploaded | Desktop, covers by address | Desktop, covers uploaded |
| --- | --- | --- | --- | --- |
| Stations: score | 79 | 87 | 99 | 100 |
| Stations: largest paint | 5.3 s | 3.7 s | 1.0 s | 0.8 s |
| Stations: transferred | 1,275 kB | 721 kB | 1,541 kB | 689 kB |
| Home with picture banners: score | 78 | 85 | 98 | 100 |
| Home with picture banners: largest paint | 5.2 s | 3.7 s | 1.1 s | 0.8 s |

The home page in this row still carries the thumbnails of content items, which stayed addresses of 133 kB files in the sample data; they are what remains of its weight.

### Layout shift (28 December)

| Page | Mobile: received | Mobile: this build | Desktop: received | Desktop: this build |
| --- | --- | --- | --- | --- |
| Home, no banner | 0.007 | 0.001 | 0.037 | 0.006 |
| Home, with picture banners | not available | 0.000 | not available | 0.030 |
| Stations | 0.006 | 0.000 | 0.014 | 0.001 |
| A video | 0.209 | 0.000 | 0.320 | 0.001 |
| A station | 0.002 | 0.000 | 0.466 | 0.001 |

The 0.030 on the desktop home page with banners is the moment the banner takes the place that was held for the default heading; the two are not exactly the same height.

### Slow 4G with a slow processor (28 December)

| Page | | Received | This build |
| --- | --- | --- | --- |
| Home, no banner | First content and largest content painted | 2.70 s | 1.86 s |
| | Requests / transferred | 52 / 631 kB | 22 / 473 kB |
| Home, with picture banners | First content / largest content painted | not available | 1.82 s / 3.05 s |
| | Requests / transferred | | 23 / 517 kB |
| Stations | First content painted | 2.26 s | 1.96 s |
| | Largest content painted | 5.36 s | 3.19 s |
| | Requests / transferred | 42 / 881 kB | 23 / 744 kB |
| Stations, covers uploaded | Largest content painted | | 3.14 s |
| | Requests / transferred | | 23 / 558 kB |
| A video | First content painted | 2.24 s | 1.91 s |
| | Largest content painted | 7.42 s | 6.41 s |
| | Layout shift | 0.213 | 0.002 |
| | Requests / transferred | 54 / 1,325 kB | 32 / 1,117 kB |

### Scripts needed to show a page (28 December)

| Page | Received | This build |
| --- | --- | --- |
| Home | 38 files, 194 kB | 7 files, 185 kB |
| Stations | 28 files, 184 kB | 9 files, 193 kB |
| A content page | 31 files, 188 kB | 9 files, 194 kB |

The number of bytes hardly changed; the number of round trips did. The whole of Phase 1 added about 3 kB to the scripts of the home page (the banner carousel and the image sizes). The media library, the crop dialog and the library picker are downloaded only by someone who opens them: the media library page adds 57 kB, most of it the form library the dashboard already uses.

### The API (28 December)

Release build, Production settings, SQLite, eleven public reads, repeated requests from one client and then sixteen at once. "Off" is the same build with `Performance:ResponseCompression` and `Performance:OutputCache` switched off.

| Endpoint | Median, off | Median, on | Requests per second, off | Requests per second, on | Body | Body with Brotli |
| --- | --- | --- | --- | --- | --- | --- |
| `/home` | 10.86 ms | 0.70 ms | 137 | 4,639 | 45,675 B | 7,731 B |
| `/stations?pageSize=100` | 2.70 ms | 0.51 ms | 574 | 7,547 | 26,892 B | 5,240 B |
| `/stations?pageSize=20` | 2.15 ms | 0.14 ms | 942 | 13,656 | 13,895 B | 3,066 B |
| `/content?pageSize=20` | 1.70 ms | 0.20 ms | 932 | 13,508 | 15,419 B | 1,675 B |
| `/content/featured` | 1.32 ms | 0.22 ms | 1,266 | 14,246 | 7,647 B | 1,147 B |
| `/categories/stations` | 0.75 ms | 0.13 ms | 2,693 | 14,655 | 732 B | 355 B |
| `/settings` | 0.97 ms | 0.32 ms | 2,472 | 14,398 | 7,272 B | 2,090 B |
| `/languages` | 0.66 ms | 0.13 ms | 3,258 | 14,634 | 5,304 B | 1,460 B |
| `/academies` | 0.85 ms | 0.19 ms | 2,307 | 14,632 | 4,105 B | 1,262 B |
| `/courses` | 1.26 ms | 0.20 ms | 1,399 | 14,819 | 806 B | 502 B |
| `/search?q=…` | 3.48 ms | 0.23 ms | 381 | 12,029 | 17,315 B | 2,184 B |
| All eleven | | | | | 145,062 B | 26,712 B |

"On" measures answers served from the cache, which is what a visitor gets except for the first request after a change or after the 30 seconds have passed; that first request costs what the "off" column shows. The cache is dropped by every successful write, so the dashboard never shows a visitor a stale page for longer than a request.

An upload is converted inside its request. A 12-megapixel photo (4000 × 3000, 616 kB as JPEG) took 1.6 to 1.7 seconds to be decoded, scaled to 2560 × 1920 and stored as WebP with six smaller copies; all seven files together are 359 kB.

## The first increment, for the record

The first increment was measured on 28 December 2026 before the backend could be built in the workspace, against a local stand-in that answered in the backend's formats. With that stand-in the four pages scored 93, 75, 73 and 60 on mobile and 100, 98, 84 and 76 on desktop as received, and 95, 75, 90 and 86 on mobile and 100, 98, 100 and 100 on desktop after the increment; the home page showed its content after 2.64 s as received and 1.88 s afterwards on slow 4G. Those figures agree with the "received" and "this build" columns above wherever the conditions are comparable, and the tables above supersede them: they were measured against the real API, with compression, and with the features of Phase 1 in place.

## Repeating the measurement

Against a deployed site, with the real backend:

```bash
npx lighthouse https://your-site.example/ --only-categories=performance --preset=desktop --output=html --output-path=home-desktop.html
npx lighthouse https://your-site.example/ --only-categories=performance --output=html --output-path=home-mobile.html
```

Run each at least three times and compare medians: single runs differ by several points. Serve the site the way production will (compression on, long caching for `/assets/`), and make sure the test data has pictures, or the result says little about real pages.
