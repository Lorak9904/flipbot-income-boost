import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AuthButton } from '@/components/ui/button-presets';
import { useAuth } from '@/contexts/AuthContext';
import LoginWithGmail from '@/components/LoginWithGmail';
import FacebookLoginButton from '@/components/FacebookLoginButton';
import { SEOHead } from '@/components/SEOHead';
import { getTranslations, getCurrentLanguage, getLocalizedPathForLanguage } from '../components/language-utils';
import { loginTranslations } from './login-translations';
import { isSafeReturnPath } from '@/lib/listing-editor/navigation';
import { matchLocalizedRoute } from '@/lib/localized-routes';
import { AuthApiError } from '@/lib/legal-acceptance';

// Fade‑up motion reused across inputs / header
const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 1) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.15 * i, duration: 0.6, ease: 'easeOut' },
  }),
};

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
  const [legalAccepted, setLegalAccepted] = useState(false);
  const returnTo = new URLSearchParams(location.search).get('returnTo');

  const getPostAuthRedirect = useCallback(() => {
    const checkoutPlan = sessionStorage.getItem('flipit_checkout_plan');
    const checkoutBilling = sessionStorage.getItem('flipit_checkout_billing') || 'monthly';
    if (checkoutPlan) {
      return localized(`/pricing?checkout=1&plan=${checkoutPlan}&billing=${checkoutBilling}`);
    }
    if (
      isSafeReturnPath(returnTo) &&
      matchLocalizedRoute(returnTo.split(/[?#]/, 1)[0])?.key !== 'login' &&
      !returnTo.startsWith('/logout')
    ) {
      return returnTo;
    }
    return localized('/');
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
    if (!legalAccepted) {
      setError(t.legalAcceptanceRequired);
      return;
    }
    if (errors.length > 0) {
      setPasswordErrors(errors);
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
      // window.location.reload();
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
      setLegalAccepted(false);
    }
  }, [location.search]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-neutral-950 text-white">
      <SEOHead
        title={language === 'pl' ? 'Logowanie do FlipIt' : 'Log in to FlipIt'}
        description={language === 'pl' ? 'Zaloguj się do FlipIt, aby przygotowywać, sprawdzać i publikować ogłoszenia na połączonych platformach.' : 'Log in to FlipIt to prepare, review, and publish listings for your connected marketplaces.'}
        language={language}
        robots="noindex, nofollow"
      />
      <div className="pointer-events-none fixed inset-0 -z-20">
        <div className="absolute inset-0 bg-neutral-950" />
        <motion.div
          className="absolute inset-0"
          initial={{ opacity: 1 }}
          animate={{ opacity: [1, 0.7, 1] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          style={{ background: 'radial-gradient(circle at 20% 20%, rgba(236,72,153,.3) 0%, transparent 50%)' }}
        />
        <motion.div
          className="absolute inset-0"
          initial={{ opacity: 0.7 }}
          animate={{ opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          style={{ background: 'radial-gradient(circle at 80% 40%, rgba(6,182,212,.25) 0%, transparent 50%)' }}
        />
        <motion.div
          className="absolute inset-0"
          initial={{ opacity: 0.5 }}
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          style={{ background: 'radial-gradient(circle at 40% 80%, rgba(168,85,247,.2) 0%, transparent 50%)' }}
        />
        <motion.div
          className="absolute inset-0"
          initial={{ opacity: 0.3 }}
          animate={{ opacity: [0.3, 0.7, 0.3] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
          style={{ background: 'radial-gradient(circle at 90% 90%, rgba(236,72,153,.15) 0%, transparent 50%)' }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(135deg, rgba(6,182,212,.1) 0%, rgba(236,72,153,.1) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col items-center justify-center gap-8 px-3 py-16 sm:px-6 lg:flex-row lg:items-center lg:justify-center lg:gap-16">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          className="flex flex-col items-center text-center lg:items-start lg:text-left max-w-xl"
        >
          <span className="text-xs uppercase tracking-[0.4em] text-cyan-300">{t.pageAccess}</span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl md:text-5xl">
            {t.heroTitle}
          </h1>
          <p className="mt-4 text-neutral-300 max-w-lg">
            {t.heroDescription}
          </p>
        </motion.div>

        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          className="w-full max-w-md rounded-3xl border border-white/10 bg-neutral-900/60 px-3 py-8 sm:px-8 md:p-10 shadow-2xl shadow-fuchsia-500/10 backdrop-blur"
        >
          <motion.h2 variants={fadeUp} className="mb-8 text-center text-2xl md:text-3xl font-extrabold tracking-tight">
            {isSignUp ? (
              <>{t.createAccount.split(' ')[0]}&nbsp;<span className="text-cyan-400">{t.createAccount.split(' ')[1]}</span></>
            ) : (
              <>{t.welcomeBack.split(' ')[0]}&nbsp;<span className="text-cyan-400">{t.welcomeBack.split(' ')[1]}</span></>
            )}
          </motion.h2>

          {error && (
            <p role="alert" className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-400 ring-1 ring-red-400/50">
              {error}
            </p>
          )}
          {registerSuccess && (
            <p role="alert" className="mb-4 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-400 ring-1 ring-emerald-400/50">
              {registerSuccess}
            </p>
          )}

          {isSignUp ? (
            <form onSubmit={handleRegister} className="space-y-6">
              <motion.div variants={fadeUp} custom={2}>
                <label htmlFor="register-name" className="mb-1 block text-sm font-medium">
                  {t.nameLabel}
                </label>
                <input
                  id="register-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoComplete="name"
                  placeholder={t.namePlaceholder}
                  className="w-full rounded-lg bg-neutral-800/60 px-6 py-3 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </motion.div>
              <motion.div variants={fadeUp} custom={3}>
                <label htmlFor="register-email" className="mb-1 block text-sm font-medium">
                  {t.emailLabel}
                </label>
                <input
                  id="register-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder={t.emailPlaceholder}
                  className="w-full rounded-lg bg-neutral-800/60 px-6 py-3 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </motion.div>
              <motion.div variants={fadeUp} custom={4}>
                <label htmlFor="register-password" className="mb-1 block text-sm font-medium">
                  {t.passwordLabel}
                </label>
                <input
                  id="register-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  placeholder={t.passwordPlaceholder}
                  className="w-full rounded-lg bg-neutral-800/60 px-6 py-3 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </motion.div>
              {passwordErrors.length > 0 && (
                <ul className="mb-2 text-xs text-red-400">
                  {passwordErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
              <motion.label variants={fadeUp} custom={5} className="flex items-start gap-3 text-sm leading-5 text-neutral-300">
                <input
                  type="checkbox"
                  checked={legalAccepted}
                  onChange={(event) => setLegalAccepted(event.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-neutral-600 bg-neutral-800 accent-cyan-500"
                  aria-describedby="registration-legal-copy"
                />
                <span id="registration-legal-copy">
                  {language === 'pl' ? 'Akceptuję ' : 'I accept the '}
                  <Link to={localized('/terms')} target="_blank" className="text-cyan-300 underline underline-offset-2">
                    {t.termsLink}
                  </Link>
                  {language === 'pl' ? ' i potwierdzam zapoznanie się z ' : ' and acknowledge the '}
                  <Link to={localized('/privacy')} target="_blank" className="text-cyan-300 underline underline-offset-2">
                    {t.privacyLink}
                  </Link>
                  .
                </span>
              </motion.label>
              <motion.div variants={fadeUp} custom={5} className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  className="text-neutral-400 transition-colors hover:text-cyan-400"
                  onClick={() => setIsSignUp(false)}
                >
                  {t.backToSignIn}
                </button>
              </motion.div>
              <motion.div variants={fadeUp} custom={6}>
                <AuthButton
                  type="submit"
                  disabled={loading || !legalAccepted}
                >
                  {loading ? t.creatingAccountButton : t.createAccountButton}
                </AuthButton>
              </motion.div>

              <div className="my-8 flex items-center">
                <hr className="flex-1 border-t border-neutral-700" />
                <span className="px-6 text-xs text-neutral-400">{t.orDivider}</span>
                <hr className="flex-1 border-t border-neutral-700" />
              </div>
              <div className="grid gap-3">
                <LoginWithGmail
                  signupMode
                  legalAccepted={legalAccepted}
                  onAuthError={(authError) => setError(getRegistrationErrorMessage(authError))}
                />
                <FacebookLoginButton mode="register" legalAccepted={legalAccepted} />
              </div>
            </form>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="space-y-6">
                <motion.div variants={fadeUp} custom={2}>
                  <label htmlFor="email" className="mb-1 block text-sm font-medium">
                    {t.emailLabel}
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder={t.emailPlaceholder}
                    className="w-full rounded-lg bg-neutral-800/60 px-6 py-3 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </motion.div>

                <motion.div variants={fadeUp} custom={3}>
                  <label htmlFor="password" className="mb-1 block text-sm font-medium">
                    {t.passwordLabel}
                  </label>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder={t.passwordPlaceholder}
                    className="w-full rounded-lg bg-neutral-800/60 px-6 py-3 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </motion.div>

                <motion.div variants={fadeUp} custom={4} className="flex items-center justify-between text-xs">
                  <Link to={localized('/forgot-password')} className="text-neutral-400 transition-colors hover:text-cyan-400">
                    {t.forgotPassword}
                  </Link>
                  <button
                    type="button"
                    className="text-neutral-400 transition-colors hover:text-cyan-400"
                    onClick={() => setIsSignUp(true)}
                  >
                    {t.createAccountLink}
                  </button>
                </motion.div>

                <motion.div variants={fadeUp} custom={5}>
                  <AuthButton
                    type="submit"
                    disabled={loading}
                  >
                    {loading ? t.signingInButton : t.signInButton}
                  </AuthButton>
                </motion.div>
              </form>
              <div className="my-8 flex items-center">
                <hr className="flex-1 border-t border-neutral-700" />
                <span className="px-6 text-xs text-neutral-400">{t.orDivider}</span>
                <hr className="flex-1 border-t border-neutral-700" />
              </div>
              <div className="grid gap-3">
                <LoginWithGmail />
                <FacebookLoginButton />
              </div>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default LoginPage;

