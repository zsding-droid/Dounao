import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './modules/auth/context';
import { FeedProvider } from './modules/feed/context';
import { SocialProvider } from './modules/social/context';
import './styles.css';
import './i18n';
import { initConsentMode } from './services/ads';

initConsentMode();

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SocialProvider>
          <FeedProvider>
            <App />
          </FeedProvider>
        </SocialProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
