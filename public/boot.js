/*
 * Runs before the page is drawn, so it is a plain script and not part of the application bundle.
 *
 * 1. It puts the visitor's theme (their own choice, or the system setting when they made none) on <html> before the
 *    first paint, so a dark page never flashes light. The key is the one src/shared/theme/theme.ts writes.
 * 2. On the home page it asks the API for the content of the page straight away, while the application is still
 *    being downloaded, and starts fetching the picture of the first banner as soon as the answer names it. The
 *    application picks the answer up instead of asking again (src/modules/home/services/earlyHome.ts).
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
  if (window.location.pathname !== '/' || typeof window.fetch !== 'function') {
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

  function preloadFirstBanner(home) {
    var banner = home && home.banners && home.banners[0];

    if (!banner || !banner.imageUrl) {
      return;
    }

    var link = document.createElement('link');
    var sizes = storedSizes(banner.imageUrl);

    link.setAttribute('rel', 'preload');
    link.setAttribute('as', 'image');
    link.setAttribute('fetchpriority', 'high');

    if (sizes) {
      // No address besides the list of sizes: a browser that cannot choose from the list then fetches nothing early,
      // instead of the full-size file, which the page would not use.
      link.setAttribute('imagesrcset', sizes);
      // The width HeroBanners.tsx gives the picture (HERO_IMAGE_SIZES).
      link.setAttribute('imagesizes', '(min-width: 1024px) 45vw, 100vw');
    } else {
      link.setAttribute('href', banner.imageUrl);
    }

    document.head.appendChild(link);
  }

  var answer = window
    .fetch(base.replace(/\/+$/, '') + '/api/v1/home', { headers: { Accept: 'application/json', 'Accept-Language': language }, credentials: 'omit' })
    .then(function (response) {
      if (!response.ok) {
        throw new Error('home ' + response.status);
      }

      return response.json();
    })
    .then(function (body) {
      if (!body || !body.data) {
        throw new Error('home without data');
      }

      preloadFirstBanner(body.data);

      return body.data;
    });

  // A failure is handled by the application, which then asks the API itself; this only keeps the console quiet.
  answer.catch(function () {});

  window.__fadaaIqraaHome = { language: language, data: answer };
})();
