# FADAA IQRAA — verification report (delivery before Phase 2)

> **This report belongs to the delivery before Phase 2** and is kept for reference: it holds the measurements of the live studio (latency, load, recordings, bad connections) that Phase 2 did not change. The report of the current delivery is [FINAL_IMPLEMENTATION_REPORT.md](FINAL_IMPLEMENTATION_REPORT.md); the one that followed this report is [PHASE2_IMPLEMENTATION_REPORT.md](PHASE2_IMPLEMENTATION_REPORT.md). Section 6.6 of the Phase 2 report gives the result of running everything described here again on the Phase 2 build; where a count below differs from the current one (tests, checks, endpoints, migrations, tables), the final report is the one that holds.

> **Correction, found while running these checks again for Phase 2.** In the measurements of section 4 the viewer was a script that presses play again whenever its player has stopped. Where this report says that the viewer "played again", "played on" or "continued" after an interruption, read: the picture was playable on the viewer's page again at that moment. A person who is watching presses play again after a break long enough for the page to show its waiting notice (no picture for eight seconds), after a restart of the API on air, and after a change of source; after a break of a few seconds and after a change of quality the player goes on by itself. The row about SQL Server holds for an outage that ends before the API reads the permissions of the studio's account again, which it does every 60 seconds; if the database is still away then, the studio's parts are refused until it is back, the studio keeps and sends them afterwards, and viewers wait. Item 18 of section 14 of the Phase 2 report has the measurements. The player itself is the one of this report's delivery; Phase 2 did not change it.

Date: 30 December 2026. Covers the pair `FadaaIqraa-Backend` and `FadaaIqraa-Frontend` of the delivery "Final stabilisation of the Podcast and Live Studio module", which replaces the delivery of 29 December.

This report lists what was executed, with its result, and what was not. A check is called "run" only if it was executed on this source and finished successfully. Four words are used strictly:

- **Implemented**: the code is in the delivery.
- **Tested**: it was executed here and the result was observed. The means are named: a unit test, a request over HTTP, a real browser.
- **Measured**: a number that was produced here, on the machine described in 2.1. Such a number compares two builds on that machine. It is not a forecast for your server.
- **Not tested**: it was not executed here, usually because the workspace cannot (no camera, no phone, no access to a provider). The reason is given, and `docs/SETUP.md` says how to try it yourself.

## 1. The short version

| What you asked for | Result |
| --- | --- |
| Improve live streaming stability for larger audiences | **Done and measured.** On the same machine the API now serves about twice the viewers per processor core: 6,000 simulated viewers of one stream play without a stall where the delivered build left 5,635 of 6,000 stalled (2.4). Behind a caching proxy the API's share of the work at 6,000 viewers falls to 15 % of one core (2.6). A defect that would have broken the stream for many viewers behind any cache or CDN was found and fixed (2.6). |
| Test concurrent viewers and longer broadcasts | **Done, with simulated viewers and one real one.** Up to 9,000 simulated viewers of one stream; a real browser watched without a freeze while 300 and 2,000 simulated viewers watched the same stream (2.5). A broadcast of one hour from a real browser stayed on air without an interruption, and its recording of 3,618 seconds is complete. Sound and picture moved 0.3 seconds apart during that hour; two controls trace this to the overloaded test machine and its stand-in for a camera, and it is the first thing to check with real devices (section 3). |
| Verify recording integrity after connection interruptions | **Done, second by second.** A camera picture that carries the number of every second was broadcast from a real browser and the recordings were read back: after 31 and 107 seconds without a connection, on a connection too slow for the picture, after a restart of the API and after a restart of SQL Server, **no second is missing** (section 4). Before this round a restart of the API cost 10 seconds of the recording, and a SQL Server outage 20 of 100. |
| Test real camera and microphone broadcasting where possible | **Not possible here: the workspace has no camera, no microphone and no phone.** What was possible was done with Chrome's synthetic devices, which replace only the source of picture and sound: three cameras and three microphones switched on air, a camera that changes its picture size by itself as a turned phone does, and a camera fed from a file with known content (section 5). The procedure for real devices is in `docs/SETUP.md`, section 6. |
| Verify YouTube and Vimeo playback | **Not verified.** The network settings of the workspace refuse every connection to YouTube and to Vimeo, so nothing ever played inside a frame. Verified instead, in a real browser, is everything on the platform's side: the address each kind of link is turned into, what the provider is told about the page that shows it, and that the frame fits a phone (section 6). To see playback, open a broadcast with a YouTube or a Vimeo link on a network that reaches them (`docs/SETUP.md`, 6.7). |
| Improve mobile compatibility | **Done, and tested at phone sizes in Chrome. No real phone was used.** A turned phone no longer breaks the broadcast, the screen stays awake after a visit to another application, the player retries a live stream instead of giving up, a player on a phone held sideways fits the screen, and every page was opened at four phone sizes without a fault (section 7). |
| Add podcasts to the global search | **Done and tested** (section 8). |
| Preserve all existing functionality | **Done.** Every test and every browser workflow of the earlier deliveries passes on the final build: 296 backend unit tests, 124 integration tests on SQLite and on SQL Server, 777 checks over all 209 endpoints, 512 frontend tests, and the 328 scripted browser steps (section 9). |
| Do not introduce new unrelated features | None. There is no new page, no new setting and no change to the database: no migration, no new table or column. The only new things a person sees are two notices in the studio (a slow connection; sound that older iPhones cannot play) and two groups of results on the search page. |

