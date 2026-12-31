/**
 * Builds the two small data files of the prayer times bar from the city list of the `city-timezones` package
 * (a development dependency, MIT licence):
 *
 *   src/modules/prayer/data/cities.json   every city a visitor can pick, largest first
 *   src/modules/prayer/data/zones.json    the largest city of every time zone, for a first guess before the
 *                                         visitor has chosen a place
 *
 * The files are committed, so building the site does not need the package. Run `npm run prayer:data` after
 * changing the list of Arabic names below or updating the package.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const source = require('city-timezones/data/cityMap.json');
const target = resolve(dirname(fileURLToPath(import.meta.url)), '../src/modules/prayer/data');

/** Cities whose country the bar does not name: the name of the city says enough, and the bar takes no side. */
const WITHOUT_COUNTRY = new Set(['Jerusalem|IL']);

/** Names browsers report for a zone that the list knows under another name. */
const ZONE_ALIASES = {
  'Asia/Kolkata': 'Asia/Calcutta',
  'Asia/Calcutta': 'Asia/Kolkata',
  'Europe/Kyiv': 'Europe/Kiev',
  'Europe/Kiev': 'Europe/Kyiv',
  'Asia/Ho_Chi_Minh': 'Asia/Saigon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Yangon': 'Asia/Rangoon',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Kathmandu': 'Asia/Katmandu',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'America/Nuuk': 'America/Godthab',
  'America/Godthab': 'America/Nuuk',
  'Africa/Asmara': 'Africa/Asmera',
  'Africa/Asmera': 'Africa/Asmara',
  'Atlantic/Faroe': 'Atlantic/Faeroe',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'Pacific/Kanton': 'Pacific/Enderbury',
  'Pacific/Enderbury': 'Pacific/Kanton',
  'America/Argentina/Buenos_Aires': 'America/Buenos_Aires',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'America/Indiana/Indianapolis': 'America/Indianapolis',
  'America/Indianapolis': 'America/Indiana/Indianapolis',
  'Asia/Thimphu': 'Asia/Thimbu',
  'Asia/Thimbu': 'Asia/Thimphu',
  'Asia/Ulaanbaatar': 'Asia/Ulan_Bator',
  'Asia/Ulan_Bator': 'Asia/Ulaanbaatar',
  'Asia/Dhaka': 'Asia/Dacca',
  'Asia/Makassar': 'Asia/Ujung_Pandang',
  'Asia/Istanbul': 'Europe/Istanbul',
};

