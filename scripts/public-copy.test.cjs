const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const root = join(__dirname, '..');
const read = (relativePath) => readFileSync(join(root, relativePath), 'utf8');

const ownedPublicCopyFiles = [
  'src/lib/seo-page-metadata.json',
  'src/pages/faq-content.ts',
  'src/pages/getstarted-translations.ts',
  'src/pages/guide-translations.ts',
  'src/pages/howitworks-translations.ts',
  'src/pages/HomePage.jsx',
  'src/pages/homepage-translations.ts',
  'src/pages/successstories-translations.ts',
  'src/components/footer-translations.ts',
  'src/pages/articles/translations/articles-index.translations.ts',
  'src/pages/articles/translations/cross-list-vinted-to-facebook-marketplace.translations.ts',
  'src/pages/articles/translations/etsy-listing-tool.translations.ts',
  'src/pages/articles/translations/olx-country-accounts.translations.ts',
  'src/pages/articles/translations/product-relister-for-vinted.translations.ts',
  'src/pages/articles/translations/sell-on-allegro.translations.ts',
  'src/pages/articles/translations/vinted-relisting-tool.translations.ts',
  'src/pages/articles/content/customer-problem-articles.content.json',
];

const combinedCopy = ownedPublicCopyFiles.map(read).join('\n');

test('owned public copy does not contain known inflated claims', () => {
  const forbiddenClaims = [
    /double your reach/i,
    /podw[oó]j zasi[eę]g/i,
    /billions? of active users/i,
    /miliard(?:y|ów) aktywnych użytkowników/i,
    /one-click publishing/i,
    /publikacja jednym klikiem/i,
    /leaving money on the table/i,
    /tracisz pieni[aą]dze/i,
    /save you hours every week/i,
    /oszcz[eę]dzaj[aą].*godzin.*tygodniowo/i,
    /maximize your profits/i,
    /maksymalizuj.*zysk/i,
    /items often sell faster/i,
    /produkty cz[eę]sto sprzedaj[aą] si[eę] szybciej/i,
    /get their evenings back/i,
    /odzyskuj[aą] swoje wieczory/i,
    /millions? of (?:customers|users)/i,
    /milion(?:y|ów) (?:klientów|użytkowników)/i,
    /rated\s+[45](?:\.\d)?/i,
    /10-100 items per month/i,
    /10-100 ofert miesięcznie/i,
    /crosslist faster/i,
    /wystawiaj szybciej/i,
    /relist faster/i,
    /odświeżać szybciej/i,
    /prepare the draft faster/i,
    /szybciej przygotować szkic/i,
    /start fast, scale safely/i,
    /szybki start, bez chaosu/i,
  ];

  for (const pattern of forbiddenClaims) {
    assert.doesNotMatch(combinedCopy, pattern, `Forbidden public claim matched ${pattern}`);
  }
});

test('pricing and billing copy avoids unverified Stripe and marketplace claims', () => {
  const pricing = read('src/pages/pricing-translations.ts');
  const credits = read('src/components/credits/credits-translations.ts');
  const checkoutDisclosure = read('src/components/billing/CheckoutDisclosure.tsx');
  const billingCopy = [pricing, credits, checkoutDisclosure].join('\n');
  const forbiddenClaims = [
    /save 20%|oszcz[eę]dź 20%/i,
    /most popular|najpopularniejsz/i,
    /Visa|Mastercard|American Express|Discover|Google Pay|Apple Pay/i,
    /prorat|proporcjonaln/i,
    /cancel(?:led|lation)?[^.]*period end|end of (?:your )?(?:current )?billing period|końcem?[^.]*okresu rozliczeniowego/i,
    /annual[^.]*invoice|faktur[^.]*początku każdego roku/i,
    /never store[^.]*payment information|does not store[^.]*card details|nigdy nie przechow[^.]*danych płatniczych|nie przechowuje[^.]*danych[^.]*karty/i,
    /all supported marketplaces|wszystkie obsługiwane platformy/i,
    /multi-marketplace publishing|publikacja na wielu marketplace/i,
  ];

  for (const pattern of forbiddenClaims) {
    assert.doesNotMatch(billingCopy, pattern, `Unverified billing or marketplace claim matched ${pattern}`);
  }

  assert.match(pricing, /annualSavings: "Save \{amount\} per year"/);
  assert.match(pricing, /annualSavings: "Oszczędzasz \{amount\} rocznie"/);
  assert.match(pricing, /proBadge: "30 LISTINGS \/ MONTH"/);
  assert.match(pricing, /proBadge: "30 OGŁOSZEŃ \/ MIESIĄC"/);
  assert.match(pricing, /Marketplace actions where available/);
  assert.match(pricing, /Działania na platformach, gdy są dostępne/);
  assert.match(billingCopy, /Card details are entered in Stripe Checkout/);
  assert.match(billingCopy, /Dane karty wprowadzasz w Stripe Checkout/);
  assert.match(checkoutDisclosure, /Plan management and cancellation options are available through Stripe Billing Portal/);
  assert.match(checkoutDisclosure, /Opcje zarządzania planem i anulowania są dostępne w Stripe Billing Portal/);
});

