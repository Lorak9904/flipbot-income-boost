import { useLocation } from 'react-router-dom';
import { getPathLanguage } from '@/lib/localized-routes';

// The router supplies the same localized path in the browser and at build time.
export function usePageLanguage() {
  return getPathLanguage(useLocation().pathname) ?? 'en';
}