/** The Arabic names of the cities most visitors of the platform live in, by the spelling of the list and the country. */
const ARABIC = {
  'Riyadh|SA': 'الرياض',
  'Jeddah|SA': 'جدة',
  'Ad Damman|SA': 'الدمام',
  'Makkah|SA': 'مكة المكرمة',
  'Medina|SA': 'المدينة المنورة',
  'At Taif|SA': 'الطائف',
  'Al Hufuf|SA': 'الهفوف',
  'Tabuk|SA': 'تبوك',
  'Buraydah|SA': 'بريدة',
  'Hail|SA': 'حائل',
  'Najran|SA': 'نجران',
  'Al Kharj|SA': 'الخرج',
  'Al Mubarraz|SA': 'المبرز',
  'Hafar al Batin|SA': 'حفر الباطن',
  'Al Jubayl|SA': 'الجبيل',
  'Abha|SA': 'أبها',
  'Jizan|SA': 'جازان',
  'Yanbu al Bahr|SA': 'ينبع',
  'Arar|SA': 'عرعر',
  'Sakakah|SA': 'سكاكا',
  'Cairo|EG': 'القاهرة',
  'Alexandria|EG': 'الإسكندرية',
  'El Giza|EG': 'الجيزة',
  'Bur Said|EG': 'بورسعيد',
  'Luxor|EG': 'الأقصر',
  'El Mansura|EG': 'المنصورة',
  'Suez|EG': 'السويس',
  'Ismailia|EG': 'الإسماعيلية',
  'Asyut|EG': 'أسيوط',
  'Tanta|EG': 'طنطا',
  'Sohag|EG': 'سوهاج',
  'Damanhur|EG': 'دمنهور',
  'El Minya|EG': 'المنيا',
  'Beni Suef|EG': 'بني سويف',
  'El Faiyum|EG': 'الفيوم',
  'Zagazig|EG': 'الزقازيق',
  'Aswan|EG': 'أسوان',
  'Qena|EG': 'قنا',
  'Dubai|AE': 'دبي',
  'Sharjah|AE': 'الشارقة',
  'Abu Dhabi|AE': 'أبوظبي',
  'Al Ayn|AE': 'العين',
  'Ras al Khaymah|AE': 'رأس الخيمة',
  'Al Fujayrah|AE': 'الفجيرة',
  'Umm al Qaywayn|AE': 'أم القيوين',
  'Kuwait|KW': 'مدينة الكويت',
  'Al Jahra|KW': 'الجهراء',
  'Hawalli|KW': 'حولي',
  'Al Ahmadi|KW': 'الأحمدي',
  'Doha|QA': 'الدوحة',
  'Manama|BH': 'المنامة',
  'Muscat|OM': 'مسقط',
  'Salalah|OM': 'صلالة',
  'Suhar|OM': 'صحار',
  'Nizwa|OM': 'نزوى',
  'Sur|OM': 'صور',
  'Sanaa|YE': 'صنعاء',
  'Aden|YE': 'عدن',
  'Taizz|YE': 'تعز',
  'Al Hudaydah|YE': 'الحديدة',
  'Ibb|YE': 'إب',
  'Al Mukalla|YE': 'المكلا',
  'Baghdad|IQ': 'بغداد',
  'Mosul|IQ': 'الموصل',
  'Basra|IQ': 'البصرة',
  'Irbil|IQ': 'أربيل',
  'As Sulaymaniyah|IQ': 'السليمانية',
  'Dahuk|IQ': 'دهوك',
  'An Najaf|IQ': 'النجف',
  'Kirkuk|IQ': 'كركوك',
  'Karbala|IQ': 'كربلاء',
  'An Nasiriyah|IQ': 'الناصرية',
  'Ar Ramadi|IQ': 'الرمادي',
  'Damascus|SY': 'دمشق',
  'Aleppo|SY': 'حلب',
  'Hims|SY': 'حمص',
  'Hamah|SY': 'حماة',
  'Al Ladhiqiyah|SY': 'اللاذقية',
  'Dayr az Zawr|SY': 'دير الزور',
  'Ar Raqqah|SY': 'الرقة',
  'Tartus|SY': 'طرطوس',
  "Dar'a|SY": 'درعا',
  'Idlib|SY': 'إدلب',
  'Beirut|LB': 'بيروت',
  'Trablous|LB': 'طرابلس',
  'Saida|LB': 'صيدا',
  'Zahle|LB': 'زحلة',
  'Amman|JO': 'عمّان',
  'Az Zarqa|JO': 'الزرقاء',
  'Irbid|JO': 'إربد',
  'As Salt|JO': 'السلط',
  'Al Aqabah|JO': 'العقبة',
  'Al Karak|JO': 'الكرك',
  "Ma'an|JO": 'معان',
  'Jerusalem|IL': 'القدس',
  'Gaza|PS': 'غزة',
  'Al Khalil|PS': 'الخليل',
  'Nablus|PS': 'نابلس',
  'Ramallah|PS': 'رام الله',
  'Khartoum|SD': 'الخرطوم',
  'Omdurman|SD': 'أم درمان',
  'Port Sudan|SD': 'بورتسودان',
  'Niyala|SD': 'نيالا',
  'Kassala|SD': 'كسلا',
  'El Obeid|SD': 'الأبيض',
  'Medani|SD': 'ود مدني',
  'El Fasher|SD': 'الفاشر',
  'Tripoli|LY': 'طرابلس',
  'Banghazi|LY': 'بنغازي',
  'Misratah|LY': 'مصراتة',
  'Az Zawiyah|LY': 'الزاوية',
  'Tubruq|LY': 'طبرق',
  'Sabha|LY': 'سبها',
  'Surt|LY': 'سرت',
  'Tunis|TN': 'تونس',
  'Sfax|TN': 'صفاقس',
  'Sousse|TN': 'سوسة',
  'Gabes|TN': 'قابس',
  'Qairouan|TN': 'القيروان',
  'Bizerte|TN': 'بنزرت',
  'Algiers|DZ': 'الجزائر',
  'Oran|DZ': 'وهران',
  'Constantine|DZ': 'قسنطينة',
  'Annaba|DZ': 'عنابة',
  'Blida|DZ': 'البليدة',
  'Setif|DZ': 'سطيف',
  'Batna|DZ': 'باتنة',
  'Bejaia|DZ': 'بجاية',
  'Biskra|DZ': 'بسكرة',
  'Tlimcen|DZ': 'تلمسان',
  'Casablanca|MA': 'الدار البيضاء',
  'Rabat|MA': 'الرباط',
  'Fez|MA': 'فاس',
  'Marrakesh|MA': 'مراكش',
  'Agadir|MA': 'أكادير',
  'Tangier|MA': 'طنجة',
  'Meknes|MA': 'مكناس',
  'Kenitra|MA': 'القنيطرة',
  'Oujda|MA': 'وجدة',
  'Nouakchott|MR': 'نواكشوط',
  'Nouadhibou|MR': 'نواذيبو',
  'Mogadishu|SO': 'مقديشو',
  'Djibouti|DJ': 'جيبوتي',
  'Moroni|KM': 'موروني',
  'Istanbul|TR': 'إسطنبول',
  'Ankara|TR': 'أنقرة',
  'Izmir|TR': 'إزمير',
  'Bursa|TR': 'بورصة',
  'Konya|TR': 'قونية',
  'Tehran|IR': 'طهران',
  'Mashhad|IR': 'مشهد',
  'Isfahan|IR': 'أصفهان',
  'Shiraz|IR': 'شيراز',
  'Tabriz|IR': 'تبريز',
  'Kabul|AF': 'كابل',
  'Karachi|PK': 'كراتشي',
  'Lahore|PK': 'لاهور',
  'Islamabad|PK': 'إسلام آباد',
  'Faisalabad|PK': 'فيصل آباد',
  'Rawalpindi|PK': 'راولبندي',
  'Peshawar|PK': 'بيشاور',
  'Delhi|IN': 'دلهي',
  'New Delhi|IN': 'نيودلهي',
  'Mumbai|IN': 'مومباي',
  'Hyderabad|IN': 'حيدر آباد',
  'Kolkata|IN': 'كولكاتا',
  'Bengaluru|IN': 'بنغالور',
  'Chennai|IN': 'تشيناي',
  'Dhaka|BD': 'دكا',
  'Chittagong|BD': 'شيتاغونغ',
  'Jakarta|ID': 'جاكرتا',
  'Surabaya|ID': 'سورابايا',
  'Bandung|ID': 'باندونغ',
  'Medan|ID': 'ميدان',
  'Kuala Lumpur|MY': 'كوالالمبور',
  'Singapore|SG': 'سنغافورة',
  'Bandar Seri Begawan|BN': 'بندر سري بكاوان',
  'Tashkent|UZ': 'طشقند',
  'Samarqand|UZ': 'سمرقند',
  'Bukhara|UZ': 'بخارى',
  'Almaty|KZ': 'ألماتي',
  'Astana|KZ': 'أستانا',
  'Baku|AZ': 'باكو',
  'Sarajevo|BA': 'سراييفو',
  'Tirana|AL': 'تيرانا',
  'Moscow|RU': 'موسكو',
  'Kazan|RU': 'قازان',
  'London|GB': 'لندن',
  'Birmingham|GB': 'برمنغهام',
  'Manchester|GB': 'مانشستر',
  'Paris|FR': 'باريس',
  'Marseille|FR': 'مرسيليا',
  'Lyon|FR': 'ليون',
  'Berlin|DE': 'برلين',
  'Hamburg|DE': 'هامبورغ',
  'Munich|DE': 'ميونخ',
  'Frankfurt|DE': 'فرانكفورت',
  'Cologne|DE': 'كولونيا',
  'Amsterdam|NL': 'أمستردام',
  'Rotterdam|NL': 'روتردام',
  'Brussels|BE': 'بروكسل',
  'Madrid|ES': 'مدريد',
  'Barcelona|ES': 'برشلونة',
  'Rome|IT': 'روما',
  'Milan|IT': 'ميلانو',
  'Vienna|AT': 'فيينا',
  'Stockholm|SE': 'ستوكهولم',
  'Oslo|NO': 'أوسلو',
  'Copenhagen|DK': 'كوبنهاغن',
  'Geneva|CH': 'جنيف',
  'Zurich|CH': 'زيورخ',
  'New York|US': 'نيويورك',
  'Los Angeles|US': 'لوس أنجلوس',
  'Chicago|US': 'شيكاغو',
  'Houston|US': 'هيوستن',
  'Washington, D.C.|US': 'واشنطن',
  'Detroit|US': 'ديترويت',
  'Toronto|CA': 'تورنتو',
  'Montréal|CA': 'مونتريال',
  'Ottawa|CA': 'أوتاوا',
  'Sydney|AU': 'سيدني',
  'Melbourne|AU': 'ملبورن',
  'Lagos|NG': 'لاغوس',
  'Kano|NG': 'كانو',
  'Abuja|NG': 'أبوجا',
  'Dakar|SN': 'داكار',
  'Bamako|ML': 'باماكو',
  'Niamey|NE': 'نيامي',
  'Ndjamena|TD': 'انجمينا',
  'Addis Ababa|ET': 'أديس أبابا',
  'Nairobi|KE': 'نيروبي',
  'Mombasa|KE': 'مومباسا',
  'Dar es Salaam|TZ': 'دار السلام',
  'Zanzibar|TZ': 'زنجبار',
  'Kampala|UG': 'كمبالا',
  'Johannesburg|ZA': 'جوهانسبرغ',
  'Cape Town|ZA': 'كيب تاون',
  'Beijing|CN': 'بكين',
  'Shanghai|CN': 'شنغهاي',
  'Urumqi|CN': 'أورومتشي',
  'Tokyo|JP': 'طوكيو',
  'Seoul|KR': 'سول',
  'Bangkok|TH': 'بانكوك',
  'Manila|PH': 'مانيلا',
  'Male|MV': 'ماليه',
  'Colombo|LK': 'كولومبو',
  'Sao Paulo|BR': 'ساو باولو',
  'Buenos Aires|AR': 'بوينس آيرس',
  'Mexico City|MX': 'مكسيكو سيتي',
};

