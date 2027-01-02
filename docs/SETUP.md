# FADAA IQRAA — setup and execution

How to run the backend and the frontend of this delivery, how to repeat the checks of the verification report, and how to try the live studio with a real camera. Two packages belong together: `FadaaIqraa-Backend` and `FadaaIqraa-Frontend`. Use them as a pair; the frontend needs the endpoints of this backend.

Commands are written for a POSIX shell. In PowerShell, set a variable for one command with `$env:NAME = "value"` on the line before it instead of the `NAME=value command` form.

## 1. What you need

| Tool | Version | For |
| --- | --- | --- |
| .NET SDK | 9.0.x | the backend |
| SQL Server | 2019 or later, Azure SQL, LocalDB, or the Docker image | the database |
| Node.js and npm | 22.12 or later, npm 10 or later | the frontend, and the backend's two check scripts (they start on Node 18, but `api-check.mjs` checks the WebSocket of the live comments only on Node 22 or later, which has a WebSocket client built in) |
| Docker | any current version | only if you want SQL Server in a container |
| ffmpeg and ffprobe | a build with libx264 and AAC (the checks here ran with 6.1) | converting uploaded videos into streams of several sizes (2.7). Without them a video can still be uploaded and is then served as the file it is |
| A current Chrome or Edge, or Safari | Chrome/Edge 126 or later | only for the person who broadcasts from the studio page; visitors can use any current browser |

## 2. Backend

### 2.1 A SQL Server, if you have none

```bash
docker run -d --name fadaa-sql -e "ACCEPT_EULA=Y" -e "MSSQL_SA_PASSWORD=<a strong password>" -p 1433:1433 mcr.microsoft.com/mssql/server:2022-latest
```

The password must satisfy SQL Server's policy (at least eight characters with upper case, lower case, digits or symbols), or the container stops right after it starts. This image is what the delivery was verified on.

### 2.2 Restore, build, test

```bash
cd FadaaIqraa-Backend
dotnet restore
dotnet tool restore
dotnet build -c Release
dotnet test
```

Expected: the restore reads from nuget.org only; the build reports `0 Warning(s)` and `0 Error(s)`; the tests report 545 passed in `FadaaIqraa.UnitTests` and 196 passed in `FadaaIqraa.IntegrationTests` (the tests that convert a video need `ffmpeg` and `ffprobe`; where they are not installed those tests are reported as skipped). Run like this, the tests use SQLite in memory and need no database server; section 3 runs them on SQL Server.

### 2.3 Secrets

Nothing secret is in the package. For development:

```bash
cd FadaaIqraa.API
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost,1433;Database=FadaaIqraa;User Id=sa;Password=<the password>;Encrypt=True;TrustServerCertificate=True"
dotnet user-secrets set "Jwt:SigningKey" "<at least 32 random characters, for example the output of: openssl rand -base64 48>"
dotnet user-secrets set "Seed:Admin:Email" "<administrator email>"
dotnet user-secrets set "Seed:Admin:Password" "<administrator password>"
cd ..
```

The administrator password needs 8 to 128 characters with an upper-case letter, a lower-case letter, a digit and a special character. For hosting, the same settings are environment variables; `.env.example` lists them.

### 2.4 The database

**A new database:**

```bash
dotnet ef database update --project FadaaIqraa.Infrastructure --startup-project FadaaIqraa.API
```

It creates the database and applies fourteen migrations: `InitialCreate`, `AddMultilingualContent`, `AddMediaLibrary`, `AddStationHierarchy`, `AddHomeLayout`, `AddPersonalImagesAndCategoryImages`, `AddHomeRows`, `AddPodcastsAndLive`, `AddPhaseTwo`, `AddExpansionPhaseB`, `AddExpansionPhaseC`, `AddExpansionPhaseD`, `AddExpansionPhaseE`, `AddExpansionPhaseF`. The last four are new in this delivery. On SQL Server 2022 the result is 99 tables, 1,069 columns, 134 foreign keys and 233 indexes besides the primary keys.

The database must run at compatibility level 130 or higher (the default of a database created on SQL Server 2016 or later): lists of ids are passed to queries with `OPENJSON`. A database restored from a much older server can be raised with `ALTER DATABASE FadaaIqraa SET COMPATIBILITY_LEVEL = 150`.

**An existing database:** take a backup, then run the same command. Only the migrations your database does not have yet are applied, and every one of them only adds tables and columns; no existing table, column or row is dropped or rewritten. A database that received the previous delivery (expansion Phase B) gets four migrations: 29 new tables and 27 new columns (on media files, content items, channels, podcasts, broadcasts, academies, the rows of the home page and the daily view counts). They drop nothing. One statement fills a new column, `ContentItems.AnnouncedAt`, for the items that are already published, so that nobody is notified about content that was there before. At its next start the API then adds rows of its own: the 249 countries, new permissions and two roles, new settings, the search index of what you have, and four sections of the home page (2.6). An upgrade of a Phase B database with data was run three ways for this delivery; the report is in `docs/FINAL_IMPLEMENTATION_REPORT.md`, section 5.

**With SQL scripts instead of the tool** (for a DBA who wants to review what runs):

| Script | Use |
| --- | --- |
| `database/migrations-idempotent.sql` | all fourteen migrations; on an empty database, or on any earlier state whose history table uses the shipped ids |
| `database/upgrade-to-multilingual.sql` | the second migration, for a database at the MVP schema |
| `database/upgrade-to-phase-1.sql` | the five migrations of Phase 1 |
| `database/upgrade-to-podcasts-and-live.sql` | the eighth migration, for a database that already has Phase 1 |
| `database/upgrade-to-phase-2.sql` | the ninth migration, for a database that already has podcasts and live broadcasts. It also runs as one batch with its two `GO` lines removed, for the query window of a web control panel |
| `database/upgrade-to-expansion-phase-b.sql` | the tenth migration, for a database of the Phase 2 delivery. It also runs as one batch with its `GO` lines removed |
| `database/upgrade-to-expansion-final.sql` | the last four migrations, for a database of expansion Phase B (the previous delivery). It also runs as one batch with its `GO` lines removed, and a second run changes nothing. |

Each script skips a step whose migration is already recorded, so running one twice changes nothing.

```bash
sqlcmd -S localhost,1433 -U sa -P '<the password>' -C -Q "CREATE DATABASE FadaaIqraa"
sqlcmd -S localhost,1433 -U sa -P '<the password>' -C -b -f 65001 -d FadaaIqraa -i database/migrations-idempotent.sql
```

`-b` makes `sqlcmd` stop at the first error and report failure; `-f 65001` makes it read the file as UTF-8 (two of the scripts hold the native names of languages; they also carry a byte order mark for tools that look for one). The scripts set the session options that filtered indexes need by themselves, and run inside one transaction with `XACT_ABORT ON`: a script either completes or leaves the database as it was. They can be run from SSMS or Azure Data Studio unchanged.

### 2.5 Run

```bash
dotnet dev-certs https --trust
dotnet run --project FadaaIqraa.API --launch-profile https
```

The API seeds the reference data and the administrator on its first start and listens on `https://localhost:7080` and `http://localhost:5080`. Swagger is at `https://localhost:7080/swagger`. Uploaded images, audio and video files, the streams made from uploaded videos and the recordings of live broadcasts go to `FadaaIqraa.API/media-storage`.

Two addresses outside `/api` tell a load balancer or a monitor how the process is: `GET /health/live` answers `Healthy` as long as the process answers at all, and `GET /health/ready` answers `Healthy` when the database can be reached and `Unhealthy` with status 503 when it cannot. They need no sign-in and say nothing else.

### 2.6 The home page at the first start of this version

The API arranges the home page by itself only once, and only in two cases:

- **A database that has not seen the expansion at all** (new, or upgraded from Phase 2 or earlier) gets the recommended page: nineteen sections (featured, trending, recently added, most watched, series and programmes, documentaries, lessons, broadcasts, podcasts, children, the personal ones and others). Your built-in blocks keep the order and state you gave them, your own rows stay as they are, and the content showcase block moves to the end, switched off, because the new sections show the same lists.
- **A database of expansion Phase B** already has that page. It gets four more sections, each once and at its place in the recommended order: "Continue Watching" (تابع المشاهدة), "Series and Programs" (السلاسل والبرامج), "Recommended for You" (مقترحات لك) and "From Your Country" (من بلدك). The first, the third and the fourth show only to the member or visitor they have something for; the second is left out while there is no published series. Nothing you arranged is removed or switched off; the sections after the new ones move down by one place.

