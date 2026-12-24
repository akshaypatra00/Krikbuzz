import { useEffect, useRef, useState } from 'react';
import { Lock, Mail, User } from 'lucide-react';
import { Mark } from '../Brand.jsx';
import { OtpInput } from './OtpInput.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_SECONDS = 60;

const inputClass =
  'w-full rounded-xl border border-line bg-pitch py-2.5 pl-10 pr-3.5 text-sm text-cream placeholder:text-mist focus:outline-none focus:ring-2 focus:ring-lime/40';

export function CleanSignInCard({
  onPasswordLogin,
  onRequestCode,
  onVerifyCode,
  onRequestPasswordReset,
  onResetPassword,
}) {
  const [section, setSection] = useState('login'); // 'login' | 'signup'
  const [loginMethod, setLoginMethod] = useState('password'); // 'password' | 'otp'
  const [otpStep, setOtpStep] = useState('email'); // 'email' | 'code'
  const [signupStep, setSignupStep] = useState('details'); // 'details' | 'code'
  const [resetMode, setResetMode] = useState(false);
  const [resetStep, setResetStep] = useState('email'); // 'email' | 'code'

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [code, setCode] = useState('');
  const [otpStatus, setOtpStatus] = useState('idle'); // 'idle' | 'error' | 'success'
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendWait, setResendWait] = useState(0);
  const otpRef = useRef(null);

  const isSignup = section === 'signup';
  const isResetCode = !isSignup && resetMode && resetStep === 'code';
  const isCodeStep =
    isResetCode ||
    (isSignup && signupStep === 'code') ||
    (!isSignup && !resetMode && loginMethod === 'otp' && otpStep === 'code');

  useEffect(() => {
    if (resendWait <= 0) return undefined;
    const timer = setTimeout(() => setResendWait((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendWait]);

  function resetCodeState() {
    setCode('');
    setOtpStatus('idle');
    setError('');
    setResendWait(0);
  }

  function switchSection(next) {
    setSection(next);
    setOtpStep('email');
    setSignupStep('details');
    setResetMode(false);
    setResetStep('email');
    setNewPassword('');
    resetCodeState();
  }

  function switchLoginMethod(next) {
    setLoginMethod(next);
    setOtpStep('email');
    setResetMode(false);
    setResetStep('email');
    setNewPassword('');
    resetCodeState();
  }

  function openResetMode() {
    setResetMode(true);
    setResetStep('email');
    setNewPassword('');
    resetCodeState();
  }

  async function verifyEnteredCode(value) {
    if (isResetCode) return;
    const cleanCode = value.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setOtpStatus('error');
      setError('Enter the 6-digit code sent to your email.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onVerifyCode({ email: email.trim(), code: cleanCode });
      setOtpStatus('success');
    } catch (err) {
      setOtpStatus('error');
      setError(err?.message || 'That code is not right.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (resendWait > 0 || resending || submitting) return;
    setError('');
    setOtpStatus('idle');
    setResending(true);
    try {
      if (resetMode) {
        await onRequestPasswordReset({ email: email.trim() });
      } else {
        await onRequestCode({
          email: email.trim(),
          ...(isSignup ? { name: name.trim(), password, mode: 'signup' } : {}),
        });
      }
      setCode('');
      otpRef.current?.clear();
      setResendWait(RESEND_SECONDS);
    } catch (err) {
      setOtpStatus('error');
      setError(err?.message || 'Could not resend code.');
    } finally {
      setResending(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const cleanEmail = email.trim();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (resetMode) {
      if (resetStep === 'email') {
        setSubmitting(true);
        try {
          await onRequestPasswordReset({ email: cleanEmail });
          setResetStep('code');
          setResendWait(RESEND_SECONDS);
        } catch (err) {
          setError(err?.message || 'Could not send reset code.');
        } finally {
          setSubmitting(false);
        }
        return;
      }

      if (!/^\d{6}$/.test(code.trim())) {
        setOtpStatus('error');
        setError('Enter the 6-digit code sent to your email.');
        return;
      }
      if (newPassword.length < 8 || newPassword.length > 72) {
        setError('New password must be between 8 and 72 characters.');
        return;
      }

      setSubmitting(true);
      try {
        await onResetPassword({
          email: cleanEmail,
          code: code.trim(),
          password: newPassword,
        });
        setOtpStatus('success');
      } catch (err) {
        setOtpStatus('error');
        setError(err?.message || 'Could not reset password.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (isCodeStep) {
      await verifyEnteredCode(code);
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        if (!name.trim()) {
          setError('Please enter your name.');
          setSubmitting(false);
          return;
        }
        if (password.length < 8 || password.length > 72) {
          setError('Password must be between 8 and 72 characters.');
          setSubmitting(false);
          return;
        }
        await onRequestCode({ email: cleanEmail, name: name.trim(), password, mode: 'signup' });
        setSignupStep('code');
        setResendWait(RESEND_SECONDS);
        return;
      }

      if (loginMethod === 'password') {
        if (!password) {
          setError('Please enter your password.');
          setSubmitting(false);
          return;
        }
        await onPasswordLogin({ email: cleanEmail, password });
        return;
      }

      await onRequestCode({ email: cleanEmail });
      setOtpStep('code');
      setResendWait(RESEND_SECONDS);
    } catch (err) {
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const heading = resetMode
    ? resetStep === 'code'
      ? 'Set new password'
      : 'Reset password'
    : isSignup
      ? signupStep === 'code'
        ? 'Verify your email'
        : 'Create your account'
      : loginMethod === 'otp'
        ? otpStep === 'code'
          ? 'Enter login code'
          : 'Sign in with OTP'
        : 'Sign in with email';

  const subtitle = resetMode
    ? resetStep === 'code'
      ? `Enter the 6-digit code sent to ${email.trim()} and choose a new password.`
      : 'Enter your registered email to receive a password reset code.'
    : isSignup
      ? signupStep === 'code'
        ? `Enter the 6-digit code sent to ${email.trim()}.`
        : 'Enter your name, email, and password to receive a verification code.'
      : loginMethod === 'otp'
        ? otpStep === 'code'
          ? `We sent a 6-digit code to ${email.trim()}.`
          : 'We will email a 6-digit one-time code to sign you in.'
        : 'Enter your email and password to jump into the live match.';

  const submitLabel = submitting
    ? 'One moment…'
    : resetMode
      ? resetStep === 'code'
        ? 'Reset password & sign in'
        : 'Send reset code'
      : isSignup
        ? signupStep === 'code'
          ? 'Verify & create account'
          : 'Send verification code'
        : loginMethod === 'otp'
          ? otpStep === 'code'
            ? 'Verify & sign in'
            : 'Send OTP code'
          : 'Sign in';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="auth-title"
      className="mx-auto flex w-full max-w-sm flex-col items-center rounded-3xl border border-line bg-card p-7 text-cream shadow-[0_20px_50px_rgba(0,0,0,0.08)] sm:p-8"
    >
      {/* Top section switcher: Login | Sign up */}
      <div
        role="tablist"
        aria-label="Authentication mode"
        className="mb-6 grid w-full grid-cols-2 rounded-2xl border border-line bg-pitch p-1 text-xs font-semibold"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!isSignup}
          onClick={() => switchSection('login')}
          className={`rounded-xl py-2 transition-colors ${
            !isSignup ? 'bg-lime text-white' : 'text-mist hover:text-cream'
          }`}
        >
          Login
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isSignup}
          onClick={() => switchSection('signup')}
          className={`rounded-xl py-2 transition-colors ${
            isSignup ? 'bg-lime text-white' : 'text-mist hover:text-cream'
          }`}
        >
          Sign up
        </button>
      </div>

      {/* Centered logo badge */}
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-pitch shadow-sm">
        <Mark className="h-7 w-7" />
      </div>

      <h2 id="auth-title" className="text-center font-display text-2xl font-bold tracking-tight">
        {heading}
      </h2>
      <p className="mt-1.5 mb-5 text-center text-sm text-mist">{subtitle}</p>

      {/* Login method selector: Password | OTP */}
      {!isSignup && !resetMode && (
        <div
          role="tablist"
          aria-label="Login method"
          className="mb-4 grid w-full grid-cols-2 gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={loginMethod === 'password'}
            onClick={() => switchLoginMethod('password')}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              loginMethod === 'password'
                ? 'border-cream bg-cream text-pitch'
                : 'border-line bg-pitch text-mist hover:text-cream'
            }`}
          >
            Password login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={loginMethod === 'otp'}
            onClick={() => switchLoginMethod('otp')}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              loginMethod === 'otp'
                ? 'border-cream bg-cream text-pitch'
                : 'border-line bg-pitch text-mist hover:text-cream'
            }`}
          >
            OTP login
          </button>
        </div>
      )}

      {/* Fields */}
      <div className="flex w-full flex-col items-center gap-3">
        {isCodeStep ? (
          <>
            <OtpInput
              ref={otpRef}
              length={6}
              groupEvery={3}
              autoFocus
              disabled={submitting}
              status={otpStatus}
              errorMessage={error}
              successMessage="Code verified."
              hint="Enter or paste the 6-digit code."
              onChange={(val) => {
                setCode(val);
                if (otpStatus !== 'idle') setOtpStatus('idle');
                if (error) setError('');
              }}
              onComplete={(val) => verifyEnteredCode(val)}
            />
            {isResetCode && (
              <div className="relative mt-1 w-full">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mist">
                  <Lock className="h-4 w-4" />
                </span>
                <input
                  aria-label="New password"
                  placeholder="New password (min 8 chars)"
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}
          </>
        ) : (
          <>
            {isSignup && (
              <div className="relative w-full">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mist">
                  <User className="h-4 w-4" />
                </span>
                <input
                  aria-label="Full name"
                  placeholder="Full name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            <div className="relative w-full">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mist">
                <Mail className="h-4 w-4" />
              </span>
              <input
                aria-label="Email address"
                placeholder="Email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>

            {!resetMode && (isSignup || loginMethod === 'password') && (
              <div className="relative w-full">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mist">
                  <Lock className="h-4 w-4" />
                </span>
                <input
                  aria-label={isSignup ? 'Create password' : 'Password'}
                  placeholder={isSignup ? 'Create password (min 8 chars)' : 'Password'}
                  type="password"
                  minLength={8}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            {!isSignup && !resetMode && loginMethod === 'password' && (
              <div className="flex w-full justify-end">
                <button
                  type="button"
                  onClick={openResetMode}
                  className="text-xs font-semibold text-lime hover:underline"
                >
                  Forgot / reset password?
                </button>
              </div>
            )}
          </>
        )}

        {!isCodeStep && error && (
          <p role="alert" className="w-full rounded-xl bg-danger/12 px-3 py-2 text-xs font-medium text-danger">
            {error}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="mt-5 w-full rounded-xl bg-cream py-2.5 text-sm font-semibold text-pitch transition hover:opacity-90 disabled:opacity-60"
      >
        {submitLabel}
      </button>

      {resetMode && (
        <div className="mt-3.5 flex w-full items-center justify-between gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setResetMode(false);
              setResetStep('email');
              setNewPassword('');
              resetCodeState();
            }}
            className="text-mist hover:text-cream"
          >
            Back to login
          </button>

          {resetStep === 'code' && (
            <button
              type="button"
              disabled={resendWait > 0 || resending || submitting}
              onClick={handleResend}
              className="text-lime hover:underline disabled:cursor-not-allowed disabled:opacity-55 disabled:no-underline"
            >
              {resending
                ? 'Sending…'
                : resendWait > 0
                  ? `Resend code (${resendWait}s)`
                  : 'Resend code'}
            </button>
          )}
        </div>
      )}

      {!resetMode && isCodeStep && (
        <div className="mt-3.5 flex w-full items-center justify-between gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              if (isSignup) setSignupStep('details');
              else setOtpStep('email');
              resetCodeState();
            }}
            className="text-mist hover:text-cream"
          >
            Use a different email
          </button>

          <button
            type="button"
            disabled={resendWait > 0 || resending || submitting}
            onClick={handleResend}
            className="text-lime hover:underline disabled:cursor-not-allowed disabled:opacity-55 disabled:no-underline"
          >
            {resending
              ? 'Sending…'
              : resendWait > 0
                ? `Resend code (${resendWait}s)`
                : 'Resend code'}
          </button>
        </div>
      )}
    </form>
  );
}

export default CleanSignInCard;
