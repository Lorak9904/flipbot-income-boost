import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Loader2, Copy, Info, Clipboard, ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { notify } from '@/lib/notifications';
import { getTranslations } from '@/components/language-utils';
import { connectCardTranslations } from './connect-card-translations';
import { isVintedVerificationRequired } from '@/lib/vinted-publish-result';

interface ConnectPlatformModalProps {
  platform: 'facebook' | 'vinted';  // Only cookie-based platforms use this modal.
  platformName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  verificationRequired?: boolean;
}

const platformConfig = {
  facebook: {
    showDtsg: true,
    howToConnectVideoId: null as string | null,
  },
  vinted: {
    showDtsg: false,
    howToConnectVideoId: 'GxClZgY53_k',
  },
};

const YouTubeEmbed = ({ videoId, title }: { videoId: string; title: string }) => (
  <div className="relative w-full pt-[56.25%] mb-4 overflow-hidden rounded-lg">
    <iframe
      className="absolute top-0 left-0 w-full h-full rounded-lg"
      src={`https://www.youtube.com/embed/${videoId}?rel=0`}
      title={title}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    />
  </div>
);

export const ConnectPlatformModal = ({
  platform,
  platformName,
  isOpen,
  onClose,
  onSuccess,
  verificationRequired = false,
}: ConnectPlatformModalProps) => {
  const [status, setStatus] = useState<'idle' | 'connecting'>('idle');
  const [manualCookies, setManualCookies] = useState('');
  const [manualDtsg, setManualDtsg] = useState('');
  const [showCookieInstructions, setShowCookieInstructions] = useState(false);
  const [showDtsgInstructions, setShowDtsgInstructions] = useState(false);
  const [verificationDetected, setVerificationDetected] = useState(false);
  const reduceMotion = useReducedMotion();
  const t = getTranslations(connectCardTranslations);
  const showVerification = platform === 'vinted' && (verificationRequired || verificationDetected);

  const tr = (key: string, replacements?: Record<string, string>) => {
    let text = t[key] || key;
    if (replacements) {
      Object.entries(replacements).forEach(([placeholder, value]) => {
        text = text.replace(`{${placeholder}}`, value);
      });
    }
    return text;
  };

  const config = platformConfig[platform];

  // Safety check: OAuth-backed platforms use account cards, not this manual cookie modal.
  if (!config) {
    console.error(`Platform '${platform}' should use OAuth, not manual connection modal`);
    onClose();
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('connecting');
    try {
      const token = localStorage.getItem('flipit_token');
      const response = await fetch('/api/manual-connect/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          platform,
          cookies: manualCookies,
          dtsg: manualDtsg,
          duration: '7d',
        }),
      });
      if (!response.ok) {
        let errorMsg = t.toastManualConnectedError;
        let errorData: unknown = null;
        try {
          errorData = await response.json();
          if (
            typeof errorData === 'object' &&
            errorData !== null &&
            'detail' in errorData &&
            typeof errorData.detail === 'string'
          ) {
            errorMsg = errorData.detail;
          }
        } catch {
          // Keep the default message when the response body is not JSON.
        }
        if (platform === 'vinted' && isVintedVerificationRequired(errorData)) {
          setVerificationDetected(true);
          notify.warning(t.vintedVerificationRequired, {
            description: errorMsg,
          });
          return;
        }
        throw new Error(errorMsg);
      }
      notify.success(tr('toastManualConnectedSuccess', { platform: platformName }));
      setManualCookies('');
      setManualDtsg('');
      setVerificationDetected(false);
      onSuccess();
      onClose();
    } catch (error: unknown) {
      notify.error(error instanceof Error ? error.message : t.toastManualConnectedError);
    } finally {
      setStatus('idle');
    }
  };

  const handleClose = () => {
    if (status === 'connecting') return;
    setManualCookies('');
    setManualDtsg('');
    setShowCookieInstructions(false);
    setShowDtsgInstructions(false);
    setVerificationDetected(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="bg-card border-border text-foreground max-w-xl max-h-[calc(100dvh-1rem)] overflow-y-auto max-sm:bottom-0 max-sm:top-auto max-sm:translate-y-0 max-sm:rounded-t-xl">
        <DialogHeader>
          <DialogTitle className="text-xl text-foreground">
            {showVerification ? t.verifyVintedTitle : tr('manualConnectTitle', { platform: platformName })}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {showVerification ? t.vintedVerificationRequired : tr('manualConnectDescription', { platform: platformName })}
          </DialogDescription>
        </DialogHeader>

        {showVerification && (
          <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              <li>{t.verifyVintedOpenStep}</li>
              <li>{t.verifyVintedReturnStep}</li>
            </ol>
            <Button asChild size="sm" variant="outline" className="min-h-11">
              <a href="https://www.vinted.pl/" target="_blank" rel="noopener noreferrer">{t.verifyVintedOpen}</a>
            </Button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6 mt-2">
          {/* Cookie Instructions Toggle */}
          <div className="overflow-hidden">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowCookieInstructions(!showCookieInstructions)}
              className="flex items-center text-clay hover:text-clay hover:bg-muted transition-all duration-200 w-full justify-between px-4 py-3 rounded-lg border border-transparent hover:border-clay"
            >
              <span className="flex items-center gap-2 flex-1 min-w-0">
                <Info className="h-5 w-5 flex-shrink-0" />
                <span className="font-medium text-left break-words">
                  {tr('cookieInstructionsToggle', { platform: platformName })}
                </span>
              </span>
              <motion.div
                animate={{ rotate: showCookieInstructions ? 90 : 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.16 }}
              >
                <ArrowRight className="h-4 w-4" />
              </motion.div>
            </Button>

            {showCookieInstructions && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.16 }}
                className="mt-3 overflow-hidden"
              >
                <div className=" p-4 rounded-xl bg-background border border-border shadow-none overflow-hidden">
                  <h4 className="text-base font-semibold mb-4 text-clay break-words">
                    {tr('cookieInstructionsTitle', { platform: platformName })}
                  </h4>

                  {config.howToConnectVideoId && (
                    <YouTubeEmbed
                      videoId={config.howToConnectVideoId}
                      title={t.videoTutorialTitle}
                    />
                  )}

                  <div className="space-y-3 text-left overflow-hidden">
                    <div className="flex gap-3 overflow-hidden">
                      <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                        1
                      </div>
                      <div className="flex-1 min-w-0 overflow-hidden">
                        <p className="text-foreground text-sm break-words whitespace-normal">
                          <b>
                            {t.cookieStep1.split('{extensionLink}')[0]}
                            <a
                              href="https://chrome.google.com/webstore/detail/cookie-editor/hlkenndednhfkekhgcdicdfddnkalmdm"
                              target="_blank"
                              rel="noreferrer"
                              className="underline text-blue-400"
                            >
                              {t.cookieExtensionText}
                            </a>
                            {t.cookieStep1.split('{extensionLink}')[1]}
                          </b>
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-3 overflow-hidden">
                      <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                        2
                      </div>
                      <div className="flex-1 min-w-0 overflow-hidden">
                        <p className="text-foreground text-sm break-words whitespace-normal">
                          {tr('cookieStep2', { platform: platformName })}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-3 overflow-hidden">
                      <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                        3
                      </div>
                      <div className="flex-1 min-w-0 overflow-hidden">
                        <p className="text-foreground text-sm break-words whitespace-normal">
                          {tr('cookieStep3', {
                            platform: platformName,
                            exportBtn: t.cookieStep3Export,
                            exportFormat: t.cookieStep3Format,
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-3 overflow-hidden">
                      <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                        4
                      </div>
                      <div className="flex-1 min-w-0 overflow-hidden">
                        <p className="text-foreground text-sm break-words whitespace-normal">
                          {t.cookieStep4}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          {/* Cookies Input */}
          <div className="relative space-y-2">
            <Label htmlFor={`${platform}-session-cookies`}>{t.sessionCookiesLabel}</Label>
            <Textarea
              id={`${platform}-session-cookies`}
              rows={4}
              placeholder={
                platform === 'facebook'
                  ? t.facebookCookiePlaceholder
                  : t.vintedCookiePlaceholder
              }
              value={manualCookies}
              onChange={(e) => setManualCookies(e.target.value)}
              required
              autoComplete="off"
              spellCheck={false}
              className="resize-none pr-10 text-foreground"
            />
            <Clipboard className="absolute right-3 top-8 text-muted-foreground h-5 w-5 pointer-events-none" aria-hidden="true" />
          </div>

          {/* DTSG Section (Facebook only) */}
          {config.showDtsg && (
            <>
              <div className="overflow-hidden">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowDtsgInstructions(!showDtsgInstructions)}
                  className="flex items-center text-clay hover:text-clay hover:bg-muted transition-all duration-200 w-full justify-between px-4 py-3 rounded-lg border border-transparent hover:border-clay"
                >
                  <span className="flex items-center gap-2 flex-1 min-w-0">
                    <Info className="h-5 w-5 flex-shrink-0" />
                    <span className="font-medium text-left break-words">
                      {t.dtsgInstructionsToggle}
                    </span>
                  </span>
                  <motion.div
                    animate={{ rotate: showDtsgInstructions ? 90 : 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.16 }}
                  >
                    <ArrowRight className="h-4 w-4" />
                  </motion.div>
                </Button>

                {showDtsgInstructions && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.16 }}
                    className="mt-3 overflow-hidden"
                  >
                    <div className=" p-5 rounded-xl bg-background border border-border shadow-none overflow-hidden">
                      <h4 className="text-base font-semibold mb-4 text-clay break-words">
                        {t.dtsgInstructionsTitle}
                      </h4>
                      <div className="space-y-3 text-left overflow-hidden">
                        <div className="flex gap-3 overflow-hidden">
                          <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                            1
                          </div>
                          <div className="flex-1 min-w-0 overflow-hidden">
                            <p className="text-foreground text-sm break-words whitespace-normal">
                              {t.dtsgStep1}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-3 overflow-hidden">
                          <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                            2
                          </div>
                          <div className="flex-1 min-w-0 overflow-hidden">
                            <p className="text-foreground text-sm break-words whitespace-normal w-full mb-1">
                              {t.dtsgStep2.split('{keys}')[0]}
                            </p>
                            <div className="flex items-center gap-2 flex-wrap">
                              <kbd className="px-2 py-1 bg-card rounded text-xs text-foreground border border-control shadow">
                                {navigator.platform.includes('Mac')
                                  ? '⌘ + Option + J'
                                  : 'F12 or Ctrl + Shift + J'}
                              </kbd>
                              <span className="text-sm text-foreground">
                                {t.dtsgStep2Alternative}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-3 overflow-hidden">
                          <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                            3
                          </div>
                          <div className="flex-1 min-w-0 overflow-hidden">
                            <p className="text-foreground text-sm break-words whitespace-normal">
                              {t.dtsgStep3}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-3 overflow-hidden">
                          <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                            4
                          </div>
                          <div className="flex-1 min-w-0 overflow-hidden">
                            <p className="text-foreground text-sm break-words whitespace-normal w-full mb-1">
                              {t.dtsgStep4}
                            </p>
                            <div className="flex flex-col bg-card p-2 rounded-md overflow-hidden">
                              <code className="text-clay font-mono text-xs break-words whitespace-pre-wrap">
                                require("DTSG").getToken()
                              </code>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(
                                    'require("DTSG").getToken()'
                                  );
                                  notify.success(t.dtsgCommandCopied);
                                }}
                                aria-label={t.copyDtsgCommand}
                                title={t.copyDtsgCommand}
                                className="mt-2 self-end text-clay hover:text-clay focus:outline-none"
                              >
                                <Copy className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-3 overflow-hidden">
                          <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                            5
                          </div>
                          <div className="flex-1 min-w-0 overflow-hidden">
                            <p className="text-foreground text-sm break-words whitespace-normal">
                              {t.dtsgStep5}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>

              <div className="relative">
                <Input
                  type="text"
                  placeholder={t.dtsgPlaceholder}
                  value={manualDtsg}
                  onChange={(e) => setManualDtsg(e.target.value)}
                  required={config.showDtsg}
                  className="text-foreground"
                />
              </div>
            </>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 flex-wrap pt-2">
            <Button
              type="submit"
              className="min-h-11 min-w-[120px] flex-1"
              disabled={status === 'connecting'}
            >
              {status === 'connecting' ? (
                <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin flex-shrink-0" aria-hidden="true" />
              ) : null}
              <span className="truncate">
                {showVerification ? t.verifyVintedUpdate : tr('manualConnectButton', { platform: platformName })}
              </span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={status === 'connecting'}
              className="min-h-11 min-w-[100px] flex-shrink-0"
            >
              {t.manualConnectCancel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ConnectPlatformModal;
