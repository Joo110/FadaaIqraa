/*
 * Runs before the page is drawn, so it is a plain script and not part of the application bundle.
 *
 * 1. It puts the visitor's theme (their own choice, or the system setting when they made none) on <html> before the
 *    first paint, so a dark page never flashes light. The key is the one src/shared/theme/theme.ts writes.
 * 2. On the home page it asks the API for the content of the page straight away, while the application is still
 *    being downloaded, and starts fetching the picture of the first banner as soon as the answer names it. The
 *    application picks the answer up instead of asking again (src/modules/home/services/earlyHome.ts).
 * 3. It keeps the announcement that came with that answer where the application looks for it first
 *    (src/modules/announcement/services/announcementStorage.ts), so the bar above the menu is drawn with the page
 *    instead of pushing it down a moment later. On every other page of the site it asks for the announcement
 *    itself, once: when the browser does not hold it yet.
 * 4. It tells the application what the first screen still waits for (`__fadaaIqraaFirstPaint`). The application
 *    gives those answers a moment before it draws (src/app/firstPaint.ts): a page drawn without them would show the
 *    bar, and on the home page the banners, a moment later and move everything under them.
 */
(function () {
  var theme = 'light';

  try {
    var stored = window.localStorage.getItem('fadaa-iqraa.theme');

    if (stored === 'dark' || (stored !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      theme = 'dark';
    }
  } catch (error) {
    theme = 'light';
  }

  document.documentElement.setAttribute('data-theme', theme);
})();

(function () {
  var path = window.location.pathname;
  var onHome = path === '/';

  // The dashboard and the two sign-in pages have no announcement bar: nothing on their first screen waits for the API.
  if (typeof window.fetch !== 'function' || (!onHome && /^\/(admin|login|register)(\/|$)/.test(path))) {
    return;
  }

  var meta = document.querySelector('meta[name="fadaa-iqraa:api"]');
  var base = (meta && meta.getAttribute('content')) || '';
  var language = 'ar';

  // The placeholder is left as it is when the build was given no API address: the API is then on this origin.
  if (base.charAt(0) === '%') {
    base = '';
  }

  try {
    language = window.localStorage.getItem('fadaa-iqraa.language') || 'ar';
  } catch (error) {
    language = 'ar';
  }

  // A link that names a language (`?lang=tr`) wins, as it does in src/i18n/config.ts, which removes it from the
  // address afterwards. A code the site does not know makes the application ask again in its own language.
  try {
    var asked = new URLSearchParams(window.location.search).get('lang');

    if (asked && /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(asked)) {
      language = asked;
    }
  } catch (error) {
    // The stored language stands.
  }

  // Same rule as src/shared/utils/storedImages.ts: an uploaded picture is stored as o-<width>x<height>.webp with
  // copies named w<width>.webp for every standard width below it.
  function storedSizes(url) {
    var match = /^(.*\/)o-(\d+)x(\d+)\.webp([?#].*)?$/.exec(url);
    var widths = [160, 320, 640, 960, 1280, 1920];
    var sources = [];

    if (!match || !(Number(match[2]) > 0 && Number(match[3]) > 0)) {
      return null;
    }

    for (var index = 0; index < widths.length; index += 1) {
      if (widths[index] < Number(match[2])) {
        sources.push(match[1] + 'w' + widths[index] + '.webp ' + widths[index] + 'w');
      }
    }

    sources.push(url + ' ' + match[2] + 'w');

    return sources.join(', ');
  }

  // Same choice as HeroBanners.tsx: a cinematic banner fills the width of the page, with the picture made for phones
  // on a narrow screen and the picture of what it features when it has none of its own; a classic banner shows its
  // own picture in a frame beside the text.
  function firstPicture(banner) {
    if (banner.layout !== 'Cinematic') {
      return { url: banner.imageUrl, sizes: '(min-width: 1024px) 45vw, 100vw' };
    }

    var narrow = typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches;

    return {
      url: (narrow && banner.mobileImageUrl) || banner.imageUrl || (banner.content && banner.content.thumbnailUrl) || (banner.broadcast && banner.broadcast.thumbnailUrl) || null,
      sizes: '100vw',
    };
  }

  function preloadFirstBanner(home) {
    var banner = home && home.banners && home.banners[0];
    var picture = banner ? firstPicture(banner) : null;

    if (!picture || !picture.url) {
      return;
    }

    var link = document.createElement('link');
    var sizes = storedSizes(picture.url);

    link.setAttribute('rel', 'preload');
    link.setAttribute('as', 'image');
    link.setAttribute('fetchpriority', 'high');

    if (sizes) {
      // No address besides the list of sizes: a browser that cannot choose from the list then fetches nothing early,
      // instead of the full-size file, which the page would not use.
      link.setAttribute('imagesrcset', sizes);
      // The width HeroBanners.tsx gives the picture (HERO_IMAGE_SIZES, or HERO_COVER_SIZES for a cinematic banner).
      link.setAttribute('imagesizes', picture.sizes);
    } else {
      link.setAttribute('href', picture.url);
    }

    document.head.appendChild(link);
  }

  function get(resource) {
    return window
      .fetch(base.replace(/\/+$/, '') + '/api/v1/' + resource, { headers: { Accept: 'application/json', 'Accept-Language': language }, credentials: 'omit' })
      .then(function (response) {
        if (!response.ok) {
          throw new Error(resource + ' ' + response.status);
        }

        return response.json();
      });
  }

  function keep(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      // Without storage the next visit starts as a first one.
    }
  }

  function rememberAnnouncement(announcement) {
    keep('fadaa-iqraa.announcement.shown', JSON.stringify({ language: language, announcement: announcement, at: Date.now() }));
  }

  /** Whether the browser holds what the API last said about the announcement in this language. */
  function knowsAnnouncement() {
    try {
      var stored = JSON.parse(window.localStorage.getItem('fadaa-iqraa.announcement.shown') || 'null');

      return Boolean(stored) && stored.language === language;
    } catch (error) {
      return false;
    }
  }

  /** What stood at the top of the home page on the last visit: the key src/modules/home/services/heroMemory.ts reads. */
  function lastHero() {
    try {
      return window.localStorage.getItem('fadaa-iqraa.home.hero');
    } catch (error) {
      return null;
    }
  }

  function settled() {}

  if (!onHome) {
    // A visitor who has been here is shown the announcement the browser kept, and the application checks it later.
    if (knowsAnnouncement()) {
      return;
    }

    var first = { language: language, data: null, value: undefined };

    first.data = get('announcement').then(function (body) {
      if (!body || body.success !== true) {
        throw new Error('announcement without an answer');
      }

      first.value = body.data || null;
      rememberAnnouncement(first.value);

      return first.value;
    });

    // A failure is handled by the application, which then asks the API itself; this only keeps the console quiet.
    first.data.catch(settled);

    window.__fadaaIqraaAnnouncement = first;
    window.__fadaaIqraaFirstPaint = first.data.then(settled, settled);

    return;
  }

  var early = { language: language, data: null, value: undefined };

  early.data = get('home').then(function (body) {
    if (!body || !body.data) {
      throw new Error('home without data');
    }

    var home = body.data;

    early.value = home;
    preloadFirstBanner(home);

    // An API from before the announcement sends no such field; then nothing is known and nothing is kept.
    if (home.announcement !== undefined) {
      rememberAnnouncement(home.announcement);
    }

    keep('fadaa-iqraa.home.hero', home.banners && home.banners[0] ? (home.banners[0].layout === 'Cinematic' ? 'Cinematic' : 'Split') : 'none');

    return home;
  });

  // A failure is handled by the application, which then asks the API itself; this only keeps the console quiet.
  early.data.catch(settled);

  window.__fadaaIqraaHome = early;

  // The hero of a site without banners needs nothing from the API, so a visitor who saw that hero last time, and whose
  // browser holds the announcement, gets the page at once. Everyone else is better served by a short wait.
  if (!(lastHero() === 'none' && knowsAnnouncement())) {
    window.__fadaaIqraaFirstPaint = early.data.then(settled, settled);
  }
})();
