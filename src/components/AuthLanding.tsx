import { FormEvent, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Mail, Phone, ShieldCheck } from 'lucide-react';
import {
  AuthSessionResponse,
  OtpRequestResponse,
  loginWithPassword,
  requestLoginOtp,
  requestSignupOtp,
  verifyLoginOtp,
  verifySignupOtp,
} from '../services/apiClient';
import { UiLanguage } from '../types/profile';

interface AuthLandingProps {
  language: UiLanguage;
  onLanguageChange: (lang: UiLanguage) => void;
  onAuthenticated: (session: AuthSessionResponse) => void;
}

type AuthScreen = 'welcome' | 'signup' | 'signin';
type SignInMethod = 'password' | 'otp';

export function AuthLanding({
  language,
  onLanguageChange,
  onAuthenticated,
}: AuthLandingProps) {
  const [screen, setScreen] = useState<AuthScreen>('welcome');

  // Sign Up state
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [signupChannel, setSignupChannel] = useState<'email' | 'phone'>('email');
  const [signupContact, setSignupContact] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPass, setShowSignupPass] = useState(false);
  const [signupChallenge, setSignupChallenge] = useState<OtpRequestResponse | null>(null);
  const [signupOtp, setSignupOtp] = useState('');

  // Sign In state
  const [signinMethod, setSigninMethod] = useState<SignInMethod>('password');
  const [identifier, setIdentifier] = useState('');
  const [signinPassword, setSigninPassword] = useState('');
  const [showSigninPass, setShowSigninPass] = useState(false);
  const [loginChannel, setLoginChannel] = useState<'email' | 'phone'>('email');
  const [loginContact, setLoginContact] = useState('');
  const [loginChallenge, setLoginChallenge] = useState<OtpRequestResponse | null>(null);
  const [loginOtp, setLoginOtp] = useState('');

  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function resetErrors() {
    setErrorMsg(null);
  }

  async function handleSignupRequestOtp(e: FormEvent) {
    e.preventDefault();
    resetErrors();
    setIsBusy(true);
    try {
      const challenge = await requestSignupOtp({
        fullName,
        username,
        channel: signupChannel,
        contact: signupContact,
        password: signupPassword,
      });
      setSignupChallenge(challenge);
      setSignupOtp('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSignupVerifyOtp(e: FormEvent) {
    e.preventDefault();
    if (!signupChallenge) return;
    resetErrors();
    setIsBusy(true);
    try {
      const session = await verifySignupOtp({
        challengeId: signupChallenge.challengeId,
        otp: signupOtp,
      });
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid OTP.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handlePasswordSignIn(e: FormEvent) {
    e.preventDefault();
    resetErrors();
    setIsBusy(true);
    try {
      const session = await loginWithPassword({
        identifier,
        password: signinPassword,
      });
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleLoginRequestOtp(e: FormEvent) {
    e.preventDefault();
    resetErrors();
    setIsBusy(true);
    try {
      const challenge = await requestLoginOtp({
        channel: loginChannel,
        contact: loginContact,
      });
      setLoginChallenge(challenge);
      setLoginOtp('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleLoginVerifyOtp(e: FormEvent) {
    e.preventDefault();
    if (!loginChallenge) return;
    resetErrors();
    setIsBusy(true);
    try {
      const session = await verifyLoginOtp({
        challengeId: loginChallenge.challengeId,
        otp: loginOtp,
      });
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid OTP.');
    } finally {
      setIsBusy(false);
    }
  }

  // 1. Initial Landing Screen: App Name in Center, Sign Up / Sign In at Bottom
  if (screen === 'welcome') {
    return (
      <div className="flex min-h-screen flex-col justify-between bg-[#F8F9FA] px-6 py-8">
        {/* Top subtle language switch */}
        <div className="mx-auto flex w-full max-w-[1100px] items-center justify-end">
          <div className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white p-1">
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
                language === 'en' ? 'bg-[#2563EB] text-white' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('hinglish')}
              className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
                language === 'hinglish'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Hinglish
            </button>
          </div>
        </div>

        {/* Center of screen: App Name */}
        <main className="mx-auto flex max-w-xl flex-col items-center justify-center py-12 text-center">
          <h1 className="font-display text-6xl font-bold tracking-tight text-gray-900 sm:text-7xl">
            websms
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-gray-600">
            {language === 'hinglish'
              ? 'Apni profile banayein, logo ko search karein, real-time SMS bhejein aur live video call karein.'
              : 'Create your profile, search people, send real-time SMS, and connect over live video calls.'}
          </p>
        </main>

        {/* Bottom of screen: Sign Up & Sign In actions */}
        <footer className="mx-auto w-full max-w-md space-y-6 pb-4">
          <div className="grid grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => {
                resetErrors();
                setSignupChallenge(null);
                setScreen('signup');
              }}
              className="min-h-[48px] rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => {
                resetErrors();
                setLoginChallenge(null);
                setScreen('signin');
              }}
              className="min-h-[48px] rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
            >
              Sign In
            </button>
          </div>

          <p className="text-center text-xs text-gray-500">
            Founder &amp; CEO <strong className="font-semibold text-gray-800">Anoop</strong>
          </p>
        </footer>
      </div>
    );
  }

  // 2. Sign Up Screen
  if (screen === 'signup') {
    return (
      <div className="flex min-h-screen flex-col justify-between bg-[#F8F9FA] px-6 py-8">
        <div className="mx-auto flex w-full max-w-md items-center justify-between">
          <button
            type="button"
            onClick={() => {
              resetErrors();
              if (signupChallenge) {
                setSignupChallenge(null);
              } else {
                setScreen('welcome');
              }
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>
          <span className="font-display text-lg font-bold text-gray-900">websms</span>
        </div>

        <main className="mx-auto my-8 w-full max-w-md rounded-2xl border border-gray-200 bg-white p-7 sm:p-8">
          {!signupChallenge ? (
            <>
              <h1 className="font-display text-2xl font-bold text-gray-900">
                {language === 'hinglish' ? 'Naya Account Banayein' : 'Create your account'}
              </h1>
              <p className="mt-1.5 text-sm text-gray-600">
                {language === 'hinglish'
                  ? 'Naam, username, email ya phone number aur password daalein.'
                  : 'Enter your name, username, email or phone number, and password.'}
              </p>

              <form onSubmit={handleSignupRequestOtp} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="su-name" className="block text-xs font-medium text-gray-700 mb-1.5">
                    {language === 'hinglish' ? 'Poora Naam (Full Name)' : 'Full Name'}
                  </label>
                  <input
                    id="su-name"
                    type="text"
                    required
                    maxLength={60}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={language === 'hinglish' ? 'Apna poora naam likhein' : 'Enter your full name'}
                    className="w-full min-h-[44px] rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>

                <div>
                  <label htmlFor="su-username" className="block text-xs font-medium text-gray-700 mb-1.5">
                    Username
                  </label>
                  <input
                    id="su-username"
                    type="text"
                    required
                    maxLength={30}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={language === 'hinglish' ? 'Apna username likhein' : 'Choose a username'}
                    className="w-full min-h-[44px] rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>

                {/* Email or Phone selector */}
                <div>
                  <span className="block text-xs font-medium text-gray-700 mb-1.5">
                    {language === 'hinglish'
                      ? 'OTP kis par chahiye?'
                      : 'Verify with Email or Phone Number'}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-gray-100 p-1 mb-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSignupChannel('email');
                        setSignupContact('');
                      }}
                      className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md text-xs font-medium cursor-pointer ${
                        signupChannel === 'email'
                          ? 'bg-white text-gray-900 shadow-2xs'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Email</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSignupChannel('phone');
                        setSignupContact('');
                      }}
                      className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md text-xs font-medium cursor-pointer ${
                        signupChannel === 'phone'
                          ? 'bg-white text-gray-900 shadow-2xs'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Phone Number</span>
                    </button>
                  </div>

                  <input
                    type={signupChannel === 'email' ? 'email' : 'tel'}
                    required
                    value={signupContact}
                    onChange={(e) => setSignupContact(e.target.value)}
                    placeholder={
                      signupChannel === 'email' ? 'you@example.com' : '+91 9876543210'
                    }
                    aria-label={signupChannel === 'email' ? 'Email address' : 'Phone number'}
                    className="w-full min-h-[44px] rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>

                <div>
                  <label htmlFor="su-pass" className="block text-xs font-medium text-gray-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="su-pass"
                      type={showSignupPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full min-h-[44px] rounded-lg border border-gray-300 px-3.5 py-2 pr-10 text-sm text-gray-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPass((p) => !p)}
                      aria-label={showSignupPass ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                    >
                      {showSignupPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full min-h-[44px] rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
                >
                  {isBusy
                    ? 'Sending OTP...'
                    : language === 'hinglish'
                      ? 'OTP Bhejein'
                      : 'Send OTP & Continue'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB]/10 text-[#2563EB]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="font-display text-2xl font-bold text-gray-900">
                {language === 'hinglish' ? 'OTP Verify Karein' : 'Enter Verification OTP'}
              </h1>
              <p className="mt-1.5 text-sm text-gray-600">
                {signupChallenge.channel === 'email'
                  ? `6-digit OTP sent to ${signupChallenge.contact}`
                  : `6-digit OTP sent to ${signupChallenge.contact}`}
              </p>

              {signupChallenge.deliveryMode === 'preview' && signupChallenge.previewOtp && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  <p className="font-semibold">
                    Preview OTP: <span className="font-mono text-sm tracking-wider">{signupChallenge.previewOtp}</span>
                  </p>
                  <p className="mt-1 text-amber-800">
                    Add <code className="font-mono">RESEND_API_KEY</code> or{' '}
                    <code className="font-mono">TWILIO_*</code> in Secrets for live email/SMS delivery.
                  </p>
                </div>
              )}

              <form onSubmit={handleSignupVerifyOtp} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="su-otp" className="block text-xs font-medium text-gray-700 mb-1.5">
                    6-Digit OTP
                  </label>
                  <input
                    id="su-otp"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={6}
                    value={signupOtp}
                    onChange={(e) => setSignupOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full min-h-[48px] rounded-lg border border-gray-300 px-4 py-2 text-center font-mono text-xl tracking-[0.35em] text-gray-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>

                {errorMsg && (
                  <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isBusy || signupOtp.length < 6}
                  className="w-full min-h-[44px] rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                >
                  {isBusy ? 'Verifying...' : 'Verify & Create Account'}
                </button>
              </form>
            </>
          )}

          <p className="mt-6 border-t border-gray-100 pt-4 text-center text-xs text-gray-600">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => {
                resetErrors();
                setSignupChallenge(null);
                setScreen('signin');
              }}
              className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Sign In
            </button>
          </p>
        </main>

        <footer className="text-center text-xs text-gray-500">
          Founder &amp; CEO <strong className="font-semibold text-gray-800">Anoop</strong>
        </footer>
      </div>
    );
  }

  // 3. Sign In Screen (Password OR Email/Phone OTP)
  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F8F9FA] px-6 py-8">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <button
          type="button"
          onClick={() => {
            resetErrors();
            if (loginChallenge) {
              setLoginChallenge(null);
            } else {
              setScreen('welcome');
            }
          }}
          className="inline-flex min-h-[38px] items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>
        <span className="font-display text-lg font-bold text-gray-900">websms</span>
      </div>

      <main className="mx-auto my-8 w-full max-w-md rounded-2xl border border-gray-200 bg-white p-7 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-gray-900">
          {language === 'hinglish' ? 'Sign In Karein' : 'Sign in to websms'}
        </h1>
        <p className="mt-1.5 text-sm text-gray-600">
          {language === 'hinglish'
            ? 'Password ya Email/Phone OTP se sign in karein.'
            : 'Sign in using your password or an OTP sent to your email or phone.'}
        </p>

        {/* Password vs OTP Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-lg bg-gray-100 p-1">
          <button
            type="button"
            onClick={() => {
              resetErrors();
              setLoginChallenge(null);
              setSigninMethod('password');
            }}
            className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md text-xs font-medium cursor-pointer ${
              signinMethod === 'password'
                ? 'bg-white text-gray-900 shadow-2xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Password</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetErrors();
              setSigninMethod('otp');
            }}
            className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md text-xs font-medium cursor-pointer ${
              signinMethod === 'otp'
                ? 'bg-white text-gray-900 shadow-2xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Email / Phone OTP</span>
          </button>
        </div>

        {signinMethod === 'password' ? (
          <form onSubmit={handlePasswordSignIn} className="mt-5 space-y-4">
            <div>
              <label htmlFor="si-id" className="block text-xs font-medium text-gray-700 mb-1.5">
                Email, Phone Number, or Username
              </label>
              <input
                id="si-id"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or @username"
                className="w-full min-h-[44px] rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <div>
              <label htmlFor="si-pass" className="block text-xs font-medium text-gray-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="si-pass"
                  type={showSigninPass ? 'text' : 'password'}
                  required
                  value={signinPassword}
                  onChange={(e) => setSigninPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full min-h-[44px] rounded-lg border border-gray-300 px-3.5 py-2 pr-10 text-sm text-gray-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowSigninPass((p) => !p)}
                  aria-label={showSigninPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  {showSigninPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className="w-full min-h-[44px] rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
            >
              {isBusy ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        ) : !loginChallenge ? (
          <form onSubmit={handleLoginRequestOtp} className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-gray-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setLoginChannel('email');
                  setLoginContact('');
                }}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  loginChannel === 'email'
                    ? 'bg-white text-gray-900 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Email OTP</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginChannel('phone');
                  setLoginContact('');
                }}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  loginChannel === 'phone'
                    ? 'bg-white text-gray-900 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Phone OTP</span>
              </button>
            </div>

            <div>
              <input
                type={loginChannel === 'email' ? 'email' : 'tel'}
                required
                value={loginContact}
                onChange={(e) => setLoginContact(e.target.value)}
                placeholder={
                  loginChannel === 'email' ? 'Enter your email' : 'Enter your phone number'
                }
                className="w-full min-h-[44px] rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            {errorMsg && (
              <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className="w-full min-h-[44px] rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
            >
              {isBusy ? 'Sending OTP...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLoginVerifyOtp} className="mt-5 space-y-4">
            <p className="text-xs text-gray-600">
              OTP sent to <strong>{loginChallenge.contact}</strong>
            </p>

            {loginChallenge.deliveryMode === 'preview' && loginChallenge.previewOtp && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                Preview OTP:{' '}
                <strong className="font-mono text-sm tracking-wider">
                  {loginChallenge.previewOtp}
                </strong>
              </div>
            )}

            <input
              type="text"
              inputMode="numeric"
              required
              maxLength={6}
              value={loginOtp}
              onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className="w-full min-h-[48px] rounded-lg border border-gray-300 px-4 py-2 text-center font-mono text-xl tracking-[0.35em] text-gray-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />

            {errorMsg && (
              <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={isBusy || loginOtp.length < 6}
              className="w-full min-h-[44px] rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
            >
              {isBusy ? 'Verifying...' : 'Verify & Sign In'}
            </button>
          </form>
        )}

        <p className="mt-6 border-t border-gray-100 pt-4 text-center text-xs text-gray-600">
          New to websms?{' '}
          <button
            type="button"
            onClick={() => {
              resetErrors();
              setLoginChallenge(null);
              setScreen('signup');
            }}
            className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
          >
            Sign Up
          </button>
        </p>
      </main>

      <footer className="text-center text-xs text-gray-500">
        Founder &amp; CEO <strong className="font-semibold text-gray-800">Anoop</strong>
      </footer>
    </div>
  );
}