**What the word "tested" does not cover in this report**, as in the last one: the camera was never a physical one, no phone and no browser other than Chrome on Linux took part, and every viewer ran on the same machine as the server. Section 11 lists all of it in one place.

## 2. Larger audiences

### 2.1 How it was measured

- **The machine** is the workspace: 2 processor cores and 8 GB of memory. The API, SQL Server, the program that plays the viewers and, where named, real browsers all ran on it and shared the two cores. The API therefore never had a machine to itself, and the figures are low rather than high.
- **The API** was the Release build with Production settings on SQL Server 2022, as in every check of this report. "Delivered build" is the backend of 29 December, kept and run the same way.
- **The studio** in these runs is a program instead of a browser: `ffmpeg` produces fragmented MP4 in the form a browser's recorder produces (H.264 with AAC, a key frame every two seconds, one part per second) and the program posts it to the API in real time. Two streams were used: 1280 × 720 at about 1.9 Mbit/s, which is what the studio's "Standard" quality asks for, and a light one of about 90 kbit/s. The light stream moves little data, so it shows how many requests the API can answer; the 720p stream shows how much data it can move.
- **A simulated viewer** asks what the platform's player asks: the playlist every two seconds, every new segment once, the header of each part once, and the state of the broadcast as often as the API says (2.2, item 4). It keeps a buffer like a player and counts as **stalled** when that buffer runs empty, which is what a person would see as a frozen picture.
- **Single addresses** were measured with `autocannon` (64 connections, 8 seconds each).
- **The processor time of the API** is read from the operating system for the API's process during the steady part of a run; 100 % is one core.

### 2.2 What limited the delivered build

A profile of the delivered API under 2,500 viewers (`dotnet-trace`, sampled thread time) showed where the time went, and each cause was removed:

1. **Every request prepared database access it did not use.** The options of the database context were built anew for every request, and a context was created to find the language of the request, although the playlist, the segments and the state of a stream never read the database for it. This was about 31 % of the time spent on a request. The options are now built once, and the context is created only when something reads from it. Time spent on request handling in the same run: 19,980 ms before, 2,647 ms after.
2. **Counting the viewers looked at every viewer, for every viewer.** The state of a broadcast, which each watch page asks for, counted the viewers by going through all of them. The count is now kept per broadcast, exact up to 2,000 entries and refreshed once a second above that.
3. **The playlist was put together again for every request.** It changes once per segment; it is now built once per change and handed out as it is.
4. **Every watch page asked for the state every few seconds, and each question went to the database.** The state of a broadcast is now read from the database once every two seconds for all viewers together; if the database does not answer, the last known state is given for up to a minute. The answer also tells the watch page when to ask again (`pollSeconds`): every 4 seconds below 500 viewers, 6 below 2,000, 8 below 5,000, 10 above, and 12 while the broadcast is not on air. The page spreads its questions by ±15 % so that viewers do not all ask at the same moment.
5. **Recording made the live stream wait.** Each part was written to the storage and the database before the studio got its answer. Recording is now done behind the stream: the studio and the viewers do not wait for it, and a storage or database that is slow or away for a while delays only the recording, which catches up (2.7).

### 2.3 Before and after: one address at a time

Requests per second answered by the API, one address at a time, while a stream was running.

| Address | Delivered build | This delivery |
| --- | --- | --- |
| Public settings, answered from the response cache: the cost of a request as such | 6,941 | 12,569 |
| Playlist of a stream, one viewer | 6,070 | 17,578 |
| Playlist, a new viewer with every request | 5,055 | 14,815 |
| State of a broadcast, one viewer | 1,578 | 14,787 |
| State of a broadcast, with 20,000 viewers counted | 1,503 | 12,296 |
| Header of a stream | 6,911 | 15,920 |

### 2.4 Before and after: simulated viewers of one stream

Each run lasted 100 seconds after the viewers had joined. "p99" is the time within which 99 of 100 requests were answered.

| Stream and viewers | Build | Requests per second | Data per second | API processor | Playlist p99 | Segment p99 | Viewers that stalled |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 720p, 50 | delivered | 63 | 12 MB | 12 % | 4 ms | 4 ms | 0 |
| 720p, 200 | delivered | 250 | 48 MB | 23 % | 4 ms | 6 ms | 0 |
| 720p, 600 | delivered | 750 | 145 MB | 58 % | 9 ms | 10 ms | 0 |
| 720p, 1,500 | delivered | 1,869 | 363 MB | 95 % | 50 ms | 94 ms | 0 |
| 720p, 1,500 | this delivery | 1,746 | 363 MB | 72 % | 21 ms | 30 ms | 0 |
| light, 3,000 | delivered | 3,744 | 34 MB | 120 % | 284 ms | 303 ms | 0 |
| light, 3,000 | this delivery | 3,373 | 33 MB | 56 % | 5 ms | 5 ms | 0 |
| light, 6,000 | delivered | 3,901 | 37 MB | 130 % | 3,019 ms | 2,802 ms | **5,635 of 6,000**, 30,100 seconds in total |
| light, 6,000 | this delivery | 6,604 | 67 MB | 80 % | 14 ms | 12 ms | 0 |
| light, 9,000 | this delivery | 9,505 | 99 MB | 92 % | 551 ms | 471 ms | 0 |

