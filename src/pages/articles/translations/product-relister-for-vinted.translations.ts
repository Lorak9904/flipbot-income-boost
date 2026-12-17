import type { Translations } from '@/components/language-utils';
import metadata from '../../../lib/seo-page-metadata.json';

export const productRelisterTranslations: Translations = {
  en: {
    // SEO
    pageTitle: metadata.productRelisterVinted.en.title,
    pageDescription: metadata.productRelisterVinted.en.description,
    
    // Hero
    heroLabel: 'Listing preparation',
    heroTitle: 'Product Relister for Vinted',
    heroTitleHighlight: '– From Photos to Draft',
    heroSubtitle: 'Prepare a Vinted draft from your own photos or product details you enter manually. FlipIt suggests a title and description. You check the details and publish in Vinted.',
    heroBadge1: 'Your own photos',
    heroBadge2: 'Draft in FlipIt',
    heroBadge3: 'Publish in Vinted',
    
    // Highlights
    highlightsTitle: 'What to gather before you start',
    highlight1: 'A clear photo of the whole item, a label photo and close-ups of any damage.',
    highlight2: 'The exact size, measurements and condition, checked against the item.',
    highlight3: 'Your asking price and the size of the packed parcel.',
    
    // Related
    relatedLinksTitle: 'Related Tutorials',
    relatedLink1: 'Already listed on Vinted? Decide whether to edit or relist',
    relatedLink2: 'Cross List Vinted to Facebook Marketplace',
    relatedLink3: 'Automated Reselling Platform Guide',
    
    // FAQ
    faq1Question: 'What\'s the difference between relisting and refreshing?',
    faq1Answer: 'Refreshing usually means updating an existing listing. Relisting often means preparing a new version of the listing. FlipIt helps with the draft work, but you still review before publishing.',
    faq3Question: 'Does FlipIt automatically relist my items?',
    faq3Answer: 'No. Vinted uses an experimental session-based connection rather than an official API. Publishing, updating, and deleting Vinted listings are currently unavailable in FlipIt.',
    
    // CTA
    ctaTitle: 'Prepare a Vinted draft',
    ctaDescription: 'Pick one item, add its photos and check the suggested title and description against the item before you publish on Vinted.',
    ctaButtonText: 'Start with FlipIt',
    ctaFooterText: 'Already using FlipIt?',
    ctaFooterLinkText: 'Go to dashboard',
  },
  pl: {
    // SEO
    pageTitle: metadata.productRelisterVinted.pl.title,
    pageDescription: metadata.productRelisterVinted.pl.description,
    
    // Hero
    heroLabel: 'Przygotowanie ogłoszenia',
    heroTitle: 'Jak przygotować szkic ogłoszenia',
    heroTitleHighlight: 'na Vinted ze zdjęć',
    heroSubtitle: 'Przygotuj szkic Vinted z własnych zdjęć lub ręcznie podanych danych produktu. FlipIt podpowie tytuł i opis. Ty sprawdzasz szczegóły i wystawiasz przedmiot na Vinted.',
    heroBadge1: 'Własne zdjęcia',
    heroBadge2: 'Szkic w FlipIt',
    heroBadge3: 'Publikacja na Vinted',
    
    // Highlights
    highlightsTitle: 'Co przygotować przed dodaniem zdjęć?',
    highlight1: 'Zdjęcie całego przedmiotu, zdjęcie metki i zbliżenia ewentualnych uszkodzeń.',
    highlight2: 'Rozmiar z metki, wymiary i informacje o stanie przedmiotu.',
    highlight3: 'Cenę oraz wymiary przedmiotu po zapakowaniu.',
    
    // Related
    relatedLinksTitle: 'Powiązane poradniki',
    relatedLink1: 'Masz już ogłoszenie na Vinted? Sprawdź, kiedy wystarczy je poprawić',
    relatedLink2: 'Crosslisting z Vinted na Facebook Marketplace',
    relatedLink3: 'Przewodnik po automatycznej platformie sprzedaży',
    
    // FAQ
    faq1Question: 'Jaka jest różnica między wznawianiem a odświeżaniem?',
    faq1Answer: 'Odświeżanie zwykle oznacza aktualizację istniejącego ogłoszenia. Wznawianie częściej polega na przygotowaniu nowej wersji oferty. FlipIt pomaga w pracy nad szkicem, ale publikację nadal zatwierdzasz samodzielnie.',
    faq3Question: 'Czy FlipIt automatycznie wznawia moje produkty?',
    faq3Answer: 'Nie. Vinted korzysta z eksperymentalnego połączenia sesyjnego, a nie oficjalnego API. Publikacja, aktualizacja i usuwanie ofert Vinted są obecnie niedostępne w FlipIt.',
    
    // CTA
    ctaTitle: 'Przygotuj szkic Vinted',
    ctaDescription: 'Dodaj zdjęcia jednego przedmiotu. Porównaj proponowany tytuł i opis z tym, co widzisz na metce, zanim wystawisz ogłoszenie na Vinted.',
    ctaButtonText: 'Zacznij z FlipIt',
    ctaFooterText: 'Już używasz FlipIt?',
    ctaFooterLinkText: 'Przejdź do panelu',
  }
};
