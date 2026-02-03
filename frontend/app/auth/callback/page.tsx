'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';

export default function OAuthCallbackPage() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Processing authentication...');

  useEffect(() => {
    const handleCallback = async () => {
      const code = searchParams.get('code');
      const state = searchParams.get('state');
      const error = searchParams.get('error');

      if (error) {
        setStatus('error');
        setMessage(searchParams.get('error_description') || 'Authentication was denied');
        notifyOpener(false, error);
        return;
      }

      if (!code) {
        setStatus('error');
        setMessage('No authorization code received');
        notifyOpener(false, 'No code');
        return;
      }

      try {
        // Parse state to get platform
        let platform = 'unknown';
        if (state) {
          try {
            const stateData = JSON.parse(atob(state));
            platform = stateData.platform || 'unknown';
          } catch {
            platform = state;
          }
        }

        // Send code to backend
        const token = localStorage.getItem('token');
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/connections/${platform}/callback`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ code, state })
          }
        );

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to complete authentication');
        }

        setStatus('success');
        setMessage(`Successfully connected to ${platform}!`);
        notifyOpener(true);

        // Auto-close after success
        setTimeout(() => {
          window.close();
        }, 2000);
      } catch (err: any) {
        setStatus('error');
        setMessage(err.message || 'Authentication failed');
        notifyOpener(false, err.message);
      }
    };

    handleCallback();
  }, [searchParams]);

  const notifyOpener = (success: boolean, error?: string) => {
    if (window.opener) {
      window.opener.postMessage(
        {
          type: 'oauth-callback',
          success,
          error
        },
        window.location.origin
      );
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-900">
      <div className="bg-dark-800 rounded-xl border border-white/10 p-8 max-w-md w-full mx-4 text-center">
        {status === 'loading' && (
          <>
            <Loader2 className="w-12 h-12 text-primary-500 animate-spin mx-auto mb-4" />
            <h2 className="text-lg font-semibold mb-2">Connecting...</h2>
            <p className="text-gray-400">{message}</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
            <h2 className="text-lg font-semibold mb-2 text-green-400">
              Success!
            </h2>
            <p className="text-gray-400">{message}</p>
            <p className="text-sm text-gray-500 mt-4">
              This window will close automatically...
            </p>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-lg font-semibold mb-2 text-red-400">
              Connection Failed
            </h2>
            <p className="text-gray-400">{message}</p>
            <button
              onClick={() => window.close()}
              className="mt-6 px-6 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg text-sm font-medium transition-colors"
            >
              Close Window
            </button>
          </>
        )}
      </div>
    </div>
  );
}