function validZone(zone) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });

    return true;
  } catch {
    return false;
  }
}

const best = new Map();

for (const city of source) {
  if (!city.timezone || !validZone(city.timezone) || !Number.isFinite(city.lat) || !Number.isFinite(city.lng)) {
    continue;
  }

  const name = String(city.city_ascii || city.city).trim();
  const key = `${name}|${city.iso2}`;
  const known = best.get(key);

  if (!known || (city.pop || 0) > (known.pop || 0)) {
    // The list marks a city whose country it does not know with a number in place of the code.
    const iso2 = typeof city.iso2 === 'string' && /^[A-Z]{2}$/.test(city.iso2) && !WITHOUT_COUNTRY.has(key) ? city.iso2 : '';

    best.set(key, { key, name, iso2, lat: city.lat, lng: city.lng, pop: city.pop || 0, zone: city.timezone });
  }
}

const cities = [...best.values()].sort((first, second) => second.pop - first.pop || first.name.localeCompare(second.name, 'en'));
const zones = [...new Set(cities.map((city) => city.zone))].sort();
const zoneIndex = new Map(zones.map((zone, index) => [zone, index]));
const round = (value) => Math.round(value * 100) / 100;

const missing = Object.keys(ARABIC).filter((key) => !best.has(key));

if (missing.length > 0) {
  console.error(`Arabic names without a city in the list: ${missing.join('; ')}`);
  process.exit(1);
}

