import { useEffect, useRef, useState } from 'react';

const GOOGLE_SCRIPT_ID = 'google-identity-services';
const GOOGLE_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

let scriptLoadingPromise: Promise<void> | null = null;

function loadGoogleScript() {
  if (window.google) return Promise.resolve();
  if (scriptLoadingPromise) return scriptLoadingPromise;

  const existingScript = document.getElementById(GOOGLE_SCRIPT_ID);
  if (existingScript) {
    scriptLoadingPromise = new Promise<void>((resolve, reject) => {
      let attempts = 0;
      const interval = setInterval(() => {
        if (window.google) {
          clearInterval(interval);
          scriptLoadingPromise = null;
          resolve();
        } else if (attempts > 50) {
          clearInterval(interval);
          scriptLoadingPromise = null;
          reject(new Error('โหลด Google Sign-In ล้มเหลว (Timeout)'));
        }
        attempts++;
      }, 100);
    });
    return scriptLoadingPromise;
  }

  scriptLoadingPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.id = GOOGLE_SCRIPT_ID;
    script.src = GOOGLE_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      scriptLoadingPromise = null;
      resolve();
    };
    script.onerror = () => {
      scriptLoadingPromise = null;
      reject(new Error('โหลด Google Sign-In ไม่สำเร็จ'));
    };
    document.head.appendChild(script);
  });

  return scriptLoadingPromise;
}

interface GoogleSignInButtonProps {
  mode: 'signin' | 'signup';
  disabled?: boolean;
  onCredential: (credential: string) => Promise<void>;
}

export default function GoogleSignInButton({ mode, disabled, onCredential }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState('');
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!googleClientId) {
      setMessage('ตั้งค่า VITE_GOOGLE_CLIENT_ID เพื่อเปิดใช้ Google');
      return;
    }

    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google) return;

        // Initialize Google Sign-in client
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response) => {
            if (!response.credential || disabled) return;
            await onCredential(response.credential);
          },
        });

        // Delay rendering slightly to allow container offsetWidth to be calculated correctly
        setTimeout(() => {
          if (cancelled || !containerRef.current || !window.google) return;
          containerRef.current.innerHTML = '';
          window.google.accounts.id.renderButton(containerRef.current, {
            theme: 'filled_blue', // Change to premium filled blue matching app theme
            size: 'large',
            width: containerRef.current.offsetWidth || 340,
            text: mode === 'signup' ? 'signup_with' : 'signin_with',
            locale: 'th',
            shape: 'rectangular',
          });
        }, 50);
      })
      .catch((error: Error) => setMessage(error.message));

    return () => {
      cancelled = true;
    };
  }, [disabled, googleClientId, mode, onCredential]);

  if (!googleClientId || message) {
    return <div className="social-message">{message}</div>;
  }

  return <div className="google-signin-wrap" aria-disabled={disabled} ref={containerRef} />;
}