To keep the home page exactly as it is, start the API that first time with:

```bash
Seed__Home__ApplyRecommendedLayout=false
```

The page then keeps its blocks and rows in their order, and the button **"Add the recommended sections" (إضافة الأقسام المقترحة)** in the dashboard adds the missing ones whenever you want them. Afterwards the setting has no effect. Everything the first start did can be undone in **Dashboard → "Home page" (الصفحة الرئيسية)**: delete sections, switch the showcase on, drag it to its place.

### 2.7 Video upload and conversion

An administrator uploads a video from the dashboard; no address of another service is needed. What happens, and what it needs:

1. **The browser sends the file in parts** to `/api/v1/admin/uploads`, 8 MiB each unless configured otherwise, and the API writes each part to the storage as it arrives (the local folder, or the bucket as a multipart upload). Nothing is kept in memory or in the database. An upload that was interrupted continues with the parts that are missing; after the page was closed, choose the same file again within 48 hours and only those parts are sent.
2. **A job converts the file** with `ffmpeg`: a stream (HLS) in every size among 240p, 360p, 480p, 720p, 1080p, 1440p and 2160p that is not larger than the original nor than `Media__Processing__MaxHeight` (1080 unless changed), a poster and eight stills to choose a poster from. The player picks the size that fits the connection and lets the viewer choose one. The upload answers at once; the conversion runs in the background.
3. **The video is "Ready" when its stream has been read back from the storage**, not before. An item that uses it cannot be published earlier, and a failed conversion says why and can be started again.

`ffmpeg` and `ffprobe` must be installed where the API runs (`apt install ffmpeg`, or the build of your choice with libx264 and AAC). They are found on the `PATH`; `Media__Processing__FfmpegPath` and `Media__Processing__FfprobePath` name them when they are somewhere else. When the API cannot start them, a video that was uploaded is marked as failed with that reason; install the tools and press **"Convert again" (إعادة التحويل)**. With `Media__Processing__Enabled=false` nothing is converted and a video is served as the file that was uploaded.

| Setting | Default | Meaning |
| --- | --- | --- |
| `Media__Upload__ChunkBytes` | 8388608 | Size of a part. 64 KiB to 64 MiB with the local folder, 5 MiB to 64 MiB with S3 (S3 accepts no smaller part). A very large file gets larger parts by itself so that their number stays within the limit |
| `Media__Upload__MaxBytes` | 10737418240 | Largest file, 10 GiB; at most 50 GiB |
| `Media__Upload__SessionHours` | 48 | How long an unfinished upload can be continued (1 to 336). Afterwards its parts are removed |
| `Media__Upload__MaxOpenSessionsPerUser` | 10 | Unfinished uploads one person may have at a time |
| `Media__Processing__Enabled` | true | false: store videos as they are |
| `Media__Processing__MaxHeight` | 1080 | Largest size that is produced (240 to 2160). **Set 2160 to get 1440p and 4K renditions of a 4K original**; they take several times the processor time and the storage of 1080p |
| `Media__Processing__SegmentSeconds` | 6 | Length of a piece of the stream (2 to 10) |
| `Media__Processing__Preset` | veryfast | The x264 preset: slower presets give smaller files for more processor time |
| `Media__Processing__Threads` | 0 | Threads `ffmpeg` may use; 0 lets it decide |
| `Media__Processing__StillCount` | 8 | Stills offered as a poster (1 to 20) |
| `Media__Processing__MaxHours` | 12 | A conversion that runs longer is stopped and marked as failed |
| `Media__Processing__WorkPath` | empty | Folder for the files of a running conversion; empty means the system's temporary folder. It needs room for the original and its renditions together |
| `Jobs__Enabled` | true | Whether this instance of the API does background work (conversions, notifications). See below |
| `Jobs__PollSeconds` | 5 | How often it looks for work (1 to 300) |
| `Jobs__LeaseMinutes` | 15 | After this time without a sign of life a job is taken over by a running worker (2 to 240) |

**Where the work runs.** The worker is part of the API process. On one server nothing has to be set. With several instances, conversions compete with visitors for the processor: keep `Jobs__Enabled=true` on one instance (it can be one that receives no visitors) and set `false` on the others. Two workers at once do not take the same job, but this was not tried with two processes here.

**Formats.** MP4, MOV, WebM and MKV are accepted; what a file is, is decided by its first bytes and not by its name. Subtitles are WebVTT or SubRip files, one per language, and are stored as WebVTT. The conversion writes one audio track.

### 2.8 Notifications and e-mail

Members are told on the site about new content of what they follow, about a broadcast that starts, about a reminder they asked for, about a decision on their application and about announcements an administrator sends. The events are collected by the same background worker once a minute, so `Jobs__Enabled=true` must hold on one instance (2.7); a notification appears within about a minute of its cause.

E-mail is an additional way, off until it is configured, and sent only to members who chose it under **"Preferences" (التفضيلات)**:

```bash
Email__Host=<smtp host>
Email__Port=587
Email__UserName=<user>
Email__Password=<password>
Email__UseSsl=true
Email__FromAddress=<no-reply@your-domain>
Email__FromName=Fadaa Iqraa
```

`Email__UseSsl=true` means STARTTLS on the port you give (587 for most services). Implicit TLS on port 465 is not supported by the mail client of .NET. The messages are plain text in the language of the member. **Dashboard → "Notifications" (الإشعارات)** shows whether the worker and the e-mail sender are configured and how many deliveries failed. Web push was not built.

### 2.9 The request log

A request that ends with a server error is always written to the log with its method, path (without the query), status, duration, the member's id and the client address. To get a line for every request, an access log, set:

```bash
RequestLog__Enabled=true
```

Expect one line per request, in the console and in `logs/`. The traffic of a live stream and the two health addresses are left out. The development settings have it switched on.

## 3. The checks on SQL Server

These were run for this delivery on SQL Server 2022 (the container of 2.1); the results are in the verification report, section 3. They are worth repeating on your own server, because that is the one the platform will live on. Together they take about ten minutes.

1. **The integration tests on SQL Server.** Each test class creates its own database with a random name, applies the fourteen migrations, runs, and drops the database. The login must be allowed to create databases.

   ```bash
   FADAA_TEST_SQLSERVER="Server=localhost,1433;User Id=sa;Password=<the password>;Encrypt=True;TrustServerCertificate=True" dotnet test tests/FadaaIqraa.IntegrationTests
   ```

   Expected: 196 passed, in two or three minutes.

2. **The migrations on an empty database.** Section 2.4, then:

   ```bash
   dotnet ef migrations list --project FadaaIqraa.Infrastructure --startup-project FadaaIqraa.API
   dotnet ef migrations has-pending-model-changes --project FadaaIqraa.Infrastructure --startup-project FadaaIqraa.API
   ```

   Expected: the fourteen migrations, none marked `(Pending)`, and `No changes have been made to the model since the last migration.`

3. **The API on SQL Server, endpoint by endpoint.** The script signs in as several users, more often than the API's default limit of 10 sign-ins per minute allows, so start the API for this run with a higher limit:

   ```bash
   RateLimiting__AuthenticationPermitLimit=1000 dotnet run --project FadaaIqraa.API --launch-profile https
   ```

   and in a second terminal:

   ```bash
   node verification/api-check.mjs --base=https://localhost:7080 --email=<administrator email> --password=<administrator password>
   ```

   Expected: `Checks: 1,919 passed, 0 failed` (a few more or fewer in some runs: while the script waits for a reference to be indexed, for a video to be converted or for a notification to be delivered it asks again, and every answer counts as a check) and `Endpoints: 390 of 390 in the OpenAPI document were called`. The script uploads a small video and waits for its conversion, so `ffmpeg` must be installed (2.7) and the worker must be on (on Node 22 or later; an older Node skips the WebSocket of the live comments and reports a few checks fewer). With an AI provider configured, add `--assistant-chat=true` to let the script ask the assistant one question as well; that sends one request to your provider. The script creates and removes records and lists what it had to leave behind; use a database you can discard. On a new database it sets the recommended sections of the home page aside while it runs and puts the page back as it found it; on a home page that an administrator has arranged it stops before it changes anything. It sends a small stream of its own, built from MP4 boxes, so no camera is needed. Near its end it waits about half a minute: it checks that a spent refresh token is refused once the renewal window has passed. If you changed `Auth:RefreshTokenReuseGraceSeconds`, tell the script with `--grace-seconds=<the value>`. If Node refuses the development certificate, run the API with `--launch-profile http` and use `--base=http://localhost:5080`.

