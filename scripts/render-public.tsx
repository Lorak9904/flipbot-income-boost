import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { readingPages } from '../src/reading-pages';
import { getRoutePath, type LocalizedRouteKey, type AppLanguage } from '../src/lib/localized-routes';
import { commercialContent } from './commercial-content';

export function renderPublic(routeKey: LocalizedRouteKey, language: AppLanguage, summary: string) {
  if (Object.hasOwn(readingPages, routeKey)) {
    const page = readingPages[routeKey as keyof typeof readingPages];
    return renderToStaticMarkup(
      <StaticRouter location={getRoutePath(routeKey, language)}>{page}</StaticRouter>,
    );
  }

  const content = commercialContent(routeKey, language);
  if (!content) throw new Error(`Missing public content for ${routeKey}.${language}`);
  return summary + renderToStaticMarkup(content);
}
