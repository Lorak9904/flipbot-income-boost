import type { ReactElement } from 'react';
import type { LocalizedRouteKey } from './lib/localized-routes';
import AutomatedResellingPlatformGuide from './pages/AutomatedResellingPlatformGuide';
import VintedRelistingToolArticle from './pages/articles/VintedRelistingToolArticle';
import CrossListVintedToFacebookMarketplaceArticle from './pages/articles/CrossListVintedToFacebookMarketplaceArticle';
import ProductRelisterForVintedArticle from './pages/articles/ProductRelisterForVintedArticle';
import SellOnAllegroArticle from './pages/articles/SellOnAllegroArticle';
import HowToPriceItemsForEbayArticle from './pages/articles/HowToPriceItemsForEbayArticle';
import EbayActiveListingsVsSoldPricesArticle from './pages/articles/EbayActiveListingsVsSoldPricesArticle';
import HowMuchIsMyUsedItemWorthArticle from './pages/articles/HowMuchIsMyUsedItemWorthArticle';
import OlxCountryAccountsArticle from './pages/articles/OlxCountryAccountsArticle';
import EtsyListingToolArticle from './pages/articles/EtsyListingToolArticle';
import CustomerProblemArticle from './pages/articles/CustomerProblemArticle';
import TermsPage from './pages/Terms';
import PrivacyPolicyPage from './pages/PrivacyPolicy';
import CookiesPolicyPage from './pages/CookiesPolicy';
import HowItWorksPage from './pages/HowItWorksPage';
import GetStartedPage from './pages/GetStartedPage';
import SuccessStoriesPage from './pages/SuccessStoriesPage';

export const readingPages = {
  guide: <AutomatedResellingPlatformGuide />,
  vintedRelisting: <VintedRelistingToolArticle />,
  crosslistVintedFacebook: <CrossListVintedToFacebookMarketplaceArticle />,
  productRelisterVinted: <ProductRelisterForVintedArticle />,
  sellOnAllegro: <SellOnAllegroArticle />,
  priceForEbay: <HowToPriceItemsForEbayArticle />,
  ebayActiveVsSold: <EbayActiveListingsVsSoldPricesArticle />,
  usedItemValueGuide: <HowMuchIsMyUsedItemWorthArticle />,
  olxCountryAutomation: <OlxCountryAccountsArticle />,
  etsyListingTool: <EtsyListingToolArticle />,
  shopifyToAllegro: <CustomerProblemArticle articleKey='shopifyToAllegro' />,
  bulkMarketplaceListings: <CustomerProblemArticle articleKey='bulkMarketplaceListings' />,
  reuseProductCatalogue: <CustomerProblemArticle articleKey='reuseProductCatalogue' />,
  stockSyncAcrossChannels: <CustomerProblemArticle articleKey='stockSyncAcrossChannels' />,
  howItWorks: <HowItWorksPage />,
  getStarted: <GetStartedPage />,
  successStories: <SuccessStoriesPage />,
  terms: <TermsPage />,
  privacy: <PrivacyPolicyPage />,
  cookies: <CookiesPolicyPage />,
} satisfies Partial<Record<LocalizedRouteKey, ReactElement>>;