4. **The upgrade of your own data.** Restore a copy of your current database under another name, point the connection string at the copy, note the row counts, and update:

   ```sql
   SELECT (SELECT COUNT(*) FROM Stations) AS Stations, (SELECT COUNT(*) FROM ContentItems) AS ContentItems, (SELECT COUNT(*) FROM Users) AS Users,
          (SELECT COUNT(*) FROM Courses) AS Courses, (SELECT COUNT(*) FROM Questions) AS Questions, (SELECT COUNT(*) FROM StationTranslations) AS StationTranslations,
          (SELECT COUNT(*) FROM MediaAssets) AS MediaAssets;
   ```

   ```bash
   dotnet ef database update --project FadaaIqraa.Infrastructure --startup-project FadaaIqraa.API
   ```

   Run the query again: the counts must be the same. Start the API against the copy and sign in: the dashboard must show your stations, content and images, and **Roles and permissions** must show the three new permissions (`live.moderate`, `assistant.view`, `assistant.manage`) on the administrator roles.

5. **The frontend on that API.** Sections 5 and 6 below.

## 4. Frontend

```bash
cd FadaaIqraa-Frontend
npm ci
npm run i18n:check
npm run build
npm test
```

Expected: the translation check ends with `Translation files are consistent.`; the build ends without errors; the tests report 906 passed in 85 files.

```bash
npm run dev
```

The development server is at `http://localhost:5173` and calls the backend at `https://localhost:7080` (set in `.env.development`). That origin is already in the backend's development CORS list. To use the backend's `http` profile instead, create `.env.development.local` with `VITE_API_BASE_URL=http://localhost:5080`.

## 5. Both together: a walk through the platform

With the backend (2.5) and the frontend (`npm run dev`) running, open `http://localhost:5173` and sign in with the administrator account. The interface opens in Arabic; the names below are the English labels with the Arabic ones in brackets, and the language can be changed from the header.

### 5.1 Channels, images and the home page (Phase 1)

1. **Stations (المحطات) → edit a station.** Under "Logo" (الشعار) press "Choose from device" (اختيار من الجهاز) and pick a picture. Crop it, upload it, save. The list shows the logo.
2. In the same form, drop a picture on "Cover image" (صورة الغلاف) and save. Edit another station and set its "Parent channel" (القناة الأم) to the first one: it becomes a subchannel and its category locks to the parent's.
3. In **Stations**, set "Level" (المستوى) to "Main channels only" (القنوات الرئيسية فقط) and use the arrows of two rows to change their order. Reload: the order holds.
4. **Media library (مكتبة الوسائط)**: both pictures are there, each marked "In use" (مستخدمة). Open one: it names the station. It offers no delete while it is in use. Upload two more pictures at once, then delete one of them.
5. **Home page (الصفحة الرئيسية) → "Add banner" (إضافة لافتة)**: a title, a picture, a channel, and `/stations` as the link of the "Watch now" button. Save. Open the public home page in another tab: the banner has replaced the heading. Switch the banner off and reload the public page: the heading is back.
6. **Home page → "Home page sections" (أقسام الصفحة الرئيسية)**: move "Questions and community" (يسألونك والمجتمع) to the top with the arrows and switch "Knowledge portals" (أبواب المعرفة) off. Reload the public home page: the order has changed and that section is gone.
7. On the public site, open the main channel of step 2: its cover runs across the page, with the logo and the subchannel listed. Open the subchannel: it names its main channel and links back.
8. Change the language to English, then to Urdu: the page mirrors and the texts are translated.
9. Sign out, register a normal account, and open `/admin`: the page says "Access not permitted" (الدخول غير مصرّح). On the account page, under "Profile picture" (الصورة الشخصية), press "Choose from device", crop and upload: the picture appears in the header. Press "Remove" (إزالة): it is gone.
10. Still signed in, press the browser's reload button twice in quick succession, or duplicate the tab: you stay signed in in both.
11. Sign in as the administrator again. **Station categories (تصنيفات المحطات) → edit a category**: upload a "Category picture" (صورة التصنيف) and save. On the public channels page it stands beside the heading of that category.
12. **Home page → "Content rows" (صفوف المحتوى) → "Add row" (إضافة صف)**: a title, "Chosen by hand" (اختيار يدوي), search the published content, add four or five items, order them with the arrows, save. Open the public home page: the row follows the content showcase as one line that moves sideways. A row with nothing to show does not appear.

### 5.2 Podcasts

1. **Podcast categories (تصنيفات البودكاست) → "Add category" (إضافة تصنيف)**: a name, and an English name under the translations. Categories are shared by podcasts and live broadcasts.
2. **Podcasts (البودكاست) → "Add podcast" (إضافة بودكاست)**: title, description, category, "Presenters" (المقدمون), and a cover with "Choose from device". Save. The podcast is a draft and is not on the site. In its row open "Publishing status" (حالة النشر) and choose "Publish" (نشر).
3. Click the name of the podcast to open its episodes, then **"Add episode" (إضافة حلقة)**: a title, "Type" (النوع) audio, and under "Recording" (التسجيل) press "Upload a file" (رفع ملف) and choose an MP3 or M4A file from your device. A bar shows the upload; the duration is read from the file. Save, then choose "Publish now" (نشر الآن) from the row's menu.
4. Add a second episode of type video. Under "Recording" choose "External address" (عنوان خارجي) and paste the address of an MP4 file or a YouTube link. Save, then choose "Schedule…" (جدولة…) and a time a few minutes ahead: the row shows the time, and the episode appears on the site by itself when it comes.
5. Change the order of the two episodes with the arrows, and choose "Feature" (تمييز) for one of them.
6. **Media library → "Audio" (الصوتيات)**: the uploaded file is listed, in use by the episode, and cannot be deleted while it is.
7. On the public site open **Podcast (البودكاست)** in the header: "Latest episodes", "Featured episodes", "Featured podcasts", "Podcast categories" and "All podcasts" are filled from what you entered; sections with nothing to show do not appear. Open the episode and press play. Search for a word of its title. Open the page on a phone or narrow the window: the layout follows.

### 5.3 Live broadcasts

1. **Live broadcasts (البث المباشر) → "New broadcast" (بث جديد)**: a title, a description, a category, a thumbnail, "Source" (المصدر) "Studio camera" (كاميرا الاستوديو), and "Record the broadcast" (تسجيل البث) switched on. A start time is optional; with one, the broadcast is listed under "Upcoming broadcasts" once it is shown on the site. Save.
2. In its row press **"Open studio" (فتح الاستوديو)**, then "Allow camera and microphone" (السماح بالكاميرا والميكروفون). The browser asks for permission; the preview appears. Choose the camera, the microphone and the quality, try "Turn camera off" and "Mute microphone", then press **"Go live" (بدء البث)**. The page shows "On air" (على الهواء), the time on air, the number of viewers and the highest number so far.
3. In another browser, or a private window, open the public site: the home page announces the broadcast at its top, and **Live (البث المباشر)** lists it under "Live now" (مباشر الآن). Open it: the picture starts within about ten seconds and runs six to ten seconds behind the camera.
4. Back in the studio press **"End broadcast" (إنهاء البث)** and confirm. The studio reports "The recording is ready", and the viewer's page turns into the recording without a reload.
5. Press **"Turn the recording into an episode" (تحويل التسجيل إلى حلقة)**, choose a podcast, and open the episode: it is a draft with the title, the texts and the thumbnail of the broadcast. Publish it from the page of the podcast; it plays on the public podcast pages.
6. **"New broadcast"** again, this time with "Source" **"External stream" (بث خارجي)** and, as "Stream address" (عنوان البث), the `.m3u8` address of a stream, a YouTube link, a Vimeo link or a direct link to a media file. Any other address is refused. "Preview" (معاينة) plays the stream inside the dialog. Save, then from the row's menu choose "Show" (إظهار) and "Set on air" (وضعه على الهواء). With a start and an end time the broadcast goes on air and ends by itself.
7. From the menu of a broadcast that is on air choose **"Switch source…" (تبديل المصدر…)**: from the external stream to the studio camera or back. Viewers follow without reloading.
8. Sign in as a normal member: the public pages play; `/admin/live` answers "Access not permitted". A role with `live.view` and `live.manage` but without `live.broadcast` can prepare broadcasts and cannot go on air.

If you have no stream at hand for step 6, `ffmpeg` can make one on your machine. This is the stream the verification used:

