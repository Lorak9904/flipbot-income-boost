import metadata from './seo-page-metadata.json';

import type { AppLanguage, LocalizedRouteKey } from './localized-routes';

type SeoMetadata = { title: string; description: string; lastModified?: string; datePublished?: string };
type SeoMetadataRouteKey = keyof typeof metadata;

export function getSeoMetadata(
  routeKey: LocalizedRouteKey,
  language: AppLanguage,
): SeoMetadata | null {
  const routeMetadata = metadata[routeKey as SeoMetadataRouteKey];
  if (!routeMetadata) return null;
  return {
    ...routeMetadata[language],
    lastModified: 'lastModified' in routeMetadata ? routeMetadata.lastModified : undefined,
    datePublished: 'datePublished' in routeMetadata ? routeMetadata.datePublished : undefined,
  };
}