test('account deletion copy does not promise total erasure or Stripe cancellation', () => {
  const settings = read('src/pages/settings-translations.ts');

  assert.doesNotMatch(settings, /all associated data|all your data from our servers/i);
  assert.doesNotMatch(settings, /wszystkie ogłoszenia i powiązane dane|wszystkich danych z naszych serwerów/i);
  assert.doesNotMatch(settings, /permanently deleted|trwale usunięte/i);
  assert.match(settings, /does not cancel an active paid plan[\s\S]*Stripe Billing Portal[\s\S]*contact support/i);
  assert.match(settings, /nie powoduje ono anulowania aktywnego płatnego planu[\s\S]*Stripe Billing Portal[\s\S]*skontaktuj się ze wsparciem/i);
  assert.match(settings, /database records removed[\s\S]*current relationships/);
  assert.match(settings, /rekordy bazy danych usuwane[\s\S]*obecne relacje/);
  assert.match(settings, /FlipIt item and draft records/);
  assert.match(settings, /FlipIt marketplace tokens and connection records/);
});

test('EN and PL public copy state the marketplace capability boundaries', () => {
  const faq = read('src/pages/faq-content.ts');
  const crosslist = read('src/pages/articles/translations/cross-list-vinted-to-facebook-marketplace.translations.ts');
  const articleIndex = read('src/pages/articles/translations/articles-index.translations.ts');
  const etsy = read('src/pages/articles/translations/etsy-listing-tool.translations.ts');
  const productRelister = read('src/pages/articles/translations/product-relister-for-vinted.translations.ts');
  const allegro = read('src/pages/articles/translations/sell-on-allegro.translations.ts');
  const vinted = read('src/pages/articles/translations/vinted-relisting-tool.translations.ts');

  const olx = read('src/pages/articles/translations/olx-country-accounts.translations.ts');
  const guides = read('src/pages/articles/content/customer-problem-articles.content.json');
  assert.match(faq, /Connect your OLX account to import your adverts/);
  assert.match(faq, /Połącz konto OLX, żeby importować swoje ogłoszenia/);
  assert.doesNotMatch(olx, /experimental|eksperymental|\bbeta\b|certif|certyfik/i);
  assert.doesNotMatch(faq + guides, /OLX (?:is|działa|jest) (?:experimental|eksperymental|beta)/i);
  assert.match(faq, /official APIs?[\s\S]*session-based/i);
  assert.match(faq, /oficjalne API[\s\S]*przez sesję/i);

  assert.match(crosslist, /Facebook session connection is experimental, but its publishing capability is unavailable\./);
  assert.match(crosslist, /Połączenie sesyjne z Facebookiem ma status eksperymentalny, ale sama publikacja jest niedostępna\./);
  assert.doesNotMatch(crosslist, /Facebook publishing is experimental/i);
  assert.doesNotMatch(crosslist, /Publikacja na Facebooku ma status eksperymentalny/i);

  assert.match(vinted, /Vinted connection is session-based, not an official API, and is not production-equivalent\./);
  assert.match(vinted, /Połączenie z Vinted jest oparte na sesji, a nie na oficjalnym API, i nie jest odpowiednikiem integracji produkcyjnej\./);

  assert.match(etsy, /official API and is currently a beta workflow[\s\S]*OAuth app is not configured/i);
  assert.match(etsy, /oficjalnego API i ma obecnie status beta[\s\S]*Bez konfiguracji aplikacji OAuth Etsy/i);

  assert.match(articleIndex, /Etsy draft creation is a beta FlipIt operation and does not require a shop connection\./);
  assert.match(articleIndex, /Connected provider actions use Etsy’s official API and require configured FlipIt OAuth\./);
  assert.match(articleIndex, /Tworzenie szkicu Etsy to funkcja FlipIt w wersji beta, która nie wymaga połączenia sklepu\./);
  assert.match(articleIndex, /Operacje na połączonym koncie używają oficjalnego API Etsy i wymagają konfiguracji OAuth FlipIt\./);

  assert.match(productRelister, /Vinted draft from your own photos or product details you enter manually\./);
  assert.match(productRelister, /szkic Vinted z własnych zdjęć lub ręcznie podanych danych produktu\./);
  assert.doesNotMatch(productRelister, /Vinted draft from[^.]*Facebook Marketplace/i);
  assert.doesNotMatch(productRelister, /szkic Vinted na podstawie[^.]*Facebook Marketplace/i);

  assert.match(allegro, /These are FlipIt draft operations, not operations performed by the Allegro API\./);
  assert.match(allegro, /connected Allegro actions use the official API beta workflow/i);
  assert.match(allegro, /Są to operacje FlipIt na szkicu, a nie operacje wykonywane przez API Allegro\./);
  assert.match(allegro, /operacje na połączonym koncie Allegro korzystają z oficjalnego API w wersji beta/i);
});

