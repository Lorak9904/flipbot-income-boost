import { BrowserRouter } from 'react-router-dom'
import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App.tsx'
import { StrictMode } from 'react'
import './index.css'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { getCurrentLanguage } from './components/language-utils'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

const app = (
  <StrictMode>
    <GoogleOAuthProvider clientId={CLIENT_ID} locale={getCurrentLanguage()}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </GoogleOAuthProvider>
  </StrictMode>
);

const root = document.getElementById('root')!;
if (root.hasAttribute('data-prerendered')) {
  hydrateRoot(root, app);
} else {
  createRoot(root).render(app);
}