```bash
mkdir ext-live
ffmpeg -re -f lavfi -i testsrc2=size=640x360:rate=25 -f lavfi -i sine=frequency=440:sample_rate=44100 \
  -c:v libx264 -preset ultrafast -tune zerolatency -pix_fmt yuv420p -g 50 -keyint_min 50 -sc_threshold 0 -b:v 600k -c:a aac -b:a 96k \
  -f hls -hls_time 2 -hls_list_size 6 -hls_flags delete_segments+omit_endlist ext-live/index.m3u8
```

Serve the folder from a web server that allows other sites to read it (the player fetches the stream from the page, so the stream's server must send `Access-Control-Allow-Origin`) and that does not cache the playlist, for example:

```bash
npx http-server ext-live -p 8090 --cors -c-1
```

The stream address is then `http://localhost:8090/index.m3u8`. This server was checked for the two headers and the content types; the verification itself served the stream from a small server of its own with the same headers. Stop `ffmpeg` to end the stream.

### 5.4 Favourites, comments, the prayer bar, the assistant and provider sign-in (Phase 2)

1. **Favourites.** Sign in as a normal member and open the public site. Press the heart on a card ("Add to favorites", إضافة إلى المفضلة): it fills. Open a video and press "Save" (حفظ); it turns into "Saved" (محفوظ). Reload: the hearts are still filled. Do the same for a podcast, an episode and a channel. From the account menu of the header open **"My favorites" (مفضلتي)**: everything is there, with a tab per kind; remove one. Sign out and press a heart: the site asks you to sign in and brings you back to the same page.
2. **Following.** Open a channel and press **"Follow" (متابعة)**: the number beside "Followers" (المتابعون) rises by one. Open **"Following" (المتابَعات)** from the account menu: the channel, and under it the latest content it published. The account page links to both pages with their counts.
3. **Comments on a broadcast.** Set a broadcast on air (5.3) and open its page in two browsers, one signed in as the member and one as the administrator. "Live chat" (التعليقات المباشرة) stands beside the player, or under it on a narrow screen. Write a comment as the member: it appears in both at once, and the header of the panel counts the people taking part. As the administrator open the menu of that comment: "Reply" (رد), "Pin" (تثبيت), "Restrict" (تقييد), delete. From the menu "Moderation of the chat" (إشراف التعليقات) in the header of the panel choose "Switch comments off" (إيقاف التعليقات), then on again, and open "Restrictions and moderation log" (القيود وسجل الإشراف). Try a link and the same comment twice as the member: both are refused with their reason. A visitor who is not signed in reads the comments and sees a link to sign in where the field would be. End the broadcast: the panel shows what was written and takes nothing new.
4. In the dashboard, **Settings (الإعدادات) → "Live comments" (التعليقات المباشرة)** holds the words that are refused, one on each line; extend the list. The form of a broadcast has a checkbox **"Allow viewers to comment" (السماح للمشاهدين بالتعليق)**.
5. **The prayer bar** is under the main menu of every public page. On a first visit it shows the main city of your time zone, marked "approximate" (تقريبي). Press **"Prayer times settings" (إعدادات مواقيت الصلاة)** at the end of the bar (on a phone, the pin at the start of the bar opens the same settings): "Use my position" (استخدام موقعي) makes the browser ask for permission; "Find a city" (ابحث عن مدينة) searches the list. Change the "Calculation method" (طريقة حساب المواقيت) and the "Afternoon prayer (Asr)" (صلاة العصر) and watch the times change. Switch on "Play the Adhan at prayer time" (تشغيل الأذان وقت الصلاة) and press "Test the sound" (تجربة الصوت): until a recording is set in the dashboard, a short tone plays. Narrow the window: the content travels through the bar; the pause button stops it.
6. In the dashboard, **Settings → "Prayer times" (مواقيت الصلاة)**: "Address of the Adhan recording played at prayer time", and the switch that removes the bar for everyone.
7. **The assistant** shows nothing until an AI provider is configured (section 10). Then: dashboard, **"Assistant" (المساعد)**: "Test the provider" (اختبار المزوّد); "Add a reference" (إضافة مرجع) with a title and a pasted text or a document, and wait until its status is "Indexed" (مفهرس); switch on "The assistant answers visitors" (المساعد يجيب الزوار) and save. On the site a round button "Ask the assistant" (اسأل المساعد) appears in the lower corner. Ask something your reference answers: the answer is written piece by piece, is labelled "From the approved sources" (من المصادر المعتمدة) and lists the reference. Ask something it does not answer: "No approved source was found" (لم يُعثر على مصدر معتمد). As a member, open "Conversations" (المحادثات): rename and delete.
8. **Google and Apple** show nothing until their client ids are configured (section 9). Then the login and registration pages show "Continue with Google" and "Continue with Apple", and the account page has a section **"Sign-in methods" (وسائل الدخول)** to link and unlink them and, for an account created that way, to set a password.

### 5.5 The new home page, the announcement and the menu (expansion, Phase B)

1. **The announcement.** Open the site: a slim line above the menu says that the platform is in Beta. Press **"Send feedback" (أرسل ملاحظتك)**, choose a kind, write a few words and send. Close the line with the cross: it stays away on the next pages and after a reload.
2. In the dashboard, **"Visitor feedback" (ملاحظات الزوار)** lists what you sent, with the page it was written on; mark it as reviewed. **"Announcement bar" (شريط الإعلان)**: change the text, tick **"Show it again to visitors who closed it" (إظهاره مجدداً لمن أغلقه من الزوار)** and save; the line is back on the site with the new text. Switch it off and it is gone for everyone.
3. **The menu.** Move the pointer over **"Discover" (اكتشف)**, **"Islamic Knowledge" (العلوم الإسلامية)** or **"My Library" (مكتبتي)**: a panel opens with five places and a line about each. Escape closes it. Narrow the window to the width of a phone: a bar at the bottom holds four places, and **"More" (المزيد)** opens the whole menu.
4. **The home page.** Scroll: sections arrive as you go, each a line that moves sideways, with arrows on a wide screen. "View all" opens **Discover** narrowed the same way; its filters stay in the address.
5. **Watch later.** Sign in as a member and press the clock on a card. Open **"My Library" → "Watch later" (المشاهدة لاحقاً)**: the item is there, and the home page has a section with it.
6. **The builder.** Dashboard → "Home page": under **"Order of the home page" (ترتيب الصفحة الرئيسية)** drag a line by its handle, or focus the handle and press the arrow keys, or use the two arrow buttons; reload the site and the order followed. **"Add section" (إضافة قسم)** opens the gallery of templates; add one, or **"Start from an empty section" (ابدأ من قسم فارغ)** and choose a rule, a card style and filters. Switch a line off and on; set a schedule. **"Page settings" (إعدادات الصفحة)** holds the largest number of sections the page shows.
7. **A cinematic banner.** Add a banner, leave the layout "Cinematic", upload a wide picture and, if you have one, an upright picture for phones; under "What the banner features" choose a published item. The site opens with the picture across the top, the details of the item and the buttons to watch it, to keep it as a favourite and to watch it later.

### 5.6 Uploading a video, a series and the player (expansion, Phase C)

`ffmpeg` must be installed (2.7).

1. Dashboard → **"Media library" (مكتبة الوسائط)**: choose the video tab and drop a video file on the page. A row shows the share that was sent, the speed and the time left; pause it and continue it. When the last part is there the file is listed as being converted, and a little later as ready, without a reload.
2. Open the file: play the stream, choose one of the stills as its poster, and add a subtitle file (`.vtt` or `.srt`) with its language.
3. Dashboard → **"Content" (المحتوى)** → new item of the kind video: under the media choose **the file from the library** instead of an address, and publish. While a video is still being converted, publishing waits for it.
4. Dashboard → **"Series" (السلاسل والبرامج)**: create a series with a poster and a wide picture, add a second season, and give it episodes: existing videos, or new ones created from the series. Change their order; publish the series.
5. On the site, open **"Series" (السلاسل والبرامج)** and the series: the first episode starts from the button; the player has the sizes of the stream, the speed, the subtitles, a wide view, full screen and keyboard keys (space, the arrows, M, F, T). At the end the next episode is announced with a countdown that can be cancelled.
6. Sign in as a member, watch half of an episode and leave. The home page now has **"Continue Watching" (تابع المشاهدة)**; the episode opens where you left it, and **"My Library" → "Viewing history" (سجل المشاهدة)** lists it.

### 5.7 Countries, scholars and representatives (expansion, Phase D)

1. On the site, the menu entry **"Around the world" (حول العالم)** leads to **"Countries" (البلدان)**, **"Scholars and presenters" (العلماء والمقدمون)** and **"Representatives" (ممثلو فضاء إقرأ)**. The countries page lists every country with its flag; search, or narrow by continent. Choose a country as yours on its page: nothing asks for your location.
2. Dashboard → **"Countries" (البلدان)**: open a country, write its introduction and an announcement, upload a cover, mark it as featured. Content, channels, series, podcasts, broadcasts and academies have a country field in their forms; what carries a country appears on its page.
3. Dashboard → **"Scholars and presenters" (العلماء والمقدمون)**: add a profile. It is not verified until someone with the permission `people.verify` says so. Name the people of an item or a series in its form; their profile lists the work, and a member can follow them.
4. Sign in as a member and open **"Representatives" → "Apply to become a representative" (تقدّم لتكون ممثلاً)**. Fill in the form. In the dashboard, **"Representatives" (الممثلون)** lists the application: read it, approve it and assign countries. The member now has **"Representative workspace" (مساحة الممثل)** in the account menu and nothing of the dashboard; what they send for their countries waits under **"Content"** with the filter for submitted items until an administrator publishes it. The public profile shows none of the private fields of the application.

### 5.8 Search, the personal library, notifications and review (expansion, Phase E)

1. Type in the search field of the header: suggestions appear while you type. The results page has filters (kind, section, country, language, person, channel, length, date, live or recorded, quality), marks the words that were found, and says so when it corrected a misspelled word.
2. As a member: save a video to a new playlist from its page; open **"My Library" (مكتبتي)** for everything you saved, follow and started. **"Preferences" (التفضيلات)** holds the languages and sections recommendations should prefer and which notifications you want. **"Recommended for you"** says for each item why it is there.
3. The bell in the header counts what is new. Follow a channel, publish an item of that channel in the dashboard, and wait a minute: the bell shows it. Dashboard → **"Notifications" (الإشعارات)** sends an announcement to every member.
4. Dashboard → **"Settings" (الإعدادات)** → "Editorial workflow" (سير العمل التحريري): switch on **"Require a reviewer's approval before publishing" (اشتراط اعتماد المراجع قبل النشر)**. An item is then published only after someone with the permission `content.review` approved it; **"Editorial review" (المراجعة التحريرية)** lists what waits, and the history of an item says who did what. The content form has fields for the source, a warning, references and the surah.
5. Give an item a surah: **"Quran" (القرآن)** now opens the Quran page with the surahs. Dashboard → **"Home page"** has a tab for each themed page (Quran, knowledge, Hajj and Umrah, family, Ramadan): a page appears in the menu once it has a section with items. The Ramadan season is a switch and two dates under "Seasons" (المواسم) in the settings; while it is on, the sections of the Ramadan page lead the home page.

### 5.9 Reports and search engines (expansion, Phase F)

1. Dashboard → **"Reports" (التقارير)**: members, views, watch time, the most viewed items, the most followed channels, countries, languages, the state of uploads and conversions and the applications of representatives, for a period you choose. The figures come from the database; watch time is counted from this version on, by the platform's own player.
2. View the source of a public page in the browser's inspector: the head carries the canonical address, one alternate link per language (`?lang=`), Open Graph and Twitter tags and structured data. `https://<site>/robots.txt` names the sitemap, which the API writes at `/api/v1/seo/sitemap.xml`. Set the public address of the site in **Settings → "Public website address" (عنوان الموقع العام)**, and `VITE_SITE_URL` when building the frontend.

## 6. Trying the live studio with a real camera

The verification sent real streams from the studio page to separate viewers, for up to an hour and through every interruption that could be staged, but the camera was always Chrome's built-in synthetic one or a file, on a machine without camera, microphone or screen (verification report, section 5). What a physical camera, a phone and other browsers do is for you to try; this section is the procedure. 6.6 has the interruptions as steps, 6.7 YouTube and Vimeo.

### 6.1 On one computer

`localhost` counts as a secure address for browsers, so the camera works with the development setup of sections 2.5 and 4 as it is.

1. Open `http://localhost:5173` in Chrome or Edge, sign in as the administrator and follow 5.3, steps 1 and 2. If the browser shows no permission prompt, look at the camera symbol in the address bar: the permission may have been refused earlier.
2. Watch in a second browser (Firefox and Safari can watch; a private window of the same browser works too) as in step 3.
3. While on air, try these and compare with what the verification measured:

| Try | Expected |
| --- | --- |
| Wave at the camera and count until the viewer shows it | 6 to 10 seconds (measured with the synthetic camera: about 6) |
| Speak; listen on the viewer | sound in step with the picture |
| Open two more viewer windows | the studio's viewer number follows within half a minute |
| In the studio tab open the developer tools, Network, and choose "Offline" for ten seconds, then "No throttling" | the studio shows "Reconnecting…" and returns to "On air" by itself; the recording has no gap (6.6). Viewers: after a break of a few seconds their player goes on by itself; once the page has shown its waiting notice (no picture for eight seconds) the picture comes back by itself and they press play |
| Change "Quality" (الجودة) on air | the picture is interrupted for a moment and continues in the new size |
| Choose another camera or microphone on air | the same |
| Close the studio tab without ending, and open the studio again within two minutes | "Continue the broadcast here" (متابعة البث من هنا) takes the broadcast over |
| Close the studio tab and wait more than two minutes | the server ends the broadcast and keeps the recording up to that point |
| Restart the API while on air | the studio reconnects and continues, and the recording has no gap (measured: no second missing). The stream is back five to eight seconds after the restart began; a viewer's player has stopped by then and is started again with its play button |
| Stop SQL Server for half a minute while on air | the studio stays on air and the recording is complete afterwards. Viewers play on for as long as the API still remembers the permissions of the studio's account, which it reads from the database again every 60 seconds. If the database is still away at that moment, the parts the studio sends are refused until it is back: the studio keeps them and sends them afterwards, as it does when its own connection is away; viewers meanwhile see the waiting notice and press play when the picture returns |
| End the broadcast | the recording has the length of the broadcast and plays from start to end |
| On a computer without a camera, or with the camera unplugged: go live | the studio goes on air with the microphone alone; viewers hear the broadcast, the picture stays black |

### 6.2 A phone or a second computer as a viewer

Viewers need no secure address, so plain `http` inside your network is enough. Replace `<address>` with the network address of the computer that runs the platform (for example `192.168.1.20`).

1. Run the API on the network instead of on `localhost` only, and allow the frontend's network origin:

   ```bash
   ASPNETCORE_ENVIRONMENT=Development ASPNETCORE_URLS=http://0.0.0.0:5080 Cors__AllowedOrigins__2=http://<address>:5173 \
   dotnet run --project FadaaIqraa.API --no-launch-profile
   ```

2. Tell the frontend where the API is, in `FadaaIqraa-Frontend/.env.development.local`:

   ```
   VITE_API_BASE_URL=http://<address>:5080
   ```

   and start it on the network: `npm run dev -- --host`.
3. Let the firewall of the computer accept ports 5080 and 5173 on the private network.
4. On the computer, use `http://localhost:5173` for the dashboard and the studio as before. On the phone open `http://<address>:5173` and watch.

### 6.3 A phone as the camera

Browsers give the camera to pages on `https` only (and to `localhost`). On `http://<address>:5173` the studio page says "Browsers hand out the camera to secure (https) addresses only" and offers no buttons. Two ways:

- **Android, for a quick trial.** In Chrome on the phone open `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, enter `http://<address>:5173`, choose "Enabled" and relaunch. With the setup of 6.2 the studio then works on the phone. Remove the entry afterwards.
- **Any phone, and the proper way.** Put the platform on an `https` address: a test server with a certificate, with the reverse proxy sending `/api` and `/media` to the API and everything else to the built frontend, as the READMEs describe for production. On an iPhone this is the only way; Safari has no such switch.

On the phone, sign in as the administrator, open the broadcast's studio and go live. Things to look at that only a phone shows, none of which could be tried on a real phone:

| Try | Expected |
| --- | --- |
| The "Camera" list | the front and the back camera, by the names the phone gives them |
| Turn the phone while on air | viewers see a break of two to three seconds, then the picture in its new shape. The studio starts the stream afresh because a recording cannot change its picture size; the recording has a cut of about two seconds there. (With a synthetic camera: on air again 2.4 seconds after the change.) |
| Leave the phone alone for a few minutes | the screen stays on while the broadcast is on air |
| Open another application and come back within two minutes | mobile browsers stop the camera of a page that is not visible. Back on the page, the studio opens the camera again by itself and continues; the screen stays on again. After more than two minutes the server has ended the broadcast and kept the recording |
| Walk from Wi-Fi to mobile data on air | "Reconnecting…", then "On air"; what was recorded in between is sent afterwards |
| A weak connection | after about five seconds the studio says "The connection is slow: … of the broadcast is still waiting" and suggests a lower quality; choose "Low (360p)" |
| Hold the phone sideways as a viewer | the player fits the screen; before 30 December it was taller than the screen |

### 6.4 What the browsers can do

| Browser of the person who broadcasts | Status |
| --- | --- |
| Chrome on Linux (version 158) | **Verified.** Records H.264 with Opus sound, because Chrome on Linux has no AAC encoder. |
| Chrome or Edge 126 or later on Windows or macOS | Expected to work, with AAC sound. Not tried. |
| Chrome on Android | Expected to work. Not tried. |
| Safari on Mac, iPhone, iPad | Expected to work: Safari records MP4. Not tried. |
| Firefox | Cannot broadcast: it records WebM only. The studio page says so instead of offering buttons. It can watch. |

Viewers: every browser that plays HLS, natively (Safari) or through the player's own code (all others). A stream with Opus sound, sent from Chrome on Linux, may be silent or refused on iPhones with a system older than iOS 17, by what others report; a stream from Chrome on Windows or macOS, or from Safari, carries AAC and has no such limit. The studio tells its operator when the computer can only send Opus. Neither case could be tried here.

### 6.5 If something does not work

| What you see | Cause |
| --- | --- |
| "This browser cannot broadcast" | the browser cannot record MP4 (Firefox, old Chrome), or the page is not on `https` |
| "The browser did not allow the camera or the microphone" | permission refused; allow it in the site settings of the browser |
| "The camera or the microphone is in use by another application" | a meeting application holds the camera |
| "This broadcast is already on air from another window or device" | the studio of this broadcast is open elsewhere; "Continue the broadcast here" takes over |
| Viewers see "The broadcast will start in a moment" for long | nothing arrives from the studio: its tab is in the background on a phone, its connection is gone, or a proxy in front of the API buffers or refuses the uploads |
| The viewer's picture stops every few seconds | the upload of the studio is too slow for the chosen quality; choose "Low (360p)" |
| The studio says "The connection is slow: … of the broadcast is still waiting to be sent" | the same, seen from the studio: more is recorded than the connection carries away. What waits is sent as soon as the connection allows, up to two minutes of it; choose a lower quality |
| The studio says that this browser sends sound that older iPhones cannot play | Chrome on Linux has no AAC encoder and sends Opus. Broadcast from Chrome or Edge on Windows or macOS, or from Safari, if viewers on older iPhones matter |
| Viewers get nothing, or fall far behind, behind a reverse proxy | the proxy keeps the playlist `/api/v1/live/…/index.m3u8` for longer than a second or two, or buffers the uploads of the studio; see 8.1 |
| Viewers on some browsers get nothing behind a cache or CDN, others play | the cache hands out copies made by a version before 30 December, or adds headers of its own; the stream must reach the viewer with `Access-Control-Allow-Origin: *` (8.1) |

### 6.6 A bad connection, a long broadcast, many viewers

These are the interruptions the verification staged, as steps for a person with a real camera. The figures are what was measured there with a camera picture that numbers its seconds (verification report, section 4).

| Try, while on air with recording switched on | Expected | Measured |
| --- | --- | --- |
| Developer tools of the studio tab → Network → "Offline" for 30 seconds, then "No throttling" | "Reconnecting…"; from five seconds on, a notice that says how much of the broadcast is waiting; back to "On air" by itself; viewers see the waiting notice after eight seconds, get the picture back by themselves and press play | on air again 1.4 seconds after the connection was back; the picture playable at the viewer 5 seconds after that; **no second missing** from the recording |
| The same for 100 seconds | the same; the notice counts up to about a minute and a half | **no second missing** |
| The same for more than two minutes | the API ends the broadcast after 120 seconds of silence (`Live:IngestTimeoutSeconds`); the studio says that the broadcast has ended; the recording is whole up to the cut | as described |
| Network → add a custom profile with 480 kbit/s upload, and select it for 45 seconds at "Standard (720p)" | the notice "The connection is slow…"; viewers fall behind and freeze now and then; after the speed returns the broadcast catches up within seconds | notice after 5 seconds; caught up 1 second after; **no second missing** |
| Restart the API | 6.1 | **no second missing** |
| Stop SQL Server for half a minute | 6.1 | **no second missing**; the studio stayed "On air" |
| Reload the studio page, allow the camera, "Continue the broadcast here" | viewers see a short break | a cut of about three seconds in the recording |
| Broadcast for an hour | "On air" throughout; the recording has the length of the broadcast | on air for 3,621 seconds without an interruption; a recording of 3,618 seconds with no second missing; the session of the person who broadcasts was renewed three times unnoticed. At the end of your recording, check that sound and picture are still together: in the verification they were 0.3 seconds apart after the hour, which was traced to the overloaded test machine and its stand-in for a camera (verification report, section 3), and could not be tried with real devices |
| Many viewers | open as many viewer windows and devices as you have | one real browser played without a freeze among 2,000 simulated viewers |

After each trial, open the recording on the public page and look at the place of the interruption, or compare its length with the time on air.

### 6.7 YouTube and Vimeo

The workspace of the verification could not reach YouTube or Vimeo, so **playback inside their frames has never been seen**. Everything up to the frame was checked (verification report, section 6). To see it:

1. **Live broadcasts → "New broadcast"**, "Source" "External stream", and as the address any public YouTube video or live stream, for example `https://www.youtube.com/watch?v=<id>`, `https://youtu.be/<id>` or `https://www.youtube.com/live/<id>`. "Preview" must show YouTube's player inside the dialog.
2. Save, "Show", "Set on air", and open the broadcast on the public site, on a computer and on a phone. The video must play inside the page; on an iPhone it must stay in the page instead of taking over the screen.
3. The same with a Vimeo video (`https://vimeo.com/<number>`), with an unlisted one (`https://vimeo.com/<number>/<key>`) and, if you have one, a Vimeo live event (`https://vimeo.com/event/<number>`, unlisted: `https://vimeo.com/event/<number>/<key>`).

| What you may see | Cause |
| --- | --- |
| YouTube: "Error 153" or "Video player configuration error" | YouTube was not told which page shows the video. The player's frame asks the browser to send it (`referrerpolicy`); an extension or a browser setting that strips referrers takes it away again |
| YouTube: "Video unavailable. Watch on YouTube" | the owner of the video does not allow it on other sites |
| Vimeo: "Sorry, because of its privacy settings, this video cannot be played here" | in the video's settings on Vimeo, under "Embed", your domain is not allowed |
| The address is refused in the form | it is a channel, a playlist or a search, not a video or a stream; open the video itself and copy its address |
| An empty frame | a Content-Security-Policy of your site without the providers in `frame-src` (section 8) |

## 7. Without SQL Server: the lighter checks

Everything reported for this delivery ran on SQL Server. The tools of the earlier deliveries still work and need no server.

**The API on a SQLite file**, for a quick look or for the API check where no SQL Server is at hand:

```bash
cd FadaaIqraa-Backend
dotnet build
Jwt__SigningKey="$(openssl rand -base64 48)" Seed__Admin__Email=admin@example.org Seed__Admin__Password='<a password>' \
Verification__DatabasePath=/tmp/fadaa-check.db ASPNETCORE_URLS=http://127.0.0.1:5080 Cors__AllowedOrigins__0=http://localhost:5173 \
Swagger__Enabled=true RateLimiting__AuthenticationPermitLimit=1000 \
dotnet run --project tests/FadaaIqraa.VerificationHost --no-build
```

In a second terminal: `node verification/api-check.mjs --base=http://127.0.0.1:5080 --email=admin@example.org --password='<a password>'`. For the frontend against it, set `VITE_API_BASE_URL=http://127.0.0.1:5080` in `.env.development.local` and run `npm run dev`.

**SQL Server checks by reading**, with Microsoft's own parser and schema model (DacFx), in `verification/sqlserver-offline`:

```bash
cd FadaaIqraa-Backend
dotnet build
dotnet ef migrations script --project FadaaIqraa.Infrastructure --startup-project FadaaIqraa.API --no-build -o /tmp/chain.sql
FADAA_SQLSERVER_QUERY_LOG=/tmp/queries.jsonl dotnet test tests/FadaaIqraa.IntegrationTests
dotnet run --project verification/sqlserver-offline -c Release -- /tmp/chain.sql \
  --scripts database/migrations-idempotent.sql database/upgrade-to-multilingual.sql database/upgrade-to-phase-1.sql database/upgrade-to-podcasts-and-live.sql \
    database/upgrade-to-phase-2.sql database/upgrade-to-expansion-phase-b.sql \
  --queries /tmp/queries.jsonl
```

Expected last line: `No findings.`

## 8. Going to production

The two READMEs cover deployment in full. The points that matter most:

**New with the final delivery (expansion, Phases C to F)**

- **`ffmpeg` and `ffprobe` on the server that runs the worker** (2.7), and room in the work folder for the largest original with its renditions.
- **One instance does the background work.** With several instances set `Jobs__Enabled=false` on all but one (2.7). Notifications depend on it as well (2.8).
- **The proxy must let the parts of an upload through**: a request body of the part size plus 1 MiB on `/api/v1/admin/uploads/` (9 MiB with the default, 65 MiB at most), without buffering to disk if possible. nginx: `client_max_body_size 70m;` for that location. IIS: `maxAllowedContentLength` at least as large.
- **Serve the streams from the storage, not through the API.** With `Media__Provider=S3` and `Media__PublicBaseUrl` set to the bucket or the CDN in front of it, the player fetches playlists and pieces from there. The bucket then needs a CORS rule that allows `GET` and `HEAD` from the origin of the site (the player reads the stream and the subtitles with scripts), besides the read access described below. With the local folder the API serves the files under `/media` itself; put a caching proxy or a CDN in front of `/media` for an audience of any size, the files never change under the same address.
- **Storage grows with videos**: the original is kept next to its renditions. The five renditions of a 1080p original are written at 0.4, 0.8, 1.4, 2.8 and 5 Mbit/s of video plus sound, 11 Mbit/s together: at most about 82 MB per minute of video, less for a quiet picture. A 4K original with `MaxHeight` 2160 adds 9 and 16 Mbit/s, about 190 MB per minute more.
- **Search engines and link previews.** Build the frontend with `VITE_SITE_URL` (the public address of the site) so that `robots.txt` names the sitemap; set **Settings → "Public website address" (عنوان الموقع العام)** so that the sitemap and the previews use that address. Programs that draw a preview of a link (WhatsApp, Telegram, Facebook, X, LinkedIn, Slack, Discord) do not run scripts; one optional rule at the web server hands them the small page the API writes for the same address (8.3).
- **Health probes**: `/health/live` and `/health/ready` (2.5).
- **Permissions.** `SuperAdmin` and `Admin` receive the new permissions at the first start of this version (countries, people, representatives, `content.review`, `notifications.send`); `ContentManager` receives `countries.view`, `people.view` and `people.manage`. Two roles are added: `Representative` (may submit content for assigned countries, nothing of the dashboard) and `Reviewer` (may read content and approve it). Roles you created yourself receive nothing.
- **The 28 interface translations other than Arabic and English** of the new texts are machine drafts, like the earlier ones.

**New with Phase 2**

- **The live comments use a WebSocket** at `/hubs/live-chat`, outside `/api`. The proxy must pass the upgrade (8.2). Without it the comments still work, with a delay of up to six seconds. Several instances of the API may serve the comments; the stream itself still needs one (below).
- **The assistant streams its answers** from `/api/v1/assistant/chat`. The proxy must not buffer or compress that address (8.2).
- **Tell the API the visitor's address.** The assistant's daily limit for visitors and the limits per minute count by client address. Behind a proxy, set `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true` for the API, and only when the API cannot be reached except through the proxy (8.2).
- **One new secret**: the key of the AI provider (`Ai__OpenAI__ApiKey` or `Ai__Anthropic__ApiKey`). Google and Apple sign-in need no secret on the server.
- **A Content-Security-Policy**, if you set one, needs the additions listed in the frontend README, "Content security policy and permissions". The site must not send `Permissions-Policy: geolocation=()`.
- **Permissions.** `SuperAdmin` and `Admin` receive `live.moderate`, `assistant.view` and `assistant.manage` at the first start of this version, `ContentManager` receives `live.moderate`. Roles you created yourself receive nothing.

**New with the podcast section and the live studio**

- **`https` is required for the dashboard**, or the studio cannot open the camera. The public site should be on `https` as well; a page on `https` cannot play a stream from an `http` address.
- **Run one instance of the API**, or route `/api/v1/live/*` and `/api/v1/admin/live-broadcasts/*` to one instance: a live stream is held in the memory of the process that receives it. Recordings, podcasts and everything else are in the database and the storage and do not depend on this.
- **The reverse proxy must let the uploads through** without buffering them: audio and video files up to `Media:MaxFileUploadBytes` (500 MB unless changed) on `/api/v1/admin/media/files`, and what the studio sends on `/api/v1/admin/live-broadcasts/` (a few hundred kilobytes per second; after an interruption up to 6 MB in one request, and the API accepts up to 24 MB). The frontend README has an nginx example with both ("Production build and deployment"). IIS has its own limit for request bodies (`maxAllowedContentLength`, 30 MB by default); raise it to the size of the largest file you will upload.
- **The stream under `/api/v1/live/` may pass through unchanged or be cached, as 8.1 describes.** What must not happen is a playlist that is kept for more than a second or two: viewers would fall behind or stall.
- **Room for uploads.** A large audio or video upload is kept in a temporary file on the API's server while it arrives (`ASPNETCORE_TEMP`, or the system's temporary folder) and then copied to the storage; that folder needs room for the largest file.
- **Storage grows with recordings**: the studio asks the browser for 0.8, 1.8 and 4 Mbit/s of video at 360p, 720p and 1080p plus 128 kbit/s of sound, which is about 7, 14 and 31 MB per minute; a quiet picture needs less. Recordings live under `live/` in the media storage (the local folder or the bucket). Deleting a recording in the dashboard deletes its files.
- **Back up the media storage together with the database.** The database holds the addresses; the storage holds the images, the audio and video files and the recordings.
- **Permissions.** `SuperAdmin`, `Admin` and `ContentManager` receive `podcasts.*` and `live.*` at the first start of this version. Roles you created yourself receive nothing; grant them in the dashboard. `live.broadcast` is the permission to go on air.
- **A Content-Security-Policy**, if you set one, must allow the API origin in `connect-src` and `media-src` (the player fetches the stream), `blob:` in `media-src` and `worker-src` (the player feeds the video element from memory), the origins of external streams in `connect-src` and `media-src`, and `https://www.youtube-nocookie.com`, `https://player.vimeo.com` and `https://vimeo.com` in `frame-src` if you link YouTube or Vimeo.

