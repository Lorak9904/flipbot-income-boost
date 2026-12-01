import { GoogleLogin } from "@react-oauth/google";
import { useLayoutEffect, useRef, useState } from "react";
import axios from "axios";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { socialLoginButton, socialLoginFrame, socialLoginIconFrame } from "./social-login-styles";
import {
  CHECKOUT_CURRENCY_STORAGE_KEY,
  normalizeBillingCurrency,
} from "@/lib/billing-pricing";
import { getCurrentLanguage, getLocalizedPathForLanguage } from "./language-utils";
import {
  AuthApiError,
  buildGoogleLoginPayload,
  getAuthErrorCode,
} from '@/lib/legal-acceptance';

type LoginWithGmailProps = {
  signupMode?: boolean;
  legalAccepted?: boolean;
  onAuthError?: (error: unknown) => void;
};

export default function LoginWithGmail({
  signupMode = false,
  legalAccepted = false,
  onAuthError,
}: LoginWithGmailProps) {
  const { setUserAndTokens } = useAuth();
  const navigate = useNavigate();
  const language = getCurrentLanguage();
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={frame} className={socialLoginFrame}>
      {signupMode && !legalAccepted ? (
        <button
          type="button"
          disabled
          className={socialLoginButton}
        >
          <span className={socialLoginIconFrame} aria-hidden="true">
            <img src="/platform-logos/google-g.png" alt="" width="18" height="18" />
          </span>
          <span className="flex-1">{language === 'pl' ? 'Zarejestruj się przez Google' : 'Sign up with Google'}</span>
        </button>
      ) : width > 0 && (
        <GoogleLogin
          theme="filled_black"
          size="large"
          text={signupMode ? "signup_with" : "signin_with"}
          shape="pill"
          logo_alignment="left"
          width={width}
          onSuccess={async (credentialResponse) => {
            const credential = credentialResponse.credential;
            if (!credential) return;

            try {
              const response = await axios.post(
                `/api/auth/login/google/`,
                buildGoogleLoginPayload(credential, signupMode),
              );

              const { token, refresh_token, userData } = response.data;
              setUserAndTokens(userData, token, refresh_token);
              const checkoutPlan = sessionStorage.getItem('flipit_checkout_plan');
              const checkoutBilling = sessionStorage.getItem('flipit_checkout_billing') || 'monthly';
              const checkoutCurrency = normalizeBillingCurrency(
                sessionStorage.getItem(CHECKOUT_CURRENCY_STORAGE_KEY)
              ) || 'pln';
              if (checkoutPlan) {
                navigate(
                  getLocalizedPathForLanguage(
                    `/pricing?checkout=1&plan=${checkoutPlan}&billing=${checkoutBilling}&currency=${checkoutCurrency}`,
                    getCurrentLanguage(),
                  ),
                );
              } else {
                navigate(getLocalizedPathForLanguage('/', getCurrentLanguage()));
              }
              window.location.reload();
            } catch (err) {
              const payload = axios.isAxiosError(err) ? err.response?.data : null;
              const code = getAuthErrorCode(payload);
              onAuthError?.(new AuthApiError(code || 'google_login_failed'));
            }
          }}
          onError={() => onAuthError?.(new AuthApiError('google_login_failed'))}
        />
      )}
    </div>
  );
}