const cityRows = cities.map((city) => {
  const row = [city.name, city.iso2, round(city.lat), round(city.lng), zoneIndex.get(city.zone)];

  if (ARABIC[city.key]) {
    row.push(ARABIC[city.key]);
  }

  return row;
});

const largest = {};
const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/gi, '').toLowerCase();

// The first guess for a zone is the city the zone is named after, when the list has it; otherwise its largest city.
for (const pass of ['named', 'largest']) {
  for (const city of cities) {
    if (city.zone in largest) {
      continue;
    }

    if (pass === 'largest' || plain(city.name) === plain(city.zone.split('/').at(-1))) {
      largest[city.zone] = [city.name, city.iso2, round(city.lat), round(city.lng), ...(ARABIC[city.key] ? [ARABIC[city.key]] : [])];
    }
  }
}

for (const [alias, zone] of Object.entries(ZONE_ALIASES)) {
  if (!(alias in largest) && zone in largest) {
    largest[alias] = [...largest[zone], ...(largest[zone].length === 4 ? [''] : []), zone];
  }
}

mkdirSync(target, { recursive: true });
writeFileSync(resolve(target, 'cities.json'), `${JSON.stringify({ zones, cities: cityRows })}\n`);
writeFileSync(resolve(target, 'zones.json'), `${JSON.stringify(largest)}\n`);

console.log(`${cityRows.length} cities in ${zones.length} time zones; ${Object.keys(ARABIC).length} with an Arabic name; ${Object.keys(largest).length} zone defaults.`);