**Unchanged from the previous deliveries**

- Set `Media:PublicBaseUrl` to the public address of the uploaded files. Behind a reverse proxy the API cannot work it out.
- Forward `/media/` to the API, or serve the files from a bucket and a CDN (`Media:Provider=S3`). With S3, visitors must be able to read the objects: allow `s3:GetObject` for everyone in the **bucket policy**, or keep the bucket private and put a CDN in front of it that is allowed to read. The API sets no access rule on the objects it stores.
- `Auth:RefreshTokenReuseGraceSeconds` (30 by default, 0 to 300) is the time during which a refresh token that has just been exchanged is accepted once more, so that two page loads or two tabs at the same moment do not end the session. Set it to 0 for the strict behaviour.
- `RateLimiting:UploadPermitLimit` and `RateLimiting:UploadWindowSeconds` limit how often a signed-in person may upload a profile picture. Behind a proxy the API sees the proxy's address unless forwarded headers are configured, and the limit is then shared by everyone.
- Apply the migrations with a reviewed script rather than at start-up, unless the deployment is a single instance.
- The 28 interface translations other than Arabic and English are machine drafts, including the texts of the podcast and live sections. Have them reviewed before they are presented as official.


### 8.1 A cache in front of the stream, for larger audiences

Every viewer of a broadcast needs the same few files, so a caching proxy or a CDN in front of the API can answer almost all of their requests. Since 30 December the API answers the playlist, the headers and the segments of a stream alike for every viewer (`Access-Control-Allow-Origin: *`, nothing that depends on the origin or the language of the caller), so one cached copy serves all of them.