Reading the table:

- **720p**: 1,500 viewers of a 1.9 Mbit/s stream are 2.9 Gbit/s. At that point the work is moving data, and the two builds differ little. One server reaches the limit of its network connection before the limit of this API; beyond it, the stream belongs behind a cache or a CDN (2.6).
- **The light stream** shows the requests. The delivered build was at its limit at 3,000 viewers and failed at 6,000: it answered fewer than 4,000 requests per second, the answers took seconds, and the studio's own uploads took up to 2.3 seconds. This delivery answers the 6,000 with time to spare. At 9,000 the two cores were used up between the API (92 % of one) and the program that plays the viewers (85 %): answers took up to half a second, and still every viewer played without a stall. That run shows the limit of the test machine, not of the API.
- The API counted the viewers correctly in every run (3,000 of 3,000, 6,000 of 6,000, 9,000 of 9,000).

### 2.5 A real viewer among simulated ones

Simulated viewers measure the server. To see what a person sees, a real Chrome watched the same stream through the platform's player while the simulated viewers ran, and was observed from outside every half second.

| Run | The real viewer |
| --- | --- |
| 720p stream, 300 simulated viewers (73 MB per second; API 23 % of a core) | first picture after 2.3 seconds; played 92.3 seconds in 92.4; never froze; 2 of 2,775 frames dropped; 4.6 to 6.6 seconds buffered ahead; 0 of 97 requests failed |
| light stream, 2,000 simulated viewers (2,248 requests per second; API 55 %), viewer at phone size | first picture after 1.6 seconds; played 93.2 seconds in 93.2; never froze; no frame dropped; 0 of 99 requests failed |

### 2.6 Behind a caching proxy, and a defect found there

Beyond one server, a live stream is spread by a cache: every viewer needs the same few files, so a proxy or a CDN in front of the API can answer almost all of them. This was run with nginx 1.25.4 (the configuration is in `docs/SETUP.md`, 8.1): segments and headers are kept for the 60 seconds the API allows, the playlist for one second, everything else passes through.

| Light stream through the proxy | Requests per second | API processor | nginx processor | Viewers that stalled | Viewers counted by the API |
| --- | --- | --- | --- | --- | --- |
| 3,000 viewers | 3,373 | 16 % (56 % without the proxy) | 19 % | 0 | 3,000 |
| 6,000 viewers | 6,580 | 15 % (80 % without the proxy) | 27 % | 0 | 6,000 |

What is left for the API is the state of the broadcast, which is how viewers are counted and which the watch pages ask less often as the audience grows.

**The defect.** Preparing this run showed that the delivered API answered the same segment differently depending on who asked. A browser that plays the stream itself (Safari, every browser on an iPhone) names no origin, and got an answer without the header that allows a script on another origin to read it. A player that reads the stream through a script (Chrome, Edge, Firefox, Android) needs that header. Both answers were marked as cacheable for a minute, without saying that they differ. So whichever kind of viewer came first decided what a cache kept, and when it was the first kind, **every viewer of the second kind was refused that segment until the copy expired**. The same happened inside one browser when the player changed from one way of playing to the other. The answers also differed by the language of the browser, which makes a cache keep a copy per language.

Now the playlist, the headers and the segments of a stream are answered alike for every caller: readable from any origin (they are public data and carry no credentials), with nothing that depends on the language. Everything else in the API keeps the origins you configure. Checked by 18 new integration tests, by the API check, and through the proxy: a segment first asked for without an origin and then with the site's origin is answered from the same cached copy and is readable by the script player.

### 2.7 A database outage during a broadcast

A 100-second recorded broadcast with 20 simulated viewers; SQL Server was stopped for about 40 seconds in the middle.

| | Delivered build | This delivery |
| --- | --- | --- |
| Recording | 80 of 100 seconds; 20 seconds lost in two places | 100 of 100 seconds, no gap |
| Viewers that stalled | 20 of 20, 161 seconds in total | 0 of 20 |
| State requests answered with an error | 40 | 0 |
| Slowest upload of the studio | 14.7 seconds | 1.7 seconds |

The same with the real studio in a browser is in 4.2 (row "SQL Server restarted").

### 2.8 Not measured

- **Other machines.** Every figure is from two shared cores. A server with more cores, on its own, will do more; how much was not measured.
- **Real viewers in number.** One real browser at a time watched; the rest were simulated.
- **A real network.** Viewers and server were on one machine. Slow, lossy or distant connections of viewers were not part of any run.
- **A commercial CDN.** The proxy was nginx on the same machine. That a CDN product behaves like it with these headers is expected, not tested.
- **More than 9,000 viewers at once.** At that number the test machine had no processor time left.
- **Several broadcasts on air at once under load**, and more than one instance of the API (the design needs one, or the live addresses routed to one).

