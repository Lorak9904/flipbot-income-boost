type FacebookSDK = {
  init(options: { appId: string; version: string; xfbml: boolean; cookie: boolean }): void;
  login(callback: (response: { authResponse?: { accessToken?: string } }) => void,
        options: { scope: string }): void;
};

declare global {
  interface Window { FB?: FacebookSDK }
}

let pending: Promise<FacebookSDK> | undefined;

export function loadFacebookLogin(appId: string, version: string): Promise<FacebookSDK> {
  if (pending) return pending;
  pending = new Promise<FacebookSDK>((resolve, reject) => {
    const initialize = () => {
      if (!window.FB) throw new Error('Facebook SDK unavailable');
      window.FB.init({ appId, version, xfbml: false, cookie: false });
      resolve(window.FB);
    };
    if (window.FB) { initialize(); return; }
    const script = document.createElement('script');
    script.src = 'https://connect.facebook.net/en_US/sdk.js';
    script.async = true;
    script.onload = () => {
      try { initialize(); } catch (error) { script.remove(); reject(error); }
    };
    script.onerror = () => { script.remove(); reject(new Error('Facebook SDK unavailable')); };
    document.head.appendChild(script);
  }).catch(error => { pending = undefined; throw error; });
  return pending;
}

export type { FacebookSDK };
