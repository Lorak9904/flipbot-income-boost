import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getCurrentLanguage } from './language-utils';
import { currentLegalAcceptance } from '@/lib/legal-acceptance';
import { PLATFORM_LOGOS } from '@/lib/platform-logos';
import { loadFacebookLogin, type FacebookSDK } from '@/lib/facebook-login';
import { socialLoginButton, socialLoginFrame, socialLoginIconFrame } from './social-login-styles';

type Props = { mode?: 'login' | 'register' | 'link'; legalAccepted?: boolean };

export default function FacebookLoginButton({ mode = 'login', legalAccepted = false }: Props) {
  const { setUserAndTokens } = useAuth();
  const [available, setAvailable] = useState(false);
  const [sdk, setSdk] = useState<FacebookSDK>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const pl = getCurrentLanguage() === 'pl';
  const unavailable = pl ? 'Logowanie przez Facebook jest niedostępne. Spróbuj ponownie później.' : 'Facebook sign-in is unavailable. Try again later.';
  useEffect(() => {
    let active = true;
    async function configure() {
      const preview = new URLSearchParams(window.location.search).get('facebook_preview') === '1';
      const response = await fetch('/api/auth/facebook/config/' + (preview ? '?preview=1' : ''));
      if (!response.ok || !active) return;
      const { app_id, version } = await response.json();
      if (!app_id || !active) return;
      setAvailable(true);
      const fb = await loadFacebookLogin(app_id, version);
      if (active) setSdk(fb);
    }
    configure().catch(() => { if (active) setMessage(unavailable); });
    return () => { active = false; };
  }, [unavailable]);

  if (!available) return null;
  const link = mode === 'link';
  const label = link ? (pl ? 'Połącz konto Facebook' : 'Link Facebook account')
                     : mode === 'register' ? (pl ? 'Zarejestruj się przez Facebook' : 'Sign up with Facebook')
                     : (pl ? 'Zaloguj się przez Facebook' : 'Sign in with Facebook');
  async function complete(accessToken?: string) {
    try {
      if (!accessToken) {
        setMessage(pl ? 'Logowanie przez Facebook nie zostało ukończone. Możesz spróbować ponownie.'
                      : 'Facebook sign-in did not finish. You can try again.');
        return;
      }
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (link) headers.Authorization = 'Bearer ' + (localStorage.getItem('flipit_token') || '');
      const response = await fetch(link ? '/api/auth/facebook/link/' : '/api/auth/login/facebook/', {
        method: 'POST', headers,
        body: JSON.stringify({ access_token: accessToken, ...(mode === 'register' && legalAccepted
          ? { legal_acceptance: currentLegalAcceptance() } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) {
        const messages: Record<string, string> = {
          facebook_link_required: pl ? 'Zaloguj się dotychczasową metodą, a następnie połącz Facebooka w ustawieniach.' : 'Sign in your usual way, then link Facebook in Settings.',
          facebook_link_conflict: pl ? 'To połączenie z Facebookiem jest już zajęte.' : 'This Facebook account or FlipIt account already has a different link.',
          facebook_email_required: pl ? 'Udostępnij adres e-mail lub użyj innej metody rejestracji.' : 'Share your email with FlipIt or use another sign-up method.',
          legal_acceptance_required: pl ? 'Przejdź do rejestracji i zaakceptuj warunki.' : 'Choose Create account and accept the terms first.',
          legal_version_outdated: pl ? 'Odśwież stronę i sprawdź aktualne warunki.' : 'Refresh the page and review the current terms.',
        };
        setMessage(messages[data.code] || unavailable);
      } else if (link) {
        setMessage(pl ? 'Konto Facebook zostało połączone.' : 'Facebook account linked.');
      } else {
        setUserAndTokens(data.userData, data.token, data.refresh_token);
      }
    } catch { setMessage(unavailable); }
    finally { setBusy(false); }
  }
  return <div className={`${socialLoginFrame} text-center ${link ? 'mt-3' : ''}`}>
    <button type="button" disabled={!sdk || busy || (mode === 'register' && !legalAccepted)}
      className={socialLoginButton}
      onClick={() => {
        if (!sdk) return;
        setMessage(''); setBusy(true);
        try { sdk.login(response => { void complete(response.authResponse?.accessToken); }, { scope: 'public_profile,email' }); }
        catch { setMessage(unavailable); setBusy(false); }
      }}>
      <span className={socialLoginIconFrame} aria-hidden="true">
        <img src={PLATFORM_LOGOS.facebook} alt="" width="20" height="20" />
      </span>
      <span className="flex-1">{label}</span>
    </button>
    {message && <p role="status" className="mt-2 text-sm">{message}</p>}
  </div>;
}