test('homepage keeps marketplace logos without exposing internal maturity labels', () => {
  const homepage = read('src/pages/HomePage.jsx');
  const translations = read('src/pages/homepage-translations.ts');
  const navbar = read('src/components/navbar-translations.ts');

  assert.doesNotMatch(translations, /ready for every marketplace/i);
  assert.doesNotMatch(translations, /gotowe na każdą platformę/i);
  assert.doesNotMatch(translations, /workspace:[\s\S]*\bready:\s*['"]Ready['"]/i);
  assert.match(translations, /selectedCount: '\{count\} selected for this listing'/);
  assert.match(translations, /selectedCount: 'Wybrano \{count\} platformy dla tego ogłoszenia'/);
  assert.doesNotMatch(homepage, /capabilityStatusLabel|getMarketplaceCapability/);
  assert.doesNotMatch(translations, /checkingAvailability|availabilityUnknown/);
  assert.match(homepage, /READINESS_LOGOS/);
  assert.match(homepage, /Marketplace-specific listing drafts with manual approval/);
  assert.doesNotMatch(homepage, /Multi-marketplace publishing with manual approval/);
  assert.match(navbar, /successStories: 'Seller Workflows'/);
  assert.match(navbar, /successStories: 'Procesy sprzedawcy'/);
  assert.doesNotMatch(navbar, /successStories: '(?:Success Stories|Historie sukcesu)'/);
});

test('seller workflows remain illustrative without an awkward testimonial disclaimer', () => {
  const examples = read('src/pages/successstories-translations.ts');
  const metadata = JSON.parse(read('src/lib/seo-page-metadata.json'));

  assert.match(examples, /Explore illustrative ways/);
  assert.match(examples, /Zobacz przykładowe sposoby/);
  assert.doesNotMatch(examples, /testimonial|opinie klientów/i);
  assert.equal(metadata.successStories.en.title, 'Seller Workflows | FlipIt');
  assert.equal(metadata.successStories.pl.title, 'Procesy sprzedawcy | FlipIt');
});

test('truthful copy is attached to the intended localized public routes', () => {
  const routeConfig = JSON.parse(read('src/lib/localized-routes.json'));
  const metadata = JSON.parse(read('src/lib/seo-page-metadata.json'));

  assert.deepEqual(routeConfig.routes.howItWorks, {
    en: '/how-it-works',
    pl: '/pl/jak-to-dziala',
    indexable: true,
  });
  assert.deepEqual(routeConfig.routes.successStories, {
    en: '/success-stories',
    pl: '/pl/historie-sukcesu',
    indexable: true,
  });
  assert.deepEqual(routeConfig.routes.crosslistVintedFacebook, {
    en: '/articles/cross-list-vinted-to-facebook-marketplace',
    pl: '/pl/poradniki/crosslisting-z-vinted-na-facebook-marketplace',
    indexable: true,
  });
  assert.equal(
    metadata.crosslistVintedFacebook.en.title,
    'How to Cross-list Vinted to Facebook Marketplace Manually | FlipIt',
  );
  assert.equal(
    metadata.crosslistVintedFacebook.pl.title,
    'Jak ręcznie zrobić crosslisting z Vinted na Facebook Marketplace | FlipIt',
  );
});

test('customer-problem articles have bilingual routes, metadata, and current product boundaries', () => {
  const routeConfig = JSON.parse(read('src/lib/localized-routes.json'));
  const metadata = JSON.parse(read('src/lib/seo-page-metadata.json'));
  const content = JSON.parse(read('src/pages/articles/content/customer-problem-articles.content.json'));
  const expectedRoutes = {
    shopifyToAllegro: {
      en: '/articles/shopify-to-allegro',
      pl: '/pl/poradniki/shopify-na-allegro',
      indexable: true,
    },
    bulkMarketplaceListings: {
      en: '/articles/bulk-marketplace-listings',
      pl: '/pl/poradniki/masowe-wystawianie-ofert-marketplace',
      indexable: true,
    },
    reuseProductCatalogue: {
      en: '/articles/reuse-product-catalogue-across-marketplaces',
      pl: '/pl/poradniki/jeden-katalog-na-wielu-marketplace',
      indexable: true,
    },
    stockSyncAcrossChannels: {
      en: '/articles/stock-sync-across-marketplaces',
      pl: '/pl/poradniki/synchronizacja-stanow-magazynowych-marketplace',
      indexable: true,
    },
  };

  for (const [routeKey, route] of Object.entries(expectedRoutes)) {
    assert.deepEqual(routeConfig.routes[routeKey], route);
    assert.equal(metadata[routeKey].type, 'article');
    assert.equal(metadata[routeKey].lastModified, '2026-08-20');
    assert.ok(content[routeKey].en.sections.length >= 5);
    assert.ok(content[routeKey].pl.sections.length >= 5);
    assert.ok(content[routeKey].en.faq.length >= 3);
    assert.ok(content[routeKey].pl.faq.length >= 3);
  }

  const combined = JSON.stringify(content);
  assert.match(combined, /does not currently provide a Shopify catalogue connector/i);
  assert.match(combined, /nie ma obecnie konektora katalogu Shopify/i);
  assert.match(combined, /does not yet provide a general CSV, spreadsheet or catalogue batch importer/i);
  assert.match(combined, /nie ma jeszcze ogólnego importu partii z CSV, arkusza lub katalogu sklepu/i);
  assert.match(combined, /does not currently provide live inventory and order synchronization/i);
  assert.match(combined, /nie zapewnia obecnie bieżącej synchronizacji magazynu i zamówień/i);
  assert.match(combined, /no FlipIt marketplace workflow is production-certified/i);
  assert.match(combined, /żaden proces marketplace w FlipIt nie ma certyfikacji produkcyjnej/i);
});

test('the focused public-copy check is available as an npm script', () => {
  const packageJson = JSON.parse(read('package.json'));

  assert.equal(packageJson.scripts['test:public-copy'], 'node --test scripts/public-copy.test.cjs');
});