## 3. A one-hour broadcast

One broadcast of an hour was sent from the studio page in a real Chrome (quality "Standard", the camera with the numbered seconds of 4.1), watched by a second real Chrome through the platform's player and by 100 simulated viewers. Everything ran on the two-core test machine, which was overloaded for the whole hour: two browsers, one encoding 720p video and one decoding it, both without a graphics card, beside the viewer program, the API and SQL Server (the load average was 3.3 on two cores).

| | Result |
| --- | --- |
| Time on air | 3,621 seconds. The studio was looked at once a second: "On air" every time, never "Reconnecting" |
| The session of the person who broadcasts | An access token lasts 15 minutes. It was renewed after 15½, 31 and 46½ minutes while the broadcast ran, and the broadcast did not notice |
| The recording | 3,618 seconds in 1,794 segments, one part, 465 MB. No jump in its timestamps; all 108,401 pictures and all sound decode without a complaint; 1,794 rows in the database, numbered 1 to 1,794 |
| The seconds of the camera | follow each other without a jump from the first picture to the last: none is missing |
| The real viewer | played for the whole hour and stayed 10.5 to 10.7 seconds behind the studio page from the first minute to the last; its picture froze for 0.6 seconds in total. The browser counted 1,554 dropped frames, on a machine without a graphics card whose processor was overloaded |
| The 100 simulated viewers | 427,241 requests, 44 GB, no error, no segment late or missing |
| The studio page | 9 to 10 MB of memory in use from the first minute to the last; nothing ever waited to be sent |
| The API | 641 to 657 MB of memory, without a trend; 8 % of a core on average |

**Sound and picture moved apart during this run, and the cause was traced to the test machine.** In the recording the beep is 50 ms ahead of its flash in the first minute, 150 ms after five minutes, 250 ms after a quarter of an hour, 280 ms from the half hour to the 45th minute and 350 ms in the 55th. Two controls were run to find where that comes from:

1. **The platform does not move them.** A stream whose flash and beep are made by one clock (`ffmpeg`) was sent through the API for seven minutes and recorded: the beep is 11 ms after the flash in the first minute and 11 ms after it in the sixth. The API passes on what it receives, timestamps included; this confirms it.
2. **The browser does not move them when the machine has time.** The same studio page, camera file and microphone file, on air for 7 minutes 20 seconds with nothing else running on the machine: the beep is 22 ms ahead at the start and 21 ms ahead at the end. In the hour run the distance had already grown by 100 ms in that time.

What is left is the source: Chrome plays the camera file and the microphone file on two clocks of its own, and on an overloaded machine the pictures fall behind. That is a property of this stand-in for a camera. **Whether a real camera and microphone stay together over an hour is not known from here**, and no hour was run on an idle machine. It is the first thing to look at in a long broadcast with real devices (`docs/SETUP.md`, 6.6).

This run was made on the build before the last change of this round, which made the studio count what is waiting to be sent by recorded time instead of by parts. Nothing waited during the hour, so that code did not run; the eleven scenarios of section 4 were all repeated on the final build afterwards.

## 4. Recording integrity after interruptions

### 4.1 Method

"The recording is complete" was checked on the content, not on the length. A camera picture was prepared in which **every second carries its own number** as a row of black and white squares, with a white flash at the start of each second, and a sound track with a beep at the same instants. Chrome can be given such files as its camera and microphone (`--use-file-for-fake-video-capture`, `--use-file-for-fake-audio-capture`); the studio page cannot tell them from a device.

Each scenario is a real broadcast: the studio page in one Chrome, the platform's API on SQL Server, a viewer in a second Chrome process that is observed every half second. The interruption is made from outside (the studio's network switched off, its upload slowed down, the API or SQL Server stopped). Afterwards the recording is read back as a player would read it, and three things are established:

1. **Which seconds of the camera are in the recording**, by reading the number out of every recorded picture. A missing second cannot hide.
2. **Whether every part decodes**: all pictures and all sound, with `ffprobe`, each part with its own header (4.4).
3. **Whether sound and picture are still together**: the distance between each flash and its beep, along the whole recording.

### 4.2 Results, on the final build

Quality "Standard" (1280 × 720). "On air" is the time between going live and ending the broadcast.

