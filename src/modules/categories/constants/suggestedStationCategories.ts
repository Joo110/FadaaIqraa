import type { SuggestedStationCategory } from '../types/category.types';

export const SUGGESTED_STATION_CATEGORIES: readonly SuggestedStationCategory[] = [
  { slug: 'quran-and-its-sciences', nameAr: 'القرآن الكريم وعلومه', nameEn: 'The Quran and Its Sciences', stationNumbers: [2, 3, 4] },
  { slug: 'sunnah-and-seerah', nameAr: 'السنة والسيرة النبوية', nameEn: 'Sunnah and Prophetic Biography', stationNumbers: [5, 6, 7, 21] },
  { slug: 'islamic-sciences', nameAr: 'العلوم الشرعية', nameEn: 'Islamic Sciences', stationNumbers: [8, 9, 12, 22, 24, 25] },
  { slug: 'hajj-and-umrah', nameAr: 'الحج والعمرة', nameEn: 'Hajj and Umrah', stationNumbers: [10, 11, 23] },
  { slug: 'family-and-society', nameAr: 'الأسرة والمجتمع', nameEn: 'Family and Society', stationNumbers: [15, 17, 28, 29] },
  { slug: 'children-and-youth', nameAr: 'الأطفال والشباب', nameEn: 'Children and Youth', stationNumbers: [14, 16] },
  { slug: 'history-and-civilization', nameAr: 'التاريخ والحضارة', nameEn: 'History and Civilization', stationNumbers: [19, 30, 31] },
  { slug: 'science-and-knowledge', nameAr: 'العلوم والمعرفة', nameEn: 'Science and Knowledge', stationNumbers: [20, 27, 32, 33, 34] },
  { slug: 'media-and-culture', nameAr: 'الإعلام والثقافة', nameEn: 'Media and Culture', stationNumbers: [1, 18, 36, 39] },
  { slug: 'sports-and-events', nameAr: 'الرياضة والفعاليات', nameEn: 'Sports and Events', stationNumbers: [35, 37, 38] },
  { slug: 'humanity-and-dialogue', nameAr: 'الإنسانية والحوار', nameEn: 'Humanity and Dialogue', stationNumbers: [13, 26, 40] },
];