What a cache has to do:

| Address | Rule |
| --- | --- |
| `/api/v1/live/<id>/s<number>.m4s` and `/api/v1/live/<id>/p<part>/init.mp4` | keep for as long as the API says (`Cache-Control: public, max-age=60`); one copy per address |
| `/api/v1/live/<id>/index.m3u8?v=<viewer>` | keep for **one second**, and ignore the `?v=` part when deciding whether two requests are the same. The API marks the playlist as `no-store`; the cache has to be told to keep it for a second anyway |
| `/api/v1/live-broadcasts/<id>/state` | do not cache. It counts the viewers and passes through; watch pages ask every 4 to 10 seconds, less often as the audience grows |
| everything else under `/api/` | pass through, as before |

nginx, as it was run for the verification (version 1.25.4). `fadaa_api` is the API; adapt the listening address, add TLS, and keep the other `location` blocks of the frontend README:

```nginx
proxy_cache_path /var/cache/nginx-live levels=1:2 keys_zone=live:20m max_size=2g inactive=2m use_temp_path=off;

upstream fadaa_api {
  server 127.0.0.1:5080;
  keepalive 64;
}

server {
  # ...

  # Segments and stream headers: the same bytes for every viewer, kept for as long as the API allows.
  location ~ ^/api/v1/live/[0-9a-fA-F-]+/(s[0-9]+\.m4s|p[0-9]+/init\.mp4)$ {
    proxy_pass http://fadaa_api;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_cache live;
    proxy_cache_key $uri;
    proxy_cache_lock on;
    proxy_cache_use_stale updating;
  }

  # The playlist changes every two seconds: one copy per second is shared by all viewers.
  location ~ ^/api/v1/live/[0-9a-fA-F-]+/index\.m3u8$ {
    proxy_pass http://fadaa_api;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_cache live;
    proxy_cache_key $uri;
    proxy_ignore_headers Cache-Control;
    proxy_cache_valid 200 1s;
    proxy_cache_lock on;
    proxy_cache_lock_timeout 2s;
  }

  location /api/ {
    proxy_pass http://fadaa_api;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 32m;
  }
}
```

