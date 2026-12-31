import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from '@/app/App';
import ErrorBoundary from '@/app/ErrorBoundary';
import AuthProvider from '@/features/auth/AuthProvider';
import { startLanguage } from '@/i18n/language';
import { reloadAfterUpdate } from '@/app/reloadAfterUpdate';
import '@/lib/theme';
import './index.css';

reloadAfterUpdate();

// Someone who reads the website in Hindi waits for the Hindi texts, so that English never flashes up first.
startLanguage().then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <ErrorBoundary>
        <BrowserRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      </ErrorBoundary>
    </StrictMode>,
  );
});
