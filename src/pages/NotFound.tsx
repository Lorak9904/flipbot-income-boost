import { useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { getCurrentLanguage, getLocalizedPathForLanguage } from '@/components/language-utils';
import { SEOHead } from '@/components/SEOHead';

const NotFound = () => {
  const location = useLocation();
  const language = getCurrentLanguage();
  const copy = language === 'pl'
    ? { title: 'Nie znaleziono strony', description: 'Adres mógł się zmienić.', home: 'Przejdź na stronę główną', listings: 'Moje ogłoszenia' }
    : { title: 'Page not found', description: 'The address may have changed.', home: 'Go to homepage', listings: 'My listings' };

  useEffect(() => {
    console.error('404 Error: attempted route →', location.pathname);
  }, [location.pathname]);

  return (
    <div className="container max-sm:px-[18px] min-h-[50vh] py-12 sm:py-16">
      <SEOHead title={`${copy.title} | FlipIt`} description={copy.description} language={language} robots="noindex, follow" />
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <p className="mt-2 text-muted-foreground">{copy.description}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild className="min-h-11">
          <Link to={getLocalizedPathForLanguage('/', language)}>{copy.home}</Link>
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <Link to={getLocalizedPathForLanguage('/user/items', language)}>{copy.listings}</Link>
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
