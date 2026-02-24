import { useState, useEffect, useCallback, useRef } from 'react';
import { CLIENT_ID, SCOPES } from '../constants';

export function useGoogleAuth({ onToast }) {
  const [token, setToken] = useState(null);
  const [isGoogleLoaded, setIsGoogleLoaded] = useState(false);
  const tokenClientRef = useRef(null);

  const saveToken = useCallback((accessToken, expiresIn) => {
    const expiryTime = Date.now() + (expiresIn * 1000);
    localStorage.setItem('income_auth_token', accessToken);
    localStorage.setItem('income_auth_expiry', expiryTime.toString());
    setToken(accessToken);
  }, []);

  const clearAuth = useCallback(() => {
    localStorage.removeItem('income_auth_token');
    localStorage.removeItem('income_auth_expiry');
    setToken(null);
  }, []);

  const initTokenClient = useCallback(() => {
    if (!window.google || tokenClientRef.current) return;
    tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPES,
      callback: () => {},
    });
  }, []);

  // Load Google script & restore token from localStorage
  useEffect(() => {
    const storedToken = localStorage.getItem('income_auth_token');
    const expiry = localStorage.getItem('income_auth_expiry');

    if (storedToken && expiry && Date.now() < parseInt(expiry, 10)) {
      setToken(storedToken);
    } else {
      localStorage.removeItem('income_auth_token');
      localStorage.removeItem('income_auth_expiry');
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      setIsGoogleLoaded(true);
      // If token existed but expired, try silent refresh
      if (storedToken && (!expiry || Date.now() >= parseInt(expiry, 10))) {
        setTimeout(() => {
          if (tokenClientRef.current) {
            tokenClientRef.current.callback = (response) => {
              if (!response.error) {
                const expiryTime = Date.now() + (response.expires_in * 1000);
                localStorage.setItem('income_auth_token', response.access_token);
                localStorage.setItem('income_auth_expiry', expiryTime.toString());
                setToken(response.access_token);
              }
            };
            tokenClientRef.current.requestAccessToken({ prompt: '' });
          }
        }, 100);
      }
    };
    document.body.appendChild(script);

    return () => { document.body.removeChild(script); };
  }, []);

  // Initialize token client once Google script loads
  useEffect(() => {
    if (isGoogleLoaded) initTokenClient();
  }, [isGoogleLoaded, initTokenClient]);

  const login = useCallback(() => {
    if (!window.google) {
      onToast?.('error', 'A Google bejelentkezés még nem töltött be. Kérlek próbáld újra.');
      return;
    }
    initTokenClient();
    const client = tokenClientRef.current;
    client.callback = (response) => {
      if (response.error) {
        onToast?.('error', `Bejelentkezés sikertelen: ${response.error}`);
        return;
      }
      saveToken(response.access_token, response.expires_in);
      onToast?.('success', 'Sikeres bejelentkezés!');
    };
    client.requestAccessToken({ prompt: 'consent' });
  }, [initTokenClient, saveToken, onToast]);

  const refreshToken = useCallback(() => {
    return new Promise((resolve) => {
      if (!window.google || !tokenClientRef.current) {
        resolve(false);
        return;
      }
      const client = tokenClientRef.current;
      client.callback = (response) => {
        if (response.error) { resolve(false); return; }
        saveToken(response.access_token, response.expires_in);
        resolve(true);
      };
      client.requestAccessToken({ prompt: '' });
    });
  }, [saveToken]);

  // Proactively refresh token 5 minutes before expiry
  useEffect(() => {
    if (!token) return;
    const expiry = parseInt(localStorage.getItem('income_auth_expiry') || '0', 10);
    const msUntilRefresh = expiry - Date.now() - (5 * 60 * 1000);
    if (msUntilRefresh <= 0) {
      refreshToken().then(ok => { if (!ok) clearAuth(); });
      return;
    }
    const timer = setTimeout(() => {
      refreshToken().then(ok => { if (!ok) clearAuth(); });
    }, msUntilRefresh);
    return () => clearTimeout(timer);
  }, [token, refreshToken, clearAuth]);

  return { token, isGoogleLoaded, login, clearAuth, refreshToken };
}