| What happened on air | Camera seconds in the recording | Missing | Parts | The viewer | Notes |
| --- | --- | --- | --- | --- | --- |
| Nothing (7 minutes 20 seconds) | 440 | **0** | 1 | froze for 1 second in total | sound 7 to 47 ms ahead of the picture, the same at the end as at the start |
| Studio without a connection for 31 seconds | 72 | **0** | 1 | waited, and played again 5 seconds after the connection was back | the studio showed that 28 seconds of the broadcast were waiting; on air again 1.4 seconds after reconnecting, everything sent 1.1 seconds later |
| Studio without a connection for 107 seconds | 149 | **0** | 1 | played again 6 seconds after | the studio showed 1:45 waiting; on air again 0.3 seconds after reconnecting, everything sent 1.1 seconds later |
| Studio without a connection for 137 seconds | 19 | 0 up to the cut | 1 | — | longer than the API waits (120 seconds): the API ended the broadcast as designed, the recording is whole up to that point, and the studio said that the broadcast had ended |
| Upload slowed to 60 kB per second for 45 seconds (the picture needs about 130) | 82 | **0** | 1 | froze for 13 seconds in total while the stream fell behind | the studio said "the connection is slow" 5 seconds after the slowdown began and showed up to 30 seconds waiting; it had caught up 1 second after the speed returned |
| API stopped and started again | 47 | **0** | 2 | froze for 4 seconds in total; played on 3.8 seconds after the restart began | the delivered frontend lost 10 seconds here |
| SQL Server stopped and started again (about half a minute away) | 80 | **0** | 1 | froze for half a second | the studio stayed "On air" throughout |
| Studio page reloaded, then "Continue the broadcast here" | 33 of 37 seconds on air | the 3.4 seconds without a studio | 2 | froze for 2.6 seconds | |
| Two changes of camera and one of microphone | 56.3 of 59.7 seconds on air | about 1.1 seconds per change | 4 | froze for 3.5 seconds in total | every part decodes completely |
| The camera changed its picture size by itself (a turned phone) | 41.0 of 42.5 seconds on air | 1.5 seconds | 2 | received the new size | on air again 2.4 seconds after the change. With the delivered frontend the stream never recovered: see section 5 |
| The same, three changes within 1.4 seconds | 41.0 of 43.4 seconds on air | 2.4 seconds | 2 | longest freeze 1.5 seconds | on air again 3.8 seconds after the first change |

In every recording all pictures and all sound decoded without a complaint, and sound stayed between 7 and 88 ms ahead of the picture in every part, without drifting (at most 16 ms over a part). All eleven rows are from the final build.

### 4.3 What changed to get there

**In the studio (frontend).** While the connection is away or too slow, what the recorder produces waits in order: as much of the broadcast as the API will still take after a silence (it now tells the studio how long that is: 120 seconds unless configured) and at most 96 MB. What waits is counted by the time it took to record. When the connection returns it is sent several parts at a time, so the broadcast catches up in a second or two instead of staying behind. A request that was not confirmed is sent again exactly as it was until the API has it, so nothing arrives twice and nothing is skipped. After a restart of the API the same recording continues in a new session: the studio keeps the header of the recording and sends it again in front of what had waited. Ending a broadcast waits for what has not been sent yet. When more than five seconds wait, the studio says how much and suggests a lower quality.

**In the API.** Several parts may arrive in one request. Recording runs behind the stream (2.2, item 5) and repeats what could not be stored: with the storage or the database away, up to 64 MB wait, and what still cannot be stored 30 seconds after the end of the broadcast is given up with an entry in the log. A recording with a hole says so in its playlist, so players continue across it.

### 4.4 A note on reading recordings with ffmpeg

A recording of a broadcast in which the camera, the microphone or the quality was changed consists of several parts, each with its own header, as HLS provides for. Browsers play such a recording across the parts (tested here with the platform's player and with Chrome's own). `ffmpeg` and tools built on it keep the first header for the whole playlist, so they misread the later parts of such a recording: when this round first checked them that way, it reported thousands of decoding errors in recordings that are sound. Checked part by part, each with its header, they decode completely. If you want one file out of such a recording, convert it part by part.

## 5. Camera and microphone

**No physical camera or microphone could be used.** The workspace is a container without devices, and no phone can be attached to it. What follows was done with the devices Chrome can stand in for; they replace the source of the picture and the sound and nothing after it: the page's request for the devices, the preview, the recorder with Chrome's H.264 encoder, the uploads, the API, SQL Server and the files on disk are the real ones.

| What | How | Result |
| --- | --- | --- |
| A camera and a microphone with known content | picture and sound from prepared files (4.1) | every scenario of section 4 |
| Several cameras and microphones | Chrome started with three synthetic cameras and three microphones; on air, the second and third camera and the third microphone were chosen in the studio | the studio lists all six; each change gives a short break for viewers and a new part in the recording; the tracks in use are the chosen ones; the recording decodes completely |
| A camera that changes its picture by itself | the running camera was told behind the page's back to deliver 640 × 360 instead of 1280 × 720, which is what happens when a phone is turned | **Delivered frontend:** the recording went on with a picture it could not describe; reading it back gave 1,388 decoding errors from the change to the end, and the viewer was left with the old size. **Now:** the studio notices the new picture at once, starts the stream afresh and is on air again after 2.4 seconds; viewers get the new size; both parts decode without a complaint |
| The same, turned back and forth | three changes within 1.4 seconds | one restart for the three, begun with the picture as it finally was |
| Sound without a camera | every request for a camera refused, as on a device that has none (the probe of the last delivery, run again on this build) | the studio goes on air with the microphone alone, a separate browser plays the stream, and the recording holds sound only and plays: 5 steps, all passing |
| Chrome records Opus, not AAC, on Linux | the recorder's own answer | the studio now says so on such a computer, because older iPhones cannot play that sound (section 7) |

