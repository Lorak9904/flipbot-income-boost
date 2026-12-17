import { GoogleLogin } from "@react-oauth/google";
import { useLayoutEffect, useRef, useState } from "react";
import axios from "axios";
import { useAuth } from "@/contexts/AuthContext";
import { socialLoginFrame } from "./social-login-styles";
import { captureRegistration } from "@/lib/analytics/activation";
import {
  AuthApiError,
  buildGoogleLoginPayload,
  getAuthErrorCode,
} from '@/lib/legal-acceptance';

type LoginWithGmailProps = {
  signupMode?: boolean;
  onAuthError?: (error: unknown) => void;
};

export default function LoginWithGmail({
  signupMode = false,
  onAuthError,
}: LoginWithGmailProps) {
  const { setUserAndTokens } = useAuth();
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
      {width > 0 && (
        <GoogleLogin
          theme="outline"
          size="large"
          text={signupMode ? "signup_with" : "signin_with"}
          shape="rectangular"
          logo_alignment="left"
          width={width}
          onSuccess={async (credentialResponse) => {
            const credential = credentialResponse.credential;
            if (!credential) return;

            try {
              const response = await axios.post(
                `/api/auth/login/google/`,
                buildGoogleLoginPayload(credential),
              );

              const { token, refresh_token, userData } = response.data;
              setUserAndTokens(userData, token, refresh_token);
              captureRegistration('google', response.data.created);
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
