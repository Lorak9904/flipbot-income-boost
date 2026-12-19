import { useState, useEffect } from 'react';
import { GhostIconButton, SecondaryAction } from '@/components/ui/button-presets';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Check,
  Circle,
  Clock,
  XCircle,
  Settings,
  MoreVertical,
  LogOut,
  Link as LinkIcon,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { notify } from '@/lib/notifications';
import { useAuth } from '@/contexts/AuthContext';
import { getCurrentLanguage, getLocalizedPathForCurrentLanguage, getTranslations } from '@/components/language-utils';
import { connectCardTranslations } from './connect-card-translations';
import { useNavigate } from 'react-router-dom';
import ConnectPlatformModal from './ConnectPlatformModal';
import { getEbayConnectUrl } from '@/lib/api/ebay';
import { getAllegroConnectUrl } from '@/lib/api/allegro';
import { getEtsyConnectUrl } from '@/lib/api/etsy';
import type { OlxCountry, OlxMarketplaceAccount } from '@/lib/api/olx';
import { formatCountryLabel } from '@/lib/country-label';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { MarketplaceCapabilitySet } from '@/lib/api/platform-capabilities';
import { isVintedVerificationRequired } from '@/lib/vinted-publish-result';
import {
  capabilityReasonLabel,
  capabilityStatusLabel,
  getPlatformCapabilityCopy,
  integrationMethodLabel,
} from './platform-capability-translations';

interface ConnectAccountCardProps {
  platform: 'facebook' | 'olx' | 'vinted' | 'ebay' | 'allegro' | 'etsy';
  platformName: string;
  logoSrc: string;
  onConnected?: (outcome: { verified: boolean }) => void | Promise<void>;
  isConnected: boolean;
  sessionStatus?: 'valid' | 'expired' | 'invalid' | null;
  invalidReason?: string | null;
  appConfigured?: boolean | null;
  actionKey?: string | null;
  pendingMessage?: string | null;
  olxCountries?: OlxCountry[];
  olxAccounts?: OlxMarketplaceAccount[];
  capabilitySet?: MarketplaceCapabilitySet;
  capabilitiesFailed?: boolean;
  openConnectOnMount?: boolean;
  verificationOnOpen?: boolean;
  onOlxProviderHandoff?: (countryCode: string) => void;
}

type ConnectionStatus = 'connected' | 'not-connected' | 'expired' | 'invalid' | 'pending';
const OAUTH_PLATFORMS = ['ebay', 'olx', 'allegro', 'etsy'];

const getConnectionStatus = (
  isConnected: boolean,
  sessionStatus?: 'valid' | 'expired' | 'invalid' | null
): ConnectionStatus => {
  if (!isConnected) return 'not-connected';
  if (sessionStatus === 'expired') return 'expired';
  if (sessionStatus === 'invalid') return 'invalid';
  return 'connected';
};

const statusConfig: Record<
  ConnectionStatus,
  {
    icon: React.ElementType;
    colorClass: string;
    bgClass: string;
    borderClass: string;
  }
> = {
  connected: {
    icon: Check,
    colorClass: 'text-confirmed',
    bgClass: 'bg-confirmed-surface',
    borderClass: 'border-transparent',
  },
  'not-connected': {
    icon: Circle,
    colorClass: 'text-muted-foreground',
    bgClass: 'bg-muted',
    borderClass: 'border-transparent',
  },
  expired: {
    icon: Clock,
    colorClass: 'text-attention',
    bgClass: 'bg-attention-surface',
    borderClass: 'border-transparent',
  },
  invalid: {
    icon: XCircle,
    colorClass: 'text-destructive',
    bgClass: 'bg-error-surface',
    borderClass: 'border-transparent',
  },
  pending: {
    icon: Clock,
    colorClass: 'text-attention',
    bgClass: 'bg-attention-surface',
    borderClass: 'border-transparent',
  },
};

