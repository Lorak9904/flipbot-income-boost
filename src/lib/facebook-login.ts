type FacebookSDK = {
  init(options: { appId: string; version: string; xfbml: boolean; cookie: boolean; fedCM: boolean }): void;
  login(callback: (response: { authResponse?: { accessToken?: string } }) => void,
        options: { scope: string }): void;
};

declare global {
  interface Window { FB?: FacebookSDK; fbAsyncInit?: () => void }
}

let pending: Promise<FacebookSDK> | undefined;

export function loadFacebookLogin(appId: string, version: string): Promise<FacebookSDK> {
  if (pending) return pending;
  pending = new Promise<FacebookSDK>((resolve, reject) => {
    const unavailable = () => reject(new Error('Facebook SDK unavailable'));
    const timeout = window.setTimeout(unavailable, 20000);
    // The bootstrap script exposes a temporary FB object before the actual SDK loads.
    window.fbAsyncInit = () => {
      window.clearTimeout(timeout);
      try {
        if (!window.FB) return unavailable();
        // Use Facebook's OAuth dialog consistently on desktop and mobile.
        window.FB.init({ appId, version, xfbml: false, cookie: false, fedCM: false });
        resolve(window.FB);
      } catch (error) { reject(error); }
    };
    const script = document.createElement('script');
    script.src = 'https://connect.facebook.net/en_US/sdk.js';
    script.async = true;
    script.onerror = () => { window.clearTimeout(timeout); unavailable(); };
    document.head.appendChild(script);
  });
  return pending;
}

export type { FacebookSDK };
