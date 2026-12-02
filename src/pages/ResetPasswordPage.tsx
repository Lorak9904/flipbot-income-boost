import { useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SEOHead } from '@/components/SEOHead';
import { getCurrentLanguage, getLocalizedPathForLanguage, getTranslations } from '../components/language-utils';
import { resetPasswordTranslations } from './reset-password-translations';

const ResetPasswordPage = () => {
  const t = getTranslations(resetPasswordTranslations);
  const language = getCurrentLanguage();
  const localized = (path: string) => getLocalizedPathForLanguage(path, language);
  const location = useLocation();
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const token = (searchParams.get('token') || '').trim();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const confirmInput = useRef<HTMLInputElement>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!token) {
      setError(t.tokenMissing);
      return;
    }
    if (password !== confirm) {
      setError(t.passwordMismatch);
      confirmInput.current?.focus();
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/reset-password/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        const detail = payload?.detail;
        const message = Array.isArray(detail) ? detail.join(' ') : detail;
        setError(message || t.errorGeneric);
      } else {
        setSuccess(true);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-background px-[18px] py-[30px] text-foreground max-[360px]:px-4 sm:px-6 sm:py-[54px]">
      <SEOHead
        title={language === 'pl' ? 'Ustaw nowe hasło FlipIt' : 'Set a new FlipIt password'}
        description={language === 'pl' ? 'Ustaw nowe hasło do swojego konta FlipIt.' : 'Set a new password for your FlipIt account.'}
        language={language}
        robots="noindex, nofollow"
      />
      <section aria-labelledby="auth-title" className="mx-auto w-full max-w-[440px] rounded-[14px] border border-border bg-card p-[22px] max-[360px]:p-4 sm:p-8">
        <header className="mb-5 space-y-1" role={success ? 'alert' : undefined}>
          <h1 id="auth-title" className="text-[30px] font-bold leading-9 tracking-tight sm:text-[32px] sm:leading-10">
            {success ? t.successTitle : t.formTitle}
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">{success ? t.successMessage : t.heroDescription}</p>
        </header>

        {error && (
          <p id="reset-password-error" role="alert" className="mb-4 rounded-lg border border-destructive/30 bg-error-surface p-3 text-sm text-destructive">
            {error}
          </p>
        )}
        {success ? (
          <div className="space-y-4">
            <Button asChild className="h-11 w-full rounded-lg">
              <Link to={localized('/login')}>{t.backToLogin}</Link>
            </Button>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="reset-password" className="mb-1 block text-sm font-medium">
                  {t.passwordLabel}
                </label>
                <Input
                  id="reset-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  placeholder={t.passwordPlaceholder}
                  className="rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="reset-confirm" className="mb-1 block text-sm font-medium">
                  {t.confirmLabel}
                </label>
                <Input
                  ref={confirmInput}
                  id="reset-confirm"
                  aria-invalid={error === t.passwordMismatch}
                  aria-describedby={error === t.passwordMismatch ? 'reset-password-error' : undefined}
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  autoComplete="new-password"
                  placeholder={t.confirmPlaceholder}
                  className="rounded-lg"
                />
              </div>

              <div>
                <Button className="h-11 w-full rounded-lg" type="submit" disabled={loading}>
                  {loading ? t.submittingButton : t.submitButton}
                </Button>
              </div>
            </form>

            <div className="mt-6 text-center text-xs text-muted-foreground">
              <Link to={localized('/login')} className="inline-flex min-h-11 items-center text-clay underline underline-offset-4">
                {t.backToLogin}
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export default ResetPasswordPage;
