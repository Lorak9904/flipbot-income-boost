import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import LoginWithGmail from '@/components/LoginWithGmail';
import FacebookLoginButton from '@/components/FacebookLoginButton';
import { SEOHead } from '@/components/SEOHead';
import { getTranslations, getCurrentLanguage, getLocalizedPathForLanguage } from '../components/language-utils';
import { loginTranslations } from './login-translations';
import { isSafeReturnPath } from '@/lib/listing-editor/navigation';
import { matchLocalizedRoute } from '@/lib/localized-routes';
import { CHECKOUT_CURRENCY_STORAGE_KEY, normalizeBillingCurrency } from '@/lib/billing-pricing';
import { AuthApiError } from '@/lib/legal-acceptance';

const LoginPage = () => {
  const t = getTranslations(loginTranslations);
  const language = getCurrentLanguage();
  const localized = useCallback(
    (path: string) => getLocalizedPathForLanguage(path, language),
    [language],
  );
  const navigate = useNavigate();
  const location = useLocation();
  const {
    loginWithEmail,
    registerWithEmail,
    isAuthenticated,
    isLoading: isAuthLoading,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [registerSuccess, setRegisterSuccess] = useState<string | null>(null);
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const registrationPassword = useRef<HTMLInputElement>(null);
  const returnTo = new URLSearchParams(location.search).get('returnTo');

  const getPostAuthRedirect = useCallback(() => {
    const checkoutPlan = sessionStorage.getItem('flipit_checkout_plan');
    const checkoutBilling = sessionStorage.getItem('flipit_checkout_billing') || 'monthly';
    if (checkoutPlan) {
      const currency = normalizeBillingCurrency(sessionStorage.getItem(CHECKOUT_CURRENCY_STORAGE_KEY)) || 'pln';
      const params = new URLSearchParams({ checkout: '1', plan: checkoutPlan, billing: checkoutBilling, currency });
      return localized(`/pricing?${params}`);
    }
    if (
      isSafeReturnPath(returnTo) &&
      matchLocalizedRoute(returnTo.split(/[?#]/, 1)[0])?.key !== 'login' &&
      !returnTo.startsWith('/logout')
    ) {
      return returnTo;
    }
    return localized('/user/items');
  }, [localized, returnTo]);

  // Registration password validation (matches backend)
  const validatePassword = (password: string, name: string, email: string) => {
    const errors: string[] = [];
    if (password.length < 8) errors.push(t.passwordMinLength);
    if (name && password.toLowerCase().includes(name.toLowerCase())) errors.push(t.passwordSimilarName);
    const emailPart = email.split('@')[0];
    if (emailPart && password.toLowerCase().includes(emailPart.toLowerCase())) errors.push(t.passwordSimilarEmail);
    const COMMON_PASSWORDS = [
      'password',
      '123456',
      '12345678',
      'qwerty',
      'abc123',
      '111111',
      '123456789',
      '12345',
      '123123',
      '000000',
    ];
    if (COMMON_PASSWORDS.includes(password.toLowerCase())) errors.push(t.passwordTooCommon);
    if (/^\d+$/.test(password)) errors.push(t.passwordNumericOnly);
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await loginWithEmail(email, password);
      navigate(getPostAuthRedirect(), { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.loginFailed);
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRegisterSuccess(null);
    setPasswordErrors([]);
    const errors = validatePassword(password, name, email);
    if (!email || !name || !password) {
      setError(t.allFieldsRequired);
      return;
    }
    if (errors.length > 0) {
      setPasswordErrors(errors);
      registrationPassword.current?.focus();
      return;
    }
    setLoading(true);
    try {
      await registerWithEmail(email, password, name);
      setRegisterSuccess(t.registrationSuccess);
      setIsSignUp(false);
      setEmail('');
      setPassword('');
      setName('');
    } catch (err: unknown) {
      setError(getRegistrationErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const getRegistrationErrorMessage = (err: unknown) => {
    if (err instanceof AuthApiError) {
      if (err.code === 'legal_acceptance_required') return t.legalAcceptanceRequired;
      if (err.code === 'legal_version_outdated') return t.legalVersionOutdated;
      if (err.code === 'google_login_failed') return t.googleLoginFailed;
    }
    return t.registrationFailed;
  };

  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      navigate(getPostAuthRedirect(), { replace: true });
    }
  }, [isAuthLoading, isAuthenticated, navigate, getPostAuthRedirect]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const plan = params.get('plan');
    const billing = params.get('billing');
    if (plan) {
      sessionStorage.setItem('flipit_checkout_plan', plan);
      if (billing) {
        sessionStorage.setItem('flipit_checkout_billing', billing);
      }
    }
    if (params.get('register') === '1') {
      setIsSignUp(true);
    } else {
      setIsSignUp(false);
    }
  }, [location.search]);

  const registrationNotice = (
    <p id="registration-legal-copy" className="text-sm leading-5 text-muted-foreground">
      {isSignUp ? t.registrationTermsIntro : t.socialRegistrationTermsIntro}{' '}
      <Link to={localized('/terms')} target="_blank" rel="noopener" className="text-clay underline underline-offset-2">
        {t.termsLink}
      </Link>. {t.registrationPrivacyIntro}{' '}
      <Link to={localized('/privacy')} target="_blank" rel="noopener" className="text-clay underline underline-offset-2">
        {t.privacyLink}
      </Link>.
    </p>
  );

  return (
    <div className="bg-background px-[18px] py-[30px] text-foreground max-[360px]:px-4 sm:px-6 sm:py-[54px]">
      <SEOHead
        title={language === 'pl' ? 'Logowanie do FlipIt' : 'Log in to FlipIt'}
        description={language === 'pl' ? 'Zaloguj się do FlipIt, aby przygotowywać, sprawdzać i publikować ogłoszenia na połączonych platformach.' : 'Log in to FlipIt to prepare, review, and publish listings for your connected marketplaces.'}
        language={language}
        robots="noindex, nofollow"
      />
      <section aria-labelledby="auth-title" className="mx-auto w-full max-w-[440px] rounded-[14px] border border-border bg-card p-[22px] max-[360px]:p-4 sm:p-8">
        <header className="mb-5 space-y-1">
          <h1 id="auth-title" className="text-[30px] font-bold leading-9 tracking-tight sm:text-[32px] sm:leading-10">
            {registerSuccess
              ? (language === 'pl' ? 'Konto utworzone' : 'Account created')
              : isSignUp
                ? t.createAccount
                : (language === 'pl' ? 'Zaloguj się' : 'Sign in')}
          </h1>
          {!registerSuccess && (
            <p className="text-sm leading-6 text-muted-foreground">
              {isSignUp
                ? (language === 'pl' ? 'Przygotuj pierwsze ogłoszenie z FlipIt.' : 'Prepare your first listing with FlipIt.')
                : (language === 'pl' ? 'Otwórz swój panel sprzedaży.' : 'Open your seller workspace.')}
            </p>
          )}
        </header>

        {error && (
          <p role="alert" className="mb-4 rounded-lg border border-destructive/30 bg-error-surface p-3 text-sm text-destructive">
            {error}
          </p>
        )}
        {registerSuccess ? (
          <div className="space-y-4">
            <p role="alert" className="text-sm leading-6 text-muted-foreground">{registerSuccess}</p>
            <Button type="button" className="h-11 w-full rounded-lg" onClick={() => setRegisterSuccess(null)}>
              {t.backToSignIn}
            </Button>
          </div>
        ) : isSignUp ? (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label htmlFor="register-name" className="mb-1 block text-sm font-medium">
                {t.nameLabel}
              </label>
              <Input
                id="register-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="name"
                placeholder={t.namePlaceholder}
                className="rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="register-email" className="mb-1 block text-sm font-medium">
                {t.emailLabel}
              </label>
              <Input
                id="register-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder={t.emailPlaceholder}
                className="rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="register-password" className="mb-1 block text-sm font-medium">
                {t.passwordLabel}
              </label>
              <Input
                ref={registrationPassword}
                id="register-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                aria-invalid={passwordErrors.length > 0}
                aria-describedby={passwordErrors.length ? 'register-password-errors' : undefined}
                placeholder={t.passwordPlaceholder}
                className="rounded-lg"
              />
            </div>
            {passwordErrors.length > 0 && (
              <ul id="register-password-errors" role="alert" className="text-sm text-destructive">
                {passwordErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}
            {registrationNotice}
            <div>
              <Button className="h-11 w-full rounded-lg"
                type="submit"
                disabled={loading}
                aria-describedby="registration-legal-copy"
              >
                {loading ? t.creatingAccountButton : t.createAccountButton}
              </Button>
            </div>

            <div className="my-4 flex items-center">
              <hr className="flex-1 border-t border-border" />
              <span className="px-6 text-xs text-muted-foreground">{t.orDivider}</span>
              <hr className="flex-1 border-t border-border" />
            </div>
            <div className="grid gap-3">
              <LoginWithGmail
                signupMode
                onAuthError={(authError) => setError(getRegistrationErrorMessage(authError))}
              />
              <FacebookLoginButton mode="register" />
            </div>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                className="inline-flex min-h-11 items-center text-clay underline underline-offset-4"
                onClick={() => { setError(null); setIsSignUp(false); }}
              >
                {t.backToSignIn}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="grid gap-3">
              {registrationNotice}
              <LoginWithGmail onAuthError={(err) => setError(getRegistrationErrorMessage(err))} />
              <FacebookLoginButton />
            </div>
            <div className="my-4 flex items-center">
              <hr className="flex-1 border-t border-border" />
              <span className="px-6 text-xs text-muted-foreground">{t.orDivider}</span>
              <hr className="flex-1 border-t border-border" />
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className="mb-1 block text-sm font-medium">
                  {t.emailLabel}
                </label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder={t.emailPlaceholder}
                  className="rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-1 block text-sm font-medium">
                  {t.passwordLabel}
                </label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder={t.passwordPlaceholder}
                  className="rounded-lg"
                />
              </div>

              <Link to={localized('/forgot-password')} className="inline-flex min-h-11 items-center text-sm text-clay underline underline-offset-4">
                {t.forgotPassword}
              </Link>
              <Button type="submit" className="h-11 w-full rounded-lg" disabled={loading}>
                {loading ? t.signingInButton : t.signInButton}
              </Button>
            </form>
            <button
              type="button"
              className="mt-2 inline-flex min-h-11 items-center text-sm text-clay underline underline-offset-4"
              onClick={() => { setError(null); setIsSignUp(true); }}
            >
              {t.createAccountLink}
            </button>
          </>
        )}
      </section>
    </div>
  );
};

export default LoginPage;
