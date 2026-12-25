import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import DebtorPortalView from './DebtorPortalView.jsx';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore service worker registration errors in unsupported contexts
    });
  });
}

const statementToken =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('statement')
    : null;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {statementToken ? <DebtorPortalView token={statementToken} /> : <App />}
  </React.StrictMode>
);