Measured with this configuration on the two-core test machine, nginx and the API side by side: 3,000 simulated viewers of one stream took 16 % of a core in the API (56 % without the cache) and 19 % in nginx; 6,000 took 15 % (80 % without) and 27 %. No viewer stalled, and the API still counted every viewer. A segment asked for first by a player that names no origin and then by a script player was answered from the same copy and could be read by both.

Notes:

- nginx counts cache time in whole seconds, so a playlist can be up to two seconds old. Viewers are then up to two seconds further behind the camera, which is the price of the cache.
- With the playlist cached, viewers are counted from their state requests alone. Nothing has to be configured for that.
- **A CDN** needs the same three rules. With most products that is: a rule for `*.m4s` and `init.mp4` that respects the origin's `Cache-Control`; a rule for `index.m3u8` with an edge lifetime of one second and the query string left out of the cache key; and no caching for the rest of `/api/`. This was not run with a CDN product.
- The recordings under `/media/live/` never change once written and are served with a long cache lifetime already; a cache or CDN in front of `/media/` needs no special rule.
- The live addresses still have to reach **one** instance of the API; a cache does not change that.

### 8.2 The live comments and the assistant behind a proxy

Add to the server block of 8.1, before `location /api/`:

```nginx
  # The comments of live broadcasts: a WebSocket. It may go to any instance of the API.
  location /hubs/ {
    proxy_pass http://fadaa_api;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 120s;
  }

  # The assistant writes its answer as it arrives from the model.
  location = /api/v1/assistant/chat {
    proxy_pass http://fadaa_api;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_buffering off;
    gzip off;
    proxy_read_timeout 180s;
  }
```