**Not tested**, and only a real device can show it: a physical camera and microphone; the front and the back camera of a phone; a phone that is really turned; a camera that is unplugged or taken by another application; the screen of a phone switching off; a change from Wi-Fi to mobile data; Chrome on Windows, macOS and Android, Edge and Safari as the broadcasting browser. `docs/SETUP.md`, section 6, is the procedure, with the figures measured here for comparison.

## 6. YouTube and Vimeo

**Playback was not verified.** The network settings of the workspace refuse connections to `www.youtube-nocookie.com` and `player.vimeo.com`; no frame ever received content. A message during the work named the addresses that would have to be allowed; they were not, so this stays open. To verify it yourself takes a minute: `docs/SETUP.md`, 6.7.

What was verified is the platform's part, which is everything up to the frame:

| What | How | Result |
| --- | --- | --- |
| Which addresses are recognised, and which are refused | one list of 62 addresses, used by the tests of the frontend and of the backend alike, and sent to the API one by one by the API check | both sides decide the same for all 62: video pages, short links, live links, Shorts, `music.youtube.com`, embedded forms, Vimeo videos, unlisted Vimeo videos with their key, videos inside a showcase or an album, Vimeo events and unlisted events with their key; channel pages, playlists, a showcase by itself and look-alike hosts are refused |
| What the frame is asked to show | a real browser on the watch page, with the provider replaced by a page of the test that reports what it was asked | the six kinds of link produce the expected address: `https://www.youtube-nocookie.com/embed/<id>?playsinline=1`, `https://player.vimeo.com/video/<id>` (with `?h=<key>` when unlisted), `https://vimeo.com/event/<id>/embed` (with `/<key>` when unlisted) |
| What the provider is told about the page | the same | the provider receives the address of the site as the referrer. YouTube refuses a frame that hides it ("error 153"). This holds even when the site's own pages forbid referrers (`Referrer-Policy: no-referrer` and `same-origin` were both tried): the frame asks for it itself |
| Phones | the watch page at 320 × 568, 390 × 844 and 844 × 390 | the frame fits the page, keeps its shape, and YouTube is asked to play in the page instead of taking over the screen |
| The dashboard | the form of an external broadcast | the frame appears in the preview before saving; an address that cannot be shown gets none |

12 scripted steps, all passing, besides the unit tests.

## 7. Mobile compatibility

**No real phone was used.** "Phone" means Chrome with the screen size, the touch input and the pixel density of a phone. What a real phone adds (its cameras, its browser, its network, its battery) is listed in section 11.

| Improvement | Tested by |
| --- | --- |
| **A turned phone no longer breaks the broadcast.** The studio follows the picture it shows and starts the stream afresh the moment its size changes | unit tests; a real browser (section 5) |
| **The screen stays awake.** A phone lets go of the "keep the screen on" request whenever the page is left for another application; the studio asks again when it is back | unit tests. A real phone was not available |
| **A slow connection is named.** When more than five seconds of the broadcast wait to be sent, the studio says how much and suggests a lower quality | unit tests; a real browser (4.2) |
| **Sound that older iPhones cannot play is named.** A computer that can only send Opus sound (Chrome on Linux) tells its operator | unit tests; seen in every browser run |
| **The notice of a slow connection shows real seconds.** Chrome hands over a part of the recording every two seconds, not every second; the studio counted parts, so its notice showed half of what was really waiting. It now counts recorded time | unit tests; a real browser (4.2: 28 seconds shown after 31 without a connection, 1:45 after 107) |
| **The player does not give up on a live stream.** On browsers that play HLS themselves (Safari, iPhone, iPad) a stream that fails is asked for again, twelve times at intervals of 2.5 seconds, and if it never starts the player's own code takes over once. Before, the first error ended playback until the page was reloaded | unit tests; Chrome made to take the same path (below) |
| **A player on a phone held sideways fits the screen.** It was as wide as the screen and therefore taller than it. Now it keeps its shape and becomes narrower. Measured at 844 × 390: the player went from 791 × 444 to 646 × 363, the studio's preview from 740 × 416 to 648 × 365; at 915 × 412 from 862 × 484 to 685 × 384. Upright phones, tablets and computers are unchanged | a real browser at five sizes, before and after |
| **YouTube plays in the page** instead of taking over the screen of an iPhone | a real browser (section 6) |
| **Watch pages ask less often** as the audience grows (2.2, item 4), which is less work for a phone's battery and connection | unit tests; the load runs |

**Every page at phone sizes.** All 77 pages of the site and the dashboard, the podcast and live pages and the studio among them, were opened at 320 × 568 (Arabic, English), 360 × 740 (Arabic, Urdu, dark theme), 412 × 915 (English, German) and sideways at 844 × 390 (Arabic, English): 616 page loads without a failed request, an error in the console, a missing text, an empty heading or sideways scrolling.

