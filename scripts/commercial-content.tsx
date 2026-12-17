import { getLocalizedPath, getRoutePath, type AppLanguage } from '../src/lib/localized-routes';
import { faqContent } from '../src/pages/faq-content';
import { homePageTranslations } from '../src/pages/homepage-translations';
import { priceCheckerTranslations } from '../src/pages/price-checker-translations';
import { pricingTranslations } from '../src/pages/pricing-translations';

type Question = { question: string; answer: string; linkHref?: string; linkText?: string };

function questions(items: readonly Question[], language: AppLanguage) {
  return items.map(({ question, answer, linkHref, linkText }) => (
    <section key={question}>
      <h3>{question}</h3>
      <p>{answer}</p>
      {linkHref && <a href={getLocalizedPath(linkHref, language)}>{linkText}</a>}
    </section>
  ));
}

function steps(items: { title: string; description: string }[]) {
  return (
    <ol>
      {items.map(({ title, description }) => (
        <li key={title}><h3>{title}</h3><p>{description}</p></li>
      ))}
    </ol>
  );
}

export function commercialContent(routeKey: string, language: AppLanguage): React.ReactNode {
  const register = `${getRoutePath('login', language)}?register=1`;
  switch (routeKey) {
    case 'home': {
      const t = homePageTranslations[language];
      return (
        <>
          <h2>{t.workflowTitle}</h2>
          <p>{t.workflowDescription}</p>
          {steps(t.workflowSteps)}
          <a href={getRoutePath('howItWorks', language)}>{t.secondaryCta}</a>
          <h2>{t.marketplaceLabel}</h2>
          <p>{t.marketplaces.join(', ')}</p>
          <h2>{t.preparesEyebrow}</h2>
          <ul>{t.preparesItems.map((item: string) => <li key={item}>{item}</li>)}</ul>
          <h2>{t.approvesEyebrow}</h2>
          <ul>{t.approvesItems.map((item: string) => <li key={item}>{item}</li>)}</ul>
          <h2>{t.faqTitle}</h2>
          {questions(t.faqs, language)}
          <a href={register}>{t.finalCta}</a>
        </>
      );
    }
    case 'priceChecker': {
      const t = priceCheckerTranslations[language];
      return (
        <>
          <h2>{t.detailsTitle}</h2>
          <p>{t.keywordHint}</p>
          <h2>{t.photoTitle}</h2>
          <p>{t.imageHint}</p>
          <p>{t.photoMarketNote}</p>
          <p>{t.privacyNote}</p>
          <h2>{t.howTitle}</h2>
          <p>{t.howBody}</p>
          <h2>{t.itemsTitle}</h2>
          <p>{t.itemsBody}</p>
          <h2>{t.limitsTitle}</h2>
          <p>{t.limitsBody}</p>
          <h2>{t.questionsTitle}</h2>
          {questions([1, 2, 3, 4].map(i => ({
            question: t[`faq${i}Question`], answer: t[`faq${i}Answer`],
          })), language)}
          <a href={getRoutePath('priceForEbay', language)}>{t.guideCta}</a>
        </>
      );
    }
    case 'pricing': {
      const t = pricingTranslations[language];
      return (
        <>
          <h2>{t.heroTitle}</h2>
          <p>{t.heroDescription}</p>
          <dl>
            {(['starter', 'pro', 'business', 'unlimited'] as const).map(plan => (
              <div key={plan}><dt>{t[`${plan}Name`]}</dt><dd>{t[`${plan}Description`]}</dd></div>
            ))}
          </dl>
          <h2>{t.faqTitle}</h2>
          {questions(([1, 2, 3, 4, 5, 6] as const).map(i => ({
            question: t[`faq${i}Question`], answer: t[`faq${i}Answer`],
          })), language)}
          <h2>{t.trustTitle}</h2>
          <ul>{[t.trustPoint1, t.trustPoint2, t.trustPoint3].map(point => <li key={point}>{point}</li>)}</ul>
          <a href={register}>{t.ctaButton}</a>
        </>
      );
    }
    case 'faq': {
      const t = faqContent[language];
      return (
        <>
          {t.sections.map(section => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {questions(section.items, language)}
            </section>
          ))}
          <h2>{t.contactTitle}</h2>
          <p>{t.contactBefore} <a href="mailto:myflipit@arrpo.com">myflipit@arrpo.com</a>, {t.contactAfter}</p>
        </>
      );
    }
    default:
      return null;
  }
}