- The API sends a keep-alive over the WebSocket every fifteen seconds, so the connection is never idle for as long as the timeout.
- The API marks the assistant's stream with `X-Accel-Buffering: no`, which nginx obeys even without the second block; the block makes the timeout explicit. A CDN in front of the site must be told the same: no buffering, no compression and no caching for that address.
- **The visitor's address.** With the headers above, the proxy tells the API who is asking; the API believes them only when started with `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true`. Without that setting every visitor counts as the proxy, and the assistant's daily limit for visitors is shared by all of them. With it, the API trusts the header from whoever connects, so the API's port must not be reachable from outside.
- This configuration was **not run here**: there is no proxy in the verification environment. What was verified without one is in the Phase 2 report, section 6.

### 8.3 Link previews

WhatsApp, Telegram, Facebook, X, LinkedIn, Slack and Discord draw the preview of a link from the tags of the page, and they do not run scripts: from the site alone they would see the same empty page for every address. The API writes a small page with the tags of any public address, `GET /api/v1/seo/preview?path=<path>&lang=<code>`: title, description, picture, canonical address, one alternate link per language, structured data; 404 for an address that does not exist and `noindex` for a private one. One rule at the web server hands that page to those programs. Search engines are not in the list: they render the site itself.

For nginx, in the `http` block:

```nginx
map $http_user_agent $link_preview {
  default 0;
  "~*(facebookexternalhit|Facebot|Twitterbot|WhatsApp|TelegramBot|LinkedInBot|Slackbot|Discordbot|SkypeUriPreview|Pinterest|vkShare|redditbot|Embedly|Viber)" 1;
}

# The path as it was sent, still percent-encoded and without the query.
map $request_uri $preview_path {
  default /;
  "~^(?<encoded>[^?]+)" $encoded;
}
```

and in the `server` block of the site, where `/api/` is already passed on to the API:

```nginx
location / {
  try_files $uri @page;
}

location @page {
  if ($link_preview) {
    rewrite ^ /api/v1/seo/preview?path=$preview_path last;
  }
  rewrite ^ /index.html last;
}
```

The path must be handed over encoded, as above: most addresses of the site are Arabic, and a decoded Arabic path inside a query is not a valid request. A `?lang=` of the link is kept by the rewrite. The rule is optional; without it links still open, and only their previews show the general title of the site. This configuration was tried here with nginx 1.25 in front of the built site and the API (report, section 7); other web servers need the same two conditions written in their own way.

## 9. Sign-in with Google and Apple

Both are off until their client id is set, and neither needs a secret on the server. The Phase 2 report, sections 10 and 11, has every step; in short:

**Google**

1. Google Cloud console, "Google Auth Platform": fill in **Branding** (name, support email, authorised domain, privacy policy link).
2. **Clients → Create client → Web application**. Under **Authorized JavaScript origins** add the origin of the site, for example `https://www.example.org`. For a development machine add `http://localhost` and `http://localhost:5173`. No redirect URI is needed.
3. Give the client id to the API and restart it:

   ```bash
   dotnet user-secrets set "Auth:External:Google:ClientId" "<client-id>.apps.googleusercontent.com"     # development
   Auth__External__Google__ClientId=<client-id>.apps.googleusercontent.com                              # hosting
   ```

4. The login page shows "Continue with Google".

**Apple** (needs the deployed site: Apple accepts neither `localhost` nor plain `http`)

1. Apple Developer, "Certificates, Identifiers & Profiles" → **Identifiers**: an App ID with "Sign in with Apple" enabled must exist.
2. **+ → Services IDs**: a description and an identifier such as `org.example.web`. Open it, select **Sign in with Apple**, **Configure**: choose the primary App ID; under **Website URLs** enter the host of the site as a domain (`www.example.org`) and its origin as a return URL (`https://www.example.org`). Save.
3. Give the identifier to the API and restart it:

   ```bash
   Auth__External__Apple__ClientId=org.example.web
   ```

4. The login page shows "Continue with Apple".

Neither provider was contacted during the verification; the flows ran against a local stand-in that signs tokens of the same format (Phase 2 report, 6.3).

## 10. The assistant: connecting an AI provider

```bash
# an OpenAI-compatible service
Ai__Provider=OpenAI
Ai__OpenAI__ApiKey=<api-key>
Ai__OpenAI__Model=<model-name>
# Ai__OpenAI__BaseUrl=https://<service-host>/v1     only for a service other than OpenAI itself

# or Anthropic
Ai__Provider=Anthropic
Ai__Anthropic__ApiKey=<api-key>
Ai__Anthropic__Model=<model-name>
```

In development the same settings can be user secrets (`dotnet user-secrets set "Ai:Provider" "OpenAI"`, `"Ai:OpenAI:ApiKey"`, `"Ai:OpenAI:Model"`). Restart the API, then follow step 7 of 5.4. The key stays on the server; the dashboard shows the provider and the model only.

Before opening the assistant to visitors, go through the eight questions of the Phase 2 report, section 9.4: no real model was connected during the verification, so how your model keeps to the rules is yours to check.