const ConnectAccountCard = ({
  platform,
  platformName,
  logoSrc,
  isConnected: initialConnected,
  onConnected,
  sessionStatus,
  invalidReason,
  appConfigured,
  actionKey,
  pendingMessage,
  olxCountries = [],
  olxAccounts = [],
  capabilitySet,
  capabilitiesFailed = false,
  openConnectOnMount = false,
  verificationOnOpen = false,
  onOlxProviderHandoff,
}: ConnectAccountCardProps) => {
  const [isConnected, setIsConnected] = useState(initialConnected);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [isConnectingOauth, setIsConnectingOauth] = useState(false);
  const [isRefreshingVinted, setIsRefreshingVinted] = useState(false);
  const [showOlxCountryDialog, setShowOlxCountryDialog] = useState(false);
  const [selectedOlxCountryCode, setSelectedOlxCountryCode] = useState<string | null>(null);
  const t = getTranslations(connectCardTranslations);
  const language = getCurrentLanguage();
  const navigate = useNavigate();
  const { user } = useAuth();
  const capabilityCopy = getPlatformCapabilityCopy(language);
  const maturityLabel = capabilitySet && capabilityStatusLabel(language, platform, capabilitySet.overall_status);
  const connectionCapability = capabilitySet?.capabilities.connection;
  const canConnect = connectionCapability?.available === true;
  const capabilityReason = capabilitiesFailed
    ? capabilityCopy.loadFailed
    : capabilityReasonLabel(language, connectionCapability?.reason_code ?? null);

  // Keep internal state in sync with prop updates
  useEffect(() => {
    setIsConnected(initialConnected);
  }, [initialConnected]);

  useEffect(() => {
    if (openConnectOnMount && (platform === 'vinted' || platform === 'facebook')) {
      setShowConnectModal(true);
    }
  }, [openConnectOnMount, platform]);

  const tr = (key: string, replacements?: Record<string, string>) => {
    let text = t[key] || key;
    if (replacements) {
      Object.entries(replacements).forEach(([placeholder, value]) => {
        text = text.replace(`{${placeholder}}`, value);
      });
    }
    return text;
  };

  const integrationPending =
    platform === 'etsy' && (appConfigured === false || actionKey === 'integration_pending');
  const connectionStatus = integrationPending
    ? 'pending'
    : getConnectionStatus(isConnected, sessionStatus);
  const showVintedRefresh =
    platform === 'vinted' && isConnected && (sessionStatus === 'expired' || sessionStatus === 'invalid');
  const needsAllegroConsent = platform === 'allegro' && invalidReason === 'allegro_settings_consent_required';
  const requiresReconnect = needsAllegroConsent || connectionStatus === 'expired' || connectionStatus === 'invalid';
  const reviewVerification = platform === 'vinted' && (invalidReason === 'verification_required' || isVintedVerificationRequired({ error_code: invalidReason }));
  const config = statusConfig[reviewVerification || needsAllegroConsent ? 'pending' : connectionStatus];
  const StatusIcon = config.icon;
  const connectionLabel = reviewVerification ? t.statusVerificationRequired
    : requiresReconnect ? t.reconnectButton
    : connectionStatus === 'pending' ? t.integrationPendingButton
    : connectionStatus === 'connected' ? t.statusConnected
    : t.statusNotConnected;
  const connectedOlxAccounts = platform === 'olx'
    ? olxAccounts.filter((account) => account.connected || account.stored)
    : [];
  const olxCountryOptions = olxCountries.length > 0
    ? olxCountries
    : [{ country_code: 'PL', country_name: 'Poland', base_url: 'https://www.olx.pl', currency: 'PLN' }];
  const selectedOlxCountry = olxCountryOptions.find(country => country.country_code === selectedOlxCountryCode);
  const selectedOlxCountryLabel = selectedOlxCountry && formatCountryLabel(selectedOlxCountry, language, 'OLX');
  const reconnectingOlxCountry = connectedOlxAccounts.some(account => account.country_code === selectedOlxCountryCode);
  const polish = language === 'pl';

  // Handle eBay OAuth connection
  const handleEbayConnect = async () => {
    const token = localStorage.getItem('flipit_token');
    if (!token) {
      window.location.href = getLocalizedPathForCurrentLanguage('/login');
      return;
    }
    
    setIsConnectingOauth(true);
    try {
      const data = await getEbayConnectUrl('EBAY_PL');
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Failed to get eBay connect URL:', error);
      notify.error(tr('toastConnectedError', { platform: 'eBay' }));
      setIsConnectingOauth(false);
    }
  };

  // Handle OLX OAuth connection
  const handleOlxConnect = async (countryCode = 'PL') => {
    const token = localStorage.getItem('flipit_token');
    if (!token) {
      window.location.href = getLocalizedPathForCurrentLanguage('/login');
      return;
    }
    
    setIsConnectingOauth(true);
    try {
      const { getOlxConnectUrl } = await import('@/lib/api/olx');
      const data = await getOlxConnectUrl(countryCode);
      onOlxProviderHandoff?.(countryCode);
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Failed to get OLX connect URL:', error);
      notify.error(tr('toastConnectedError', { platform: 'OLX' }));
      setIsConnectingOauth(false);
    }
  };

  // Handle Allegro OAuth connection
  const handleAllegroConnect = async () => {
    const token = localStorage.getItem('flipit_token');
    if (!token) {
      window.location.href = getLocalizedPathForCurrentLanguage('/login');
      return;
    }

    setIsConnectingOauth(true);
    try {
      const data = await getAllegroConnectUrl('allegro-pl');
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Failed to get Allegro connect URL:', error);
      notify.error(tr('toastConnectedError', { platform: 'Allegro' }));
      setIsConnectingOauth(false);
    }
  };

  // Handle Etsy OAuth connection
  const handleEtsyConnect = async () => {
    const token = localStorage.getItem('flipit_token');
    if (!token) {
      window.location.href = getLocalizedPathForCurrentLanguage('/login');
      return;
    }

    if (integrationPending) {
      notify.info(pendingMessage || t.integrationPendingToast);
      return;
    }

    setIsConnectingOauth(true);
    try {
      const data = await getEtsyConnectUrl();
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Failed to get Etsy connect URL:', error);
      notify.error(error instanceof Error && error.message ? error.message : t.toastEtsyConnectError);
      setIsConnectingOauth(false);
    }
  };

  // Handle platform-specific connection
  const handleConnect = () => {
    if (!canConnect) {
      notify.info(capabilityReason || capabilityCopy.unavailable);
      return;
    }
    if (platform === 'ebay') {
      handleEbayConnect();
    } else if (platform === 'olx') {
      setShowOlxCountryDialog(true);
    } else if (platform === 'allegro') {
      handleAllegroConnect();
    } else if (platform === 'etsy') {
      handleEtsyConnect();
    } else {
      setShowConnectModal(true);
    }
  };

  const handleDisconnect = async (countryCode?: string) => {
    try {
      const token = localStorage.getItem('flipit_token');
      const suffix = platform === 'olx' && countryCode ? `?country=${encodeURIComponent(countryCode)}` : '';
      const response = await fetch(`/api/delete-session/${platform}/${suffix}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) throw new Error(t.toastDisconnectedError);
      if (platform !== 'olx' || !countryCode || connectedOlxAccounts.length <= 1) {
        setIsConnected(false);
      }
      notify.success(
        countryCode
          ? t.toastDisconnectedSuccess.replace('{platform}', `OLX ${countryCode.toUpperCase()}`)
          : tr('toastDisconnectedSuccess', { platform: platformName })
      );
      if (onConnected) onConnected({ verified: false });
    } catch (error) {
      notify.error(t.toastDisconnectedError);
    }
  };

  const handleConnectionSuccess = () => {
    setIsConnected(true);
    if (onConnected) onConnected({ verified: true });
  };

  const handleVintedRefresh = async () => {
    const token = localStorage.getItem('flipit_token');
    if (!token) {
      window.location.href = getLocalizedPathForCurrentLanguage('/login');
      return;
    }

    setIsRefreshingVinted(true);
    try {
      const response = await fetch('/api/vinted/refresh/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const refreshResult = await response.json().catch(() => null);

      if (isVintedVerificationRequired(refreshResult)) {
        notify.warning(t.vintedVerificationRequired);
        setShowConnectModal(true);
        return;
      }

      if (response.ok && refreshResult?.connected && refreshResult?.status === 'valid') {
        const statusResponse = await fetch('/api/vinted/status/', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const statusResult = await statusResponse.json().catch(() => null);

        if (isVintedVerificationRequired(statusResult)) {
          notify.warning(t.vintedVerificationRequired);
          setShowConnectModal(true);
          return;
        }

        if (statusResponse.ok && statusResult?.connected && statusResult?.status === 'valid') {
          setIsConnected(true);
          await onConnected?.({ verified: true });
          notify.success(t.vintedRefreshSuccess);
          return;
        }

        if (statusResponse.status === 401 || statusResponse.status === 403 || statusResult?.status === 'invalid') {
          notify.error(t.vintedRefreshInvalid);
          setShowConnectModal(true);
          return;
        }

        notify.error(t.vintedRefreshFailed);
        return;
      }

      if (response.status === 401 || response.status === 403) {
        notify.error(t.vintedRefreshInvalid);
        setShowConnectModal(true);
        return;
      }

      notify.error(t.vintedRefreshFailed);
    } catch (error) {
      console.error('Failed to refresh Vinted cookies:', error);
      notify.error(t.vintedRefreshFailed);
    } finally {
      setIsRefreshingVinted(false);
    }
  };

  // Get tooltip text based on status
  const getTooltipText = () => {
    switch (connectionStatus) {
      case 'connected':
        return tr('statusTooltipConnected', { platform: platformName });
      case 'not-connected':
        return t.statusTooltipNotConnected;
      case 'expired':
        return t.statusTooltipExpired;
      case 'invalid':
        return invalidReason || t.statusTooltipInvalid;
      case 'pending':
        return pendingMessage || t.integrationPendingTooltip;
      default:
        return '';
    }
  };

  // Require authentication
  if (!user) {
    return (
        <Card className="h-[168px] border border-border bg-card">
        <CardContent className="p-4 h-full flex items-center justify-center">
          <p className="text-sm text-destructive text-center">
            {tr('authRequiredMessage', { platform: platformName })}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="rounded-none border-0 bg-transparent shadow-none">
          <CardContent className="flex flex-col gap-3 p-4 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            {/* Top Row: Logo, Name, Status */}
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 sm:justify-start sm:gap-4">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="h-10 w-10 flex items-center justify-center flex-shrink-0">
                  <img
                    src={logoSrc}
                    alt={`${platformName} logo`}
                    className="h-6 max-w-10 object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-base text-foreground truncate">
                    {platformName}
                  </h3>
                  {needsAllegroConsent && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {language === 'pl'
                        ? 'Połącz ponownie, żeby pobrać cenniki dostaw i warunki zwrotów oraz reklamacji.'
                        : 'Reconnect to load shipping rates, returns and warranty policies.'}
                    </p>
                  )}
                  {connectedOlxAccounts.length > 0 && (
                    <ul className="mt-1 flex flex-wrap gap-1">
                      {connectedOlxAccounts.map(account => {
                        const needsReconnect = account.needs_reconnect || !account.connected || account.valid === false;
                        return (
                          <li key={account.country_code}>
                            <Badge className={needsReconnect ? 'bg-attention-surface text-attention' : 'bg-confirmed-surface text-confirmed'}>
                              {formatCountryLabel(account, language, 'OLX')} · {needsReconnect ? t.reconnectButton : t.statusConnected}
                            </Badge>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {canConnect && capabilitySet?.capabilities.publish?.available === false && (
                    <p className="mt-1 text-xs text-muted-foreground">{language === 'pl' ? 'Publikacja z FlipIt niedostępna' : 'Publishing from FlipIt unavailable'}</p>
                  )}
                  {!canConnect && capabilityReason && (
                    <p className="mt-1 text-xs text-attention" title={capabilityReason}>
                      {capabilityReason}
                    </p>
                  )}
                </div>
              </div>

              <Badge title={getTooltipText()} className={`gap-1.5 whitespace-normal ${config.bgClass} ${config.borderClass} ${config.colorClass}`}>
                <StatusIcon className="size-3.5 shrink-0" aria-hidden="true" />
                {connectionLabel}
              </Badge>
            </div>


            {/* Bottom Row: Actions */}
            <div className="flex items-center justify-between gap-2">
              {/* Primary Action */}
              {reviewVerification ? (
                <SecondaryAction size="sm" className="min-h-11 px-3 py-2 text-xs" onClick={handleConnect} disabled={!canConnect}>
                  {t.reviewVerificationButton}
                </SecondaryAction>
              ) : (isConnected && !requiresReconnect) || showVintedRefresh ? (
                showVintedRefresh ? (
                  <SecondaryAction
                    size="sm"
                    className="min-h-11 px-3 py-2 text-xs"
                    onClick={handleVintedRefresh}
                    disabled={!canConnect || isRefreshingVinted}
                  >
                    {isRefreshingVinted ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    )}
                    {t.vintedRefreshButton}
                  </SecondaryAction>
                ) : (
                  <SecondaryAction
                    size="sm"
                    className="min-h-11 px-3 py-2 text-xs"
                    onClick={() => navigate(getLocalizedPathForCurrentLanguage(`/platform-settings/${platform}`))}
                  >
                    <Settings className="w-3.5 h-3.5 mr-1.5" />
                    {t.settingsButton}
                  </SecondaryAction>
                )
              ) : (
                <SecondaryAction
                  size="sm"
                  className="min-h-11 px-3 py-2 text-xs text-foreground"
                  onClick={handleConnect}
                  disabled={!canConnect || (isConnectingOauth && OAUTH_PLATFORMS.includes(platform))}
                  title={!canConnect ? capabilityReason || capabilityCopy.unavailable : undefined}
                >
                  {isConnectingOauth && OAUTH_PLATFORMS.includes(platform) ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <LinkIcon className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  {isConnectingOauth && OAUTH_PLATFORMS.includes(platform)
                    ? t.connectingButton
                    : integrationPending
                      ? t.integrationPendingButton
                      : requiresReconnect ? t.reconnectButton : t.connectButton}
                </SecondaryAction>
              )}

              {/* Dropdown Menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <GhostIconButton
                    sizeVariant="lg"
                    className="border-control bg-input p-0 text-foreground hover:bg-muted hover:text-foreground"
                    aria-label={t.actionsMenu(platformName)}
                  >
                    <MoreVertical className="w-4 h-4" />
                  </GhostIconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="bg-popover border-border"
                >
                  {capabilitySet && (
                    <div className="border-b border-border px-2 py-2 text-xs text-muted-foreground">
                      {integrationMethodLabel(language, capabilitySet.integration_method)}
                      {maturityLabel && ` · ${maturityLabel}`}
                    </div>
                  )}
                  {isConnected ? (
                    <>
                      <DropdownMenuItem
                        className="min-h-11 text-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                        onClick={() => navigate(getLocalizedPathForCurrentLanguage(`/platform-settings/${platform}`))}
                      >
                        <Settings className="w-4 h-4 mr-2" />
                        {t.settingsButton}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="min-h-11 text-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                        onClick={handleConnect}
                        disabled={!canConnect || (isConnectingOauth && OAUTH_PLATFORMS.includes(platform))}
                      >
                        <LinkIcon className="w-4 h-4 mr-2" />
                        {platform === 'olx' ? t.connectOlxCountry : t.reconnectButton}
                      </DropdownMenuItem>
                      {platform !== 'olx' && (
                        <DropdownMenuItem
                          className="min-h-11 text-destructive hover:text-destructive hover:bg-error-surface cursor-pointer"
                          onClick={() => handleDisconnect()}
                        >
                          <LogOut className="w-4 h-4 mr-2" />
                          {t.disconnectButton}
                        </DropdownMenuItem>
                      )}
                      {platform === 'olx' && connectedOlxAccounts.length > 1 && (
                        <DropdownMenuItem
                          className="min-h-11 text-destructive hover:text-destructive hover:bg-error-surface cursor-pointer"
                          onClick={() => handleDisconnect()}
                        >
                          <LogOut className="w-4 h-4 mr-2" />
                          {t.disconnectAllOlxCountries}
                        </DropdownMenuItem>
                      )}
                      {platform === 'olx' && connectedOlxAccounts.length === 0 && (
                        <DropdownMenuItem
                          className="min-h-11 text-destructive hover:text-destructive hover:bg-error-surface cursor-pointer"
                          onClick={() => handleDisconnect()}
                        >
                          <LogOut className="w-4 h-4 mr-2" />
                          {t.disconnectOlxAccess}
                        </DropdownMenuItem>
                      )}
                      {platform === 'olx' && connectedOlxAccounts.map((account) => (
                        <DropdownMenuItem
                          key={`disconnect-olx-${account.country_code}`}
                          className="min-h-11 text-destructive hover:text-destructive hover:bg-error-surface cursor-pointer"
                          onClick={() => handleDisconnect(account.country_code)}
                        >
                          <LogOut className="w-4 h-4 mr-2" />
                          {t.disconnectOlxCountry(formatCountryLabel(account, language, 'OLX'))}
                        </DropdownMenuItem>
                      ))}
                    </>
                  ) : (
                    <DropdownMenuItem
                      className="min-h-11 text-clay hover:text-clay hover:bg-muted cursor-pointer"
                      onClick={handleConnect}
                      disabled={!canConnect || (isConnectingOauth && OAUTH_PLATFORMS.includes(platform))}
                    >
                      <LinkIcon className="w-4 h-4 mr-2" />
                      {integrationPending ? t.integrationPendingButton : t.connectButton}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardContent>
        </Card>

      {/* Connect Modal - Only for cookie-based platforms (Facebook, Vinted) */}
      {(platform === 'facebook' || platform === 'vinted') && (
        <ConnectPlatformModal
          platform={platform}
          platformName={platformName}
          isOpen={showConnectModal}
          verificationRequired={reviewVerification || verificationOnOpen}
          onClose={() => setShowConnectModal(false)}
          onSuccess={handleConnectionSuccess}
        />
      )}

      {platform === 'olx' && (
        <Dialog open={showOlxCountryDialog} onOpenChange={(open) => {
          if (isConnectingOauth) return;
          setShowOlxCountryDialog(open);
          if (!open) setSelectedOlxCountryCode(null);
        }}>
          <DialogContent className="max-h-[calc(100dvh-1rem)] overflow-y-auto border-border bg-card text-foreground max-sm:bottom-0 max-sm:top-auto max-sm:translate-y-0 max-sm:rounded-t-xl">
            <DialogHeader>
              <DialogTitle>{
                selectedOlxCountryLabel
                  ? reconnectingOlxCountry
                    ? (polish ? `Połącz ponownie OLX: ${selectedOlxCountryLabel}` : `Reconnect OLX: ${selectedOlxCountryLabel}`)
                    : (polish ? `Przejdź do OLX: ${selectedOlxCountryLabel}` : `Continue with OLX: ${selectedOlxCountryLabel}`)
                  : t.olxCountryDialogTitle
              }</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                {selectedOlxCountryLabel
                  ? (polish ? 'Potwierdź dostęp na stronie OLX. Po autoryzacji wrócisz do FlipIt.' : 'Authorize the connection on OLX. You’ll return to FlipIt afterwards.')
                  : t.olxCountryDialogDescription}
              </DialogDescription>
            </DialogHeader>
            {selectedOlxCountry ? (
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" className="min-h-11" disabled={isConnectingOauth} onClick={() => setSelectedOlxCountryCode(null)}>
                  {polish ? 'Zmień kraj' : 'Change country'}
                </Button>
                <Button type="button" className="min-h-11" disabled={isConnectingOauth} onClick={() => void handleOlxConnect(selectedOlxCountry.country_code)}>
                  {isConnectingOauth && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
                  {polish ? 'Przejdź do OLX' : 'Continue to OLX'}
                </Button>
              </div>
            ) : <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {olxCountryOptions.map((country) => {
                const account = connectedOlxAccounts.find(entry => entry.country_code === country.country_code);
                const connected = account?.connected && account.valid !== false && !account.needs_reconnect;
                const countryLabel = formatCountryLabel(country, language, 'OLX');
                return (
                  <SecondaryAction
                    key={country.country_code}
                    type="button"
                    className="justify-between px-3 py-2"
                    onClick={() => setSelectedOlxCountryCode(country.country_code)}
                    disabled={isConnectingOauth}
                  >
                    <span>
                      {account
                        ? `${t.reconnectButton}: ${countryLabel}`
                        : `${t.connectButton}: ${countryLabel}`}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {connected ? t.olxCountryConnected : account ? t.reconnectButton : country.currency || country.country_code}
                    </span>
                  </SecondaryAction>
                );
              })}
            </div>}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
};

export default ConnectAccountCard;
