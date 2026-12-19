import { useEffect, useRef, useState } from 'react';
import { HeroCTA } from '@/components/ui/button-presets';
import { Button } from '@/components/ui/button';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import ConnectAccountCard from '@/components/ConnectAccountCardCompact';
import { AmazonCatalog } from '@/components/AmazonCatalog';
import { ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { usePostHog } from '@posthog/react';
import { SEOHead } from '@/components/SEOHead';
import { useQuery } from '@tanstack/react-query';
import { getCurrentLanguage, getLocalizedPathForCurrentLanguage, getTranslations } from '@/components/language-utils';
import { connectAccountsTranslations } from './connect-accounts-translations';
import { PLATFORM_LOGOS } from '@/lib/platform-logos';
import { fetchPlatformHealth, type PlatformHealthInfo } from '@/lib/api/platform-health';
import { captureActivationEvent } from '@/lib/analytics/activation';
import { platformCapabilitiesQueryOptions } from '@/lib/api/platform-capabilities';
import { notify } from '@/lib/notifications';
import { formatCountryLabel } from '@/lib/country-label';
import { isSafeReturnPath } from '@/lib/listing-editor/navigation';
import { matchLocalizedRoute } from '@/lib/localized-routes';

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 1) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.15 * i, duration: 0.6, ease: 'easeOut' },
  }),
};

interface ConnectedPlatformsState {
  facebook: boolean;
  olx: boolean;
  vinted: boolean;
  ebay: boolean;
  allegro: boolean;
  etsy: boolean;
  vinted_has_session: boolean;
  vinted_session_status: PlatformHealthInfo['status'];
  vinted_invalid_reason: string | null;
  olx_session_status: PlatformHealthInfo['status'];
  olx_invalid_reason: string | null;
  olx_accounts: PlatformHealthInfo['accounts'];
  olx_countries: PlatformHealthInfo['countries'];
  ebay_session_status: PlatformHealthInfo['status'];
  ebay_invalid_reason: string | null;
  allegro_session_status: PlatformHealthInfo['status'];
  allegro_invalid_reason: string | null;
  etsy_session_status: PlatformHealthInfo['status'];
  etsy_invalid_reason: string | null;
  etsy_app_configured: boolean | null;
  etsy_action_key: string | null;
  etsy_message: string | null;
  facebook_session_status: PlatformHealthInfo['status'];
}

interface PlatformHealthCheckPayload {
  platforms?: Record<string, PlatformHealthInfo>;
}

