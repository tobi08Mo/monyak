import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

console.log('Main.tsx loaded - starting app initialization');

// Handle GitHub Pages 404 redirect
// 404.html redirects "/some/path" -> "/?p=/some/path"
// We also handle legacy format "?/path" for backwards compatibility
const urlParams = new URLSearchParams(window.location.search);
const redirectPath = urlParams.get('p');

if (redirectPath) {
  // New format: /?p=/some/path
  const decodedPath = decodeURIComponent(redirectPath);
  console.log('GitHub Pages redirect detected (new format), restoring path:', decodedPath);
  window.history.replaceState(null, '', decodedPath);
} else {
  // Legacy format: ?/some/path (no = sign)
  const rawSearch = window.location.search || '';
  if (rawSearch.startsWith('?/') && !rawSearch.includes('=')) {
    const pathFromSearch = rawSearch.slice(1);
    const path = pathFromSearch.startsWith('/') ? pathFromSearch : `/${pathFromSearch}`;
    console.log('GitHub Pages redirect detected (legacy format), restoring path:', path);
    window.history.replaceState(null, '', path);
  }
}

console.log('Current pathname:', window.location.pathname);

try {
  const rootElement = document.getElementById("root");
  if (!rootElement) {
    console.error('Root element not found!');
  } else {
    console.log('Root element found, rendering app');
    createRoot(rootElement).render(<App />);
    console.log('App rendered successfully');
  }
} catch (error) {
  console.error('Error rendering app:', error);
}
