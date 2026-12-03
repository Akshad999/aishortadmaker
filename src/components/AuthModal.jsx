import React, { useState, useEffect, useRef } from 'react';
import { X, Sparkles, Mail, ShieldCheck, ArrowRight, RefreshCw } from 'lucide-react';
import confetti from 'canvas-confetti';
import { isLocalEmailRegistered, rememberRegisteredEmail } from '../utils/authStorage';

const BACKEND_URL = '';

function AuthModalContent({ initialMode, onClose, onAuthSuccess }) {
  const [mode, setMode] = useState(initialMode);
  const [step, setStep] = useState(1); // 1: Email/Name, 2: OTP Entry
  const [fullName, setFullName] = useState('');
  const [contact, setContact] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(30);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [alreadyConnected, setAlreadyConnected] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  const inputRefs = [
    useRef(null), useRef(null), useRef(null),
    useRef(null), useRef(null), useRef(null)
  ];

  useEffect(() => {
    if (!isTimerActive) return undefined;
    const interval = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          setIsTimerActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isTimerActive]);

  // STEP 1: Send OTP Email
  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    if (!contact.trim() || !contact.includes('@')) {
      setErrorMsg('Please enter a valid email address');
      return false;
    }
    if (mode === 'signup' && !fullName.trim()) {
      setErrorMsg('Please enter your full name');
      return false;
    }

    if (mode === 'signup' && isLocalEmailRegistered(contact)) {
      setAlreadyConnected(true);
      setErrorMsg('This email is already connected. Please sign in instead.');
      return false;
    }

    setErrorMsg('');
    setAlreadyConnected(false);
    setInfoMsg('');
    setIsSendingOtp(true);

    try {
      const response = await fetch(`${BACKEND_URL}/api/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: contact.trim(), name: fullName.trim(), mode })
      });

      const data = await response.json().catch(() => null);
      setIsSendingOtp(false);

      if (response.ok && data?.success) {
        setStep(2);
        setTimer(30);
        setIsTimerActive(true);
        setInfoMsg(data.message || `Verification code sent to ${contact}. Please check your inbox (and spam folder).`);
        setTimeout(() => inputRefs[0].current?.focus(), 150);
        return true;
      }

      if (response.status === 409 || data?.alreadyRegistered) {
        rememberRegisteredEmail(contact);
        setAlreadyConnected(true);
        setErrorMsg(data?.message || 'This email is already connected. Please sign in instead.');
        return false;
      }

      setErrorMsg(
        data?.message
        || (response.status >= 500
          ? 'Authentication server could not send the verification email. Check server SMTP settings and logs.'
          : 'Failed to send verification code. Please check your email.')
      );
      return false;
    } catch {
      setIsSendingOtp(false);
      setErrorMsg('Unable to connect to authentication server. Make sure the backend server is running.');
      return false;
    }
  };

  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otpDigits];
    newOtp[index] = value.slice(-1);
    setOtpDigits(newOtp);
    if (mode === 'signup' && isLocalEmailRegistered(contact)) {
      setAlreadyConnected(true);
      setErrorMsg('This email is already connected. Please sign in instead.');
      return false;
    }

    setErrorMsg('');

    if (value && index < 5) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').trim();
    if (/^\d{6}$/.test(pasted)) {
      const digits = pasted.split('');
      setOtpDigits(digits);
      inputRefs[5].current?.focus();
    }
  };

  // STEP 2: Verify OTP
  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    const enteredCode = otpDigits.join('');

    if (enteredCode.length < 6) {
      setErrorMsg('Please enter all 6 digits of the verification code');
      return;
    }

    setIsVerifying(true);
    if (mode === 'signup' && isLocalEmailRegistered(contact)) {
      setAlreadyConnected(true);
      setErrorMsg('This email is already connected. Please sign in instead.');
      return false;
    }

    setErrorMsg('');

    try {
      const response = await fetch(`${BACKEND_URL}/api/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: contact.trim(), otp: enteredCode, name: fullName.trim() })
      });

      const data = await response.json().catch(() => null);
      setIsVerifying(false);

      if (response.ok && data?.success) {
        try {
          confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
        } catch {
          // Ignore animation failures in headless or restricted environments.
        }

        const userData = data.user || {
          name: fullName || contact.split('@')[0],
          email: contact,
          plan: 'Pro Plan',
          credits: 20
        };

        rememberRegisteredEmail(userData.email || contact);
        onAuthSuccess(userData);
        onClose();
      } else {
        setErrorMsg(data?.message || 'Invalid or expired verification code.');
      }
    } catch {
      setIsVerifying(false);
      setErrorMsg('Error verifying code. Please try again.');
    }
  };

  const handleResend = async () => {
    setOtpDigits(['', '', '', '', '', '']);
    await handleSendOtp();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md bg-white/90 backdrop-blur-2xl border border-white rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden text-slate-900">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-900 p-2 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200/80 text-indigo-700 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            {mode === 'signup' ? 'Get Started with 20 Free Credits' : 'Welcome Back'}
          </div>
          <h3 className="text-2xl font-semibold text-slate-900 tracking-tight">
            {step === 1
              ? (mode === 'signup' ? 'Create Your Account' : 'Sign In to AI Short Ad Maker')
              : 'Enter Verification Code'}
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            {step === 1
              ? 'Generate AI Short Ads & Video Commercials instantly.'
              : `We sent a 6-digit verification code to ${contact}`}
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 mb-6">
          <div className={`h-1.5 rounded-full transition-all duration-300 ${step === 1 ? 'w-8 bg-slate-900' : 'w-3 bg-slate-200'}`} />
          <div className={`h-1.5 rounded-full transition-all duration-300 ${step === 2 ? 'w-8 bg-slate-900' : 'w-3 bg-slate-200'}`} />
        </div>

        {/* STEP 1: Enter Name & Email */}
        {step === 1 && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
                <input
                  type="text"
                  placeholder="e.g. Alex Rivett"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-400 transition-all"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
              <div className="relative">
                <input
                  type="email"
                  placeholder="name@example.com"
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value);
                    if (alreadyConnected) {
                      setAlreadyConnected(false);
                      setErrorMsg('');
                    }
                  }}
                  className="w-full bg-white border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-400 transition-all"
                />
                <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
              </div>
            </div>

            {errorMsg && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5 space-y-1.5">
                <p>{errorMsg}</p>
                {alreadyConnected && mode === 'signup' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorMsg('');
                      setAlreadyConnected(false);
                    }}
                    className="text-indigo-700 hover:text-indigo-900 font-semibold underline cursor-pointer"
                  >
                    Switch to Sign In →
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isSendingOtp}
              className="w-full py-3.5 px-4 rounded-full bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-sm shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isSendingOtp ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Sending Verification Code...</span>
                </>
              ) : (
                <>
                  <span>Send Verification Code</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signup' ? 'signin' : 'signup');
                  setErrorMsg('');
                  setAlreadyConnected(false);
                }}
                className="text-xs text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                {mode === 'signup' ? 'Already have an account? Sign In' : "Don't have an account? Get Started"}
              </button>
            </div>
          </form>
        )}

        {/* STEP 2: Enter OTP Code */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            {infoMsg && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-800 text-center">
                {infoMsg}
              </div>
            )}

            <div className="flex justify-between gap-2" onPaste={handlePaste}>
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={inputRefs[idx]}
                  type="text"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className="w-12 h-14 bg-white border border-slate-200 text-center text-xl font-bold text-slate-900 rounded-xl focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none transition-all shadow-xs"
                />
              ))}
            </div>

            {errorMsg && (
              <p className="text-xs text-center text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full py-3.5 px-4 rounded-full bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-sm shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isVerifying ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verify Code & Sign In</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setErrorMsg('');
                }}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                ← Edit email
              </button>

              {isTimerActive ? (
                <span className="text-slate-500">Resend code in <strong className="text-slate-900 font-mono">{timer}s</strong></span>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isSendingOtp}
                  className="text-slate-900 hover:text-indigo-700 font-semibold transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isSendingOtp ? 'animate-spin' : ''}`} />
                  <span>Resend Code</span>
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function AuthModal({ isOpen, onClose, initialMode = 'signup', onAuthSuccess }) {
  if (!isOpen) return null;
  return (
    <AuthModalContent
      key={initialMode}
      initialMode={initialMode}
      onClose={onClose}
      onAuthSuccess={onAuthSuccess}
    />
  );
}
