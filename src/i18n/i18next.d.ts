import 'i18next';

import type { arabicResources } from './config';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: typeof arabicResources;
  }
}