**The path Safari takes, in Chrome.** Chrome 158 can play HLS itself. A viewer that says it is Safari on an iPhone is given the stream the way Safari is, so the platform's playlists and segments met a second, independent player, and the retry code ran in a real browser. Five steps: the stream plays; the quality is lowered on air; the stream is cut off for 14 seconds and returns; the broadcast ends and the recording plays and is searched. This is where the defect of 2.6 was found: in one run the player changed to its own code during the cut and was then refused the segments. After the fix, four runs: 5 of 5, 5 of 5, 4 of 5 and 4 of 5 steps. The step that failed twice is the lowered quality: when Chrome's own player had loaded the stream afresh a few seconds after the change, it went on reporting the old picture size for at least 18 seconds, while the platform's own player, which every browser except Safari uses, showed the new size in every run of every check. This says something about Chrome's player, which no visitor of the platform gets, and nothing about Safari.

**Not tested:** Safari itself, on a Mac, an iPhone or an iPad; Chrome on Android; any real phone.

## 8. Podcasts in the global search

The search in the header of the site now finds podcasts and episodes. `GET /api/v1/search` returns two more lists, `podcasts` and `episodes` (ten each), under the rules of the podcast pages: only what is published and due, matched in the language of the visitor with the Arabic text as the fallback. The search page shows them as two more groups, with the cards of the podcast pages.

| Checked | By |
| --- | --- |
| A draft podcast is not found; a published podcast and its published episode are; the English title is found by an English query; a visitor without an account gets the same | integration test (SQLite and SQL Server); the API check over HTTP |
| The page shows the groups only when they have results, and works with an API that does not send them | 4 unit tests |
| A word from a podcast's title, searched on the site: the podcast and its episode appear in groups of their own, on a computer and at phone size; each opens its page, the episode with its player; a search that matches no podcast shows no empty group | a real browser, 6 steps; the search page was also part of the sweeps of section 7 and 9 |

## 9. Existing functionality

Everything the platform could do before this round was run again on the final build, against `FadaaIqraa.API` (Release build, Production settings) on SQL Server 2022.

| Check | Result | On 29 December |
| --- | --- | --- |
| Backend build, Debug and Release | 0 warnings, 0 errors | the same |
| Backend unit tests | 296 pass | 211 |
| Backend integration tests, on SQLite and on SQL Server 2022 | 124 pass on each | 104 |
| `verification/api-check.mjs` on a fresh SQL Server database | 777 checks pass; all 209 endpoints of the OpenAPI document were called; no error in the API's log | 687 checks, 209 endpoints |
| Frontend type check, production build, translation check | pass; 30 languages with 1,240 texts each, none missing | 1,238 texts |
| Frontend unit tests | 512 pass, in 45 files | 400 in 40 |
| Package audits | `npm audit`: no vulnerability. `dotnet list package --vulnerable --include-transitive`: none in the seven projects | none |
| **The 293 browser steps of the earlier deliveries**, unchanged | all pass: the public site and the core of the dashboard (63), the dashboard and the account in depth (111), image upload and the media library (29), channels and subchannels (12), the home page (12), session renewal over real time (7), the early home request (15), sessions with reloads and tabs (27), profile picture, category pictures and content rows (17) | the same |
| **The podcast and live workflow**, 35 steps with two Chrome processes | all pass, no error in a browser console or in the API's log. What the camera shows reaches the viewer 5.8 to 6.5 seconds later; after a restart of the API on air the stream runs again 8.2 seconds after the restart began | the same steps; 14 seconds after a restart |
| A broadcast with sound only | 5 steps pass | the same |
| Every page in a real browser | 77 pages as visitor, member and administrator: at 1440 px in ten languages (Arabic, English, German, Persian, French, Japanese, Russian, Turkish, Urdu, Chinese: 770 page loads), at 768 px in three and at 390 px in the dark theme in three (231 each), and the 616 loads at phone sizes of section 7. No failed request, no error in a console, no missing text, no sideways scrolling | all 30 languages at 1440 px |
| Contrast and automated accessibility rules | The 77 pages (41 public, 4 of a member, 32 of the dashboard) in both themes: no text below WCAG AA where the colour behind it can be measured, and no violation of the axe-core WCAG 2 A and AA rules. The forms and the studio of the podcast and live sections in 17 states, and the 11 dialog and header states of the earlier deliveries, in both themes: no violation | the same pages and states |
| From the delivered archives, in empty folders | **Backend:** restore from nuget.org, build in Debug and Release with 0 warnings and 0 errors, all tests on SQLite, the integration tests on SQL Server, the eight migrations listed with no pending model change, the shipped SQL script equal to a freshly generated one, the schema made by `dotnet ef database update` and the schema made by the SQL script on SQL Server identical, and the API check on SQLite and on a fresh SQL Server database whose migrations the application applied at start-up (777 checks and 209 endpoints each). **Frontend:** `npm ci`, the translation check, the type check, the build and the 512 tests | the same procedure |

Two things were run with fewer languages than on 29 December, and one not at all: the sweep at 1440 px used ten languages instead of thirty, because the only new texts of this round are two notices of the studio, and the translation check covers those in all thirty; the loading performance of the home page was not measured again, because nothing on that page changed. What else was not repeated is in the appendix.

