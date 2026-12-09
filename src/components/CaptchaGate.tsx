import React, { useState, useRef } from 'react';
import ReCAPTCHA from 'react-google-recaptcha';
import { isVerified, setVerified as markVerified } from '@/utils/captcha';

// Read from environment variable — set VITE_RECAPTCHA_SITE_KEY in Vercel dashboard or .env
const RECAPTCHA_SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY as string;

const CaptchaGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [verified, setVerifiedState] = useState<boolean>(isVerified());
  const [error, setError] = useState<string>('');
  const recaptchaRef = useRef<ReCAPTCHA>(null);

  const handleVerify = (token: string | null) => {
    if (token) {
      markVerified();
      setVerifiedState(true);
      setError('');
    }
  };

  const handleExpired = () => {
    setError('Verification expired. Please try again.');
  };

  const handleError = () => {
    setError('reCAPTCHA error. Please refresh and try again.');
  };

  if (verified) {
    return <>{children}</>;
  }

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      style={{
        backgroundImage: 'url(/home-bg.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      {/* Dark overlay */}
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(2px)' }} />

      {/* Card */}
      <div
        className="relative z-10 flex flex-col items-center gap-6 rounded-2xl px-8 py-10 shadow-2xl text-center"
        style={{
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.1)',
          backdropFilter: 'blur(16px)',
          minWidth: 340,
          maxWidth: '90vw',
        }}
      >
        {/* Logo / Site name */}
        <div className="flex flex-col items-center gap-2">
          <span className="text-3xl font-bold tracking-tight text-white">
            Halo<span style={{ color: '#7c3aed' }}>Flix</span>
          </span>
          <span className="text-sm text-gray-400">Free Streaming</span>
        </div>

        <div className="w-12 h-px bg-white/10" />

        {/* Heading */}
        <div className="flex flex-col items-center gap-1">
          <h1 className="text-xl font-semibold text-white">Verify You're Human</h1>
          <p className="text-sm text-gray-400">
            Complete the check below to continue watching
          </p>
        </div>

        {/* reCAPTCHA widget */}
        <div className="flex justify-center">
          <ReCAPTCHA
            ref={recaptchaRef}
            sitekey={RECAPTCHA_SITE_KEY}
            theme="dark"
            onChange={handleVerify}
            onExpired={handleExpired}
            onErrored={handleError}
          />
        </div>

        {/* Error message */}
        {error && (
          <p className="text-sm text-red-400 mt-1">{error}</p>
        )}

        <p className="text-xs text-gray-600 mt-2">
          You won't be asked again for 24 hours
        </p>
      </div>
    </div>
  );
};

export default CaptchaGate;
