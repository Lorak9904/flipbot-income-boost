import { Link } from 'react-router-dom';
import { getTranslations, getCurrentLanguage, getLocalizedPathForLanguage } from './language-utils';
import { footerTranslations } from './footer-translations';

const Footer = () => {
  const t = getTranslations(footerTranslations);
  const language = getCurrentLanguage();
  const getLocalized = (path: string) => getLocalizedPathForLanguage(path, language);
  return (
    <footer className="border-t border-border bg-card text-foreground">
      <div className="container mx-auto px-4 py-16">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          {/* Logo & tagline */}
          <div>
            <Link to={getLocalized('/')} className="mb-4 flex items-center gap-2" aria-label="FlipIt">
              <img src="/brand/folded-palm-ink.svg" width="32" height="28" alt="" />
              <span className="font-heading text-xl font-semibold">FlipIt</span>
            </Link>
            <p className="max-w-xs text-sm text-muted-foreground">
              {t.tagline}
            </p>
          </div>

          {/* Product links */}
          <nav aria-label={t.productTitle}>
            <h4 className="mb-4 text-sm font-semibold text-foreground">{t.productTitle}</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to={getLocalized('/automated-reselling-platform-guide')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.automatedResellingGuide}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/price-checker')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.priceChecker}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/how-it-works')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.howItWorks}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/success-stories')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.successStories}
                </Link>
              </li>
            </ul>
          </nav>

          {/* Tutorials links */}
          <nav aria-label={t.tutorialsTitle}>
            <h4 className="mb-4 text-sm font-semibold text-foreground">{t.tutorialsTitle}</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to={getLocalized('/articles')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.tutorials}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/articles/vinted-relisting-tool')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.vintedRelistingTool}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/articles/cross-list-vinted-to-facebook-marketplace')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.crosslistVintedFb}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/articles/product-relister-for-vinted')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.productRelister}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/articles/olx-listing-automation-by-country')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.olxAutomation}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/articles/etsy-listing-tool')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.etsyListingTool}
                </Link>
              </li>
            </ul>
          </nav>

          {/* Support links */}
          <nav aria-label={t.supportTitle}>
            <h4 className="mb-4 text-sm font-semibold text-foreground">{t.supportTitle}</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to={getLocalized('/faq')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.faq}
                </Link>
              </li>
              <li>
                <a href="mailto:myflipit@arrpo.com" className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.contactUs}
                </a>
              </li>
              <li>
                <Link to={getLocalized('/privacy')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.privacyPolicy}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/terms')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.terms}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/cookies')} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {t.cookiesPolicy}
                </Link>
              </li>
              <li>
                <Link to={`${getLocalized('/cookies')}#cookie-preferences`} className="text-muted-foreground transition-colors hover:text-clay hover:underline">
                  {language === 'pl' ? 'Ustawienia cookies' : 'Cookie preferences'}
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-16 border-t border-border pt-8 text-center text-xs text-muted-foreground">
          <p>&copy; <span suppressHydrationWarning>{new Date().getFullYear()}</span> {t.copyright}</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