function marketplaceReturnPath(path: string | null) {
  if (!isSafeReturnPath(path)) return null;
  try {
    const route = matchLocalizedRoute(path.split(/[?#]/, 1)[0])?.key;
    return route && ['addItem', 'editItem', 'itemDetail', 'userItems'].includes(route) ? path : null;
  } catch {
    return null;
  }
}

const ConnectAccountsPage = () => {
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const posthog = usePostHog();
  const t = getTranslations(connectAccountsTranslations);
  const connectionParams = new URLSearchParams(location.search);
  const requestedReconnect = connectionParams.get('reconnect');
  const requestedReason = connectionParams.get('reason');
  const safeReturnTo = marketplaceReturnPath(connectionParams.get('returnTo'));
  const handoffKey = user?.id ? `flipit_olx_handoff:${user.id}` : null;
  const processedCallback = useRef<string | null>(null);
  const [olxReturn, setOlxReturn] = useState<{ country: string; countryName?: string; returnTo: string | null } | null>(null);
  const polish = getCurrentLanguage() === 'pl';

  const fetchConnectedPlatforms = async (): Promise<ConnectedPlatformsState> => {
    const data = (await fetchPlatformHealth()) as PlatformHealthCheckPayload;
    const platforms = data?.platforms || {};
    const vintedInfo = platforms.vinted || {};
    const olxInfo = platforms.olx || {};
    const ebayInfo = platforms.ebay || {};
    const allegroInfo = platforms.allegro || {};
    const etsyInfo = platforms.etsy || {};
    const facebookInfo = platforms.facebook || {};

    return {
      facebook: !!facebookInfo.stored,
      olx: !!olxInfo.stored,
      vinted: !!vintedInfo.stored,
      ebay: !!ebayInfo.stored,
      allegro: !!allegroInfo.stored,
      etsy: !!etsyInfo.stored && etsyInfo.action_key !== 'integration_pending',
      vinted_has_session: !!vintedInfo.stored,
      vinted_session_status: vintedInfo.status || null,
      vinted_invalid_reason: vintedInfo.invalid_reason || null,
      olx_session_status: olxInfo.status || null,
      olx_invalid_reason: olxInfo.reason || null,
      olx_accounts: Array.isArray(olxInfo.accounts) ? olxInfo.accounts : [],
      olx_countries: Array.isArray(olxInfo.countries) ? olxInfo.countries : [],
      ebay_session_status: ebayInfo.status || null,
      ebay_invalid_reason: ebayInfo.reason || null,
      allegro_session_status: allegroInfo.status || null,
      allegro_invalid_reason: allegroInfo.reason || null,
      etsy_session_status: etsyInfo.status || null,
      etsy_invalid_reason: etsyInfo.reason || null,
      etsy_app_configured:
        typeof etsyInfo.app_configured === 'boolean' ? etsyInfo.app_configured : null,
      etsy_action_key: etsyInfo.action_key || null,
      etsy_message: etsyInfo.message || null,
      facebook_session_status: facebookInfo.status || null,
    };
  };

  const {
    data: connectedPlatforms,
    isLoading,
    isError: loadFailed,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['connected-platforms'],
    queryFn: fetchConnectedPlatforms,
    enabled: !!localStorage.getItem('flipit_token') && !!isAuthenticated,
    refetchOnWindowFocus: true,
    retry: 1,
  });
  const {
    data: capabilityResponse,
    isError: capabilitiesFailed,
  } = useQuery(platformCapabilitiesQueryOptions());

  useEffect(() => {
    const token = localStorage.getItem('flipit_token');
    if (!token) {
      toast({
        title: t.toastAuthRequiredTitle,
        description: t.toastAuthRequiredDescription,
        variant: "destructive",
      });
      navigate(getLocalizedPathForCurrentLanguage('/login'));
      return;
    }
    if (!!user && isAuthenticated === false) {
      toast({
        title: t.toastAuthRequiredTitle,
        description: t.toastAuthRequiredDescription,
        variant: "destructive",
      });
      navigate(getLocalizedPathForCurrentLanguage('/login'));
    }
  }, [
    isAuthenticated,
    navigate,
    toast,
    user,
    t.toastAuthRequiredDescription,
    t.toastAuthRequiredTitle,
  ]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const platform = params.get("platform");
    const status = params.get("status");
    const reconnect = params.get("reconnect");
    const message = params.get("message");
    const country = params.get("country");
    
    if (status === "connected" && platform) {
      if (processedCallback.current === location.key) return;
      processedCallback.current = location.key;
      captureActivationEvent(posthog, 'account_connected', {
        platform,
        country: country || null,
      });
      const successToastMap: Record<string, { title: string; description: string }> = {
        olx: {
          title: t.toastOlxConnectedTitle,
          description: t.toastOlxConnectedDescription,
        },
        ebay: {
          title: t.toastEbayConnectedTitle,
          description: t.toastEbayConnectedDescription,
        },
        allegro: {
          title: t.toastAllegroConnectedTitle,
          description: t.toastAllegroConnectedDescription,
        },
        etsy: {
          title: t.toastEtsyConnectedTitle,
          description: t.toastEtsyConnectedDescription,
        },
      };
      const toastConfig = successToastMap[platform];
      if (toastConfig) {
        toast({
          title: toastConfig.title,
          description:
            platform === 'olx' && country
              ? `${toastConfig.description} (${country})`
              : toastConfig.description,
          variant: "default",
        });
      }
      const countryCode = country?.toUpperCase();
      let returnTo: string | null = null;
      if (platform === 'olx' && countryCode && handoffKey) {
        try {
          const handoff = new URLSearchParams(window.sessionStorage.getItem(handoffKey) || '');
          window.sessionStorage.removeItem(handoffKey);
          if (handoff.get('country') === countryCode) returnTo = marketplaceReturnPath(handoff.get('returnTo'));
        } catch {
          // A browser that disables session storage can still show the live connected account.
        }
      }
      void refetch().then(({ data, isSuccess }) => {
        if (platform !== 'olx' || !countryCode || !isSuccess) return;
        const account = data?.olx_accounts.find(entry => entry.country_code === countryCode);
        if (account?.connected && account.valid !== false && !account.needs_reconnect) {
          setOlxReturn({ country: countryCode, countryName: account.country_name, returnTo });
        }
      });
      window.history.replaceState({}, document.title, location.pathname);
    }
    
    // Handle reconnect requests (expired token)
    if (reconnect) {
      const reconnectToastMap: Record<string, { title: string; description: string }> = {
        olx: {
          title: t.toastOlxReconnectTitle,
          description: t.toastOlxReconnectDescription,
        },
        ebay: {
          title: t.toastEbayReconnectTitle,
          description: t.toastEbayReconnectDescription,
        },
        allegro: {
          title: t.toastAllegroReconnectTitle,
          description: t.toastAllegroReconnectDescription,
        },
        etsy: {
          title: t.toastEtsyReconnectTitle,
          description: t.toastEtsyReconnectDescription,
        },
        vinted: {
          title: requestedReason === 'verification_required'
            ? t.toastVintedVerificationTitle
            : t.toastVintedReconnectTitle,
          description: requestedReason === 'verification_required'
            ? t.toastVintedVerificationDescription
            : t.toastVintedReconnectDescription,
        },
      };
      const toastConfig = reconnectToastMap[reconnect];
      if (toastConfig) {
        if (reconnect === 'vinted') {
          const notifyReconnect = requestedReason === 'verification_required'
            ? notify.warning
            : notify.error;
          notifyReconnect(toastConfig.title, {
            description: message || toastConfig.description,
          });
        } else {
          toast({
            title: toastConfig.title,
            description: message || toastConfig.description,
            variant: "destructive",
          });
        }
      }
      // Clear URL params but keep user on page to reconnect
      window.history.replaceState({}, document.title, location.pathname);
    }
  }, [
    location,
    handoffKey,
    toast,
    refetch,
    t.toastAllegroConnectedDescription,
    t.toastAllegroConnectedTitle,
    t.toastAllegroReconnectDescription,
    t.toastAllegroReconnectTitle,
    t.toastEbayConnectedDescription,
    t.toastEbayConnectedTitle,
    t.toastEbayReconnectDescription,
    t.toastEbayReconnectTitle,
    t.toastEtsyConnectedDescription,
    t.toastEtsyConnectedTitle,
    t.toastEtsyReconnectDescription,
    t.toastEtsyReconnectTitle,
    t.toastOlxConnectedDescription,
    t.toastOlxConnectedTitle,
    t.toastOlxReconnectDescription,
    t.toastOlxReconnectTitle,
    t.toastVintedReconnectDescription,
    t.toastVintedReconnectTitle,
    t.toastVintedVerificationDescription,
    t.toastVintedVerificationTitle,
    requestedReason,
    posthog,
  ]);

  const handleAccountConnected = async (
    platform?: string,
    outcome?: { verified: boolean },
  ) => {
    await refetch();
    if (platform === 'vinted' && outcome?.verified && safeReturnTo) {
      navigate(safeReturnTo, { replace: true });
    }
  };

  const rememberOlxHandoff = (country: string) => {
    if (!handoffKey) return;
    try {
      const handoff = new URLSearchParams({ country, returnTo: safeReturnTo || '' });
      window.sessionStorage.setItem(handoffKey, handoff.toString());
    } catch {
      // The provider connection can continue without an optional return link.
    }
  };

  if (loadFailed && !connectedPlatforms) {
    const pl = getCurrentLanguage() === 'pl';
    return (
      <div className="container min-h-[65vh] py-12">
        <h1 className="mb-6 text-3xl font-bold">{t.heroTitle}</h1>
        <div className="max-w-xl space-y-4 rounded-lg border border-border bg-card p-5">
          <p role="alert">{pl ? 'Nie udało się pobrać stanu połączeń z platformami.' : 'Could not load marketplace connections.'}</p>
          <Button type="button" onClick={() => { void refetch(); }} disabled={isFetching}>
            {pl ? 'Spróbuj ponownie' : 'Try again'}
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading || !connectedPlatforms) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <SEOHead
          title={t.pageTitle}
          description={t.pageDescription}
          canonicalUrl="https://myflipit.live/connect-accounts"
          robots="noindex, nofollow"
          language={getCurrentLanguage()}
        />

        <div className="container mx-auto min-h-[70vh] flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="h-12 w-12 animate-spin mx-auto mb-4 text-clay" />
            <p className="text-xl text-muted-foreground">{t.loadingTitle}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEOHead
        title={t.pageTitle}
        description={t.pageDescription}
        canonicalUrl="https://myflipit.live/connect-accounts"
        robots="noindex, nofollow"
        language={getCurrentLanguage()}
      />

      {/* Content */}
      <div className="container mx-auto py-8 sm:py-12">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          className="max-w-4xl mx-auto"
        >
          <div className="mb-8">
            <motion.h1 
              variants={fadeUp}
              className="text-3xl md:text-4xl font-bold mb-3"
            >
              {t.heroTitle}
            </motion.h1>
            <motion.p 
              variants={fadeUp}
              custom={1}
              className="text-muted-foreground max-w-2xl text-base"
            >
              {t.heroDescription}
            </motion.p>
          </div>
          
          {olxReturn && (
            <section aria-label={polish ? 'Połączenie z OLX' : 'OLX connection confirmed'} className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
              <h2 className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
                {polish ? 'Połączono z OLX' : 'Connected to OLX'} · {formatCountryLabel({ country_code: olxReturn.country, country_name: olxReturn.countryName }, getCurrentLanguage())}
              </h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {olxReturn.returnTo && (
                  <Button asChild className="min-h-11">
                    <Link to={olxReturn.returnTo}>{polish ? 'Wróć do ogłoszenia' : 'Return to listing'}</Link>
                  </Button>
                )}
                <Button type="button" variant="outline" className="min-h-11" onClick={() => setOlxReturn(null)}>
                  {polish ? 'Wszystkie konta' : 'All accounts'}
                </Button>
              </div>
            </section>
          )}
          <div className="divide-y divide-border rounded-lg border border-border bg-card">
            <ConnectAccountCard
              key="olx-card"
              platform="olx"
              platformName={t.platformOLX}
              logoSrc={PLATFORM_LOGOS.olx}
              isConnected={!!connectedPlatforms?.olx}
              sessionStatus={connectedPlatforms?.olx_session_status}
              invalidReason={connectedPlatforms?.olx_invalid_reason}
              olxAccounts={connectedPlatforms?.olx_accounts || []}
              olxCountries={connectedPlatforms?.olx_countries || []}
              onOlxProviderHandoff={rememberOlxHandoff}
              onConnected={() => handleAccountConnected()}
              capabilitySet={capabilityResponse?.marketplaces.olx}
              capabilitiesFailed={capabilitiesFailed}
            />
            <ConnectAccountCard
              key="ebay-card"
              platform="ebay"
              platformName={t.platformEbay}
              logoSrc={PLATFORM_LOGOS.ebay}
              isConnected={!!connectedPlatforms?.ebay}
              sessionStatus={connectedPlatforms?.ebay_session_status}
              invalidReason={connectedPlatforms?.ebay_invalid_reason}
              onConnected={() => handleAccountConnected()}
              capabilitySet={capabilityResponse?.marketplaces.ebay}
              capabilitiesFailed={capabilitiesFailed}
            />
            <ConnectAccountCard
              key="vinted-card"
              platform="vinted"
              platformName={t.platformVinted}
              logoSrc={PLATFORM_LOGOS.vinted}
              isConnected={!!connectedPlatforms?.vinted}
              onConnected={(outcome) => handleAccountConnected('vinted', outcome)}
              sessionStatus={connectedPlatforms?.vinted_session_status}
              invalidReason={connectedPlatforms?.vinted_invalid_reason}
              openConnectOnMount={requestedReconnect === 'vinted'}
              verificationOnOpen={requestedReconnect === 'vinted' && requestedReason === 'verification_required'}
              capabilitySet={capabilityResponse?.marketplaces.vinted}
              capabilitiesFailed={capabilitiesFailed}
            />
            <ConnectAccountCard
              key="allegro-card"
              platform="allegro"
              platformName={t.platformAllegro}
              logoSrc={PLATFORM_LOGOS.allegro}
              isConnected={!!connectedPlatforms?.allegro}
              sessionStatus={connectedPlatforms?.allegro_session_status}
              invalidReason={connectedPlatforms?.allegro_invalid_reason}
              onConnected={() => handleAccountConnected()}
              capabilitySet={capabilityResponse?.marketplaces.allegro}
              capabilitiesFailed={capabilitiesFailed}
            />
            <ConnectAccountCard
              key="etsy-card"
              platform="etsy"
              platformName={t.platformEtsy}
              logoSrc={PLATFORM_LOGOS.etsy}
              isConnected={!!connectedPlatforms?.etsy}
              sessionStatus={connectedPlatforms?.etsy_session_status}
              invalidReason={connectedPlatforms?.etsy_invalid_reason}
              appConfigured={connectedPlatforms?.etsy_app_configured}
              actionKey={connectedPlatforms?.etsy_action_key}
              pendingMessage={connectedPlatforms?.etsy_message}
              onConnected={() => handleAccountConnected()}
              capabilitySet={capabilityResponse?.marketplaces.etsy}
              capabilitiesFailed={capabilitiesFailed}
            />
            <ConnectAccountCard
              key="facebook-card"
              platform="facebook"
              platformName={t.platformFacebook}
              logoSrc={PLATFORM_LOGOS.facebook}
              isConnected={!!connectedPlatforms?.facebook}
              sessionStatus={connectedPlatforms?.facebook_session_status}
              onConnected={() => handleAccountConnected()}
              capabilitySet={capabilityResponse?.marketplaces.facebook}
              capabilitiesFailed={capabilitiesFailed}
            />
          </div>
          {user?.id && <AmazonCatalog key={user.id} userId={String(user.id)} polish={polish} />}

          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="mt-12 text-center"
          >
            <p className="text-muted-foreground mb-6">
              {connectedPlatforms &&
              (!!connectedPlatforms.facebook ||
                !!connectedPlatforms.olx ||
                !!connectedPlatforms.vinted ||
                !!connectedPlatforms.ebay ||
                !!connectedPlatforms.allegro ||
                !!connectedPlatforms.etsy)
                ? t.ctaConnectedMessage
                : t.ctaNotConnectedMessage}
            </p>
            <HeroCTA asChild>
              <Link to={getLocalizedPathForCurrentLanguage('/')}>
                {t.ctaDashboardButton} <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </HeroCTA>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
};

export default ConnectAccountsPage;