## 10. Defects found in this round, and fixed

| # | Defect | Since | Found by |
| --- | --- | --- | --- |
| 1 | The API prepared database access for every request, used or not; with thousands of viewers this alone took a third of its time (2.2) | the multilingual version | profiling under load |
| 2 | Counting viewers and building the playlist cost more with every viewer; at 6,000 viewers the stream stalled for nearly all of them (2.4) | the live studio of 29 December | load runs |
| 3 | The stream was answered differently by origin and by language while marked as cacheable: behind a cache or CDN, and after a change of player in one browser, viewers were refused segments (2.6) | the same | Chrome made to play like Safari |
| 4 | A database outage on air cost part of the recording and stalled every viewer (2.7) | the same | SQL Server stopped during a broadcast |
| 5 | A restart of the API on air cost about 10 seconds of the recording (4.2) | the same | the coded camera |
| 6 | A camera that changed its picture size on air left a recording that could not be decoded from that point, and viewers with the old picture (section 5) | the same | a synthetic camera told to change |
| 7 | On browsers that play HLS themselves, one error ended a live stream for the viewer (section 7) | the same | unit tests written for the retry |
| 8 | A player that had given up kept loading the stream behind its notice | the same | the same |
| 9 | The studio's notice of a slow connection, added in this round, showed half of the time that was really waiting, because Chrome hands over a part every two seconds and parts were counted | this round | comparing the notice with the length of the interruption |
| 10 | The rules for YouTube and Vimeo addresses were written twice, in the frontend and in the backend, and were not the same, so one side could accept an address that the other treated differently. An unlisted Vimeo event lost its key and could not be shown; `music.youtube.com` was not recognised (section 6) | the same | writing one list for both |

## 11. Not tested

Collected from the sections above, so that nothing has to be searched for.

**Camera, microphone and phones**

- A physical camera or microphone, on any computer. Chrome's synthetic devices and files stood in for them.
- Any phone, as the camera or as a viewer: front and back camera, a phone that is really turned, the screen switching off, another application in front, a change from Wi-Fi to mobile data, battery use.
- Any browser other than Chrome 158 on Linux: Chrome on Windows, macOS and Android, Edge, Safari on Mac, iPhone and iPad, Firefox (which can watch and cannot broadcast).
- iPhone playback of a stream with Opus sound.

**Providers and networks**

- **YouTube and Vimeo playback** (section 6).
- A real network between studio, server and viewers. Interruptions were made by switching the browser's network off and by slowing its upload; a mobile network that degrades in its own ways was not available.
- A commercial CDN; AWS S3 itself (an emulator was used on 29 December and not again in this round).
- `https`. The checks used `http://127.0.0.1`, which browsers treat as secure.

**Size**

- A broadcast longer than one hour.
- More than 9,000 simulated viewers, and more than one real viewer at a time.
- A server other than the two-core workspace.
- Several broadcasts on air at once under load; more than one instance of the API.

**Not repeated in this round** because nothing they cover was changed: see the appendix.

**As before**

- The 28 interface languages other than Arabic and English are machine drafts, including the two new notices of the studio. None was read by a native speaker.
- A screen reader; the dark theme with branding colours other than the default.

## 12. Repeating these checks

`docs/SETUP.md` has the commands: the backend and its tests (section 2), the checks on SQL Server (section 3), the frontend (section 4), a walk through the features in a browser (section 5), the live studio with a real camera, on a bad connection and with YouTube and Vimeo (section 6), and the cache in front of the stream (8.1).

- **The tests** of both projects and `verification/api-check.mjs` are in the delivery and are the ones run here.
- **The browser scenarios, the coded camera and the program that plays the viewers** are tied to the workspace (its addresses, its files, its Chrome processes) and are not part of the delivery. Section 4.1 and 2.1 describe them closely enough to repeat them with any tool; `docs/SETUP.md`, 6.6, gives the same interruptions as steps for a person with a real camera, which is the more valuable test.
- **Load**: any HLS load tool pointed at `/api/v1/live/<id>/index.m3u8` of a broadcast that is on air repeats 2.4. Give each simulated viewer its own `?v=<name>` if the viewer count is of interest.

The archives that are delivered are the ones the last row of the table in section 9 was run on: they were packed, extracted into empty folders and checked there, and not changed afterwards.

## Appendix: results of 29 December that were not repeated

These parts of the platform were not touched in this round, and their checks were not run again. The results are those of the report of 29 December.

| Check | Result on 29 December |
| --- | --- |
| The upgrade scripts other than `migrations-idempotent.sql` run with `sqlcmd`, and a second run of every script | pass; a second run changes nothing. (The idempotent script, `dotnet ef database update` and the migrations at start-up were run again in this round, from the archive: section 9) |
| Upgrade of a database from the MVP, with its data | pass |
| The API check with the media storage in an S3 emulator | pass |
| Lighthouse on a simulated phone, home page | 85–89 with picture banners, 95 without |

There is no new migration in this delivery, so a database that is at the state of 29 December needs no change.
