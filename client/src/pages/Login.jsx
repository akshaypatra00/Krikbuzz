import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Mark } from '../components/Brand.jsx';
import { ScreenMessage } from '../components/AppShell.jsx';
import { CleanSignInCard } from '../components/ui/CleanSignInCard.jsx';

export function Login() {
  const { user, loading, login, requestCode, verifyCode, requestPasswordReset, resetPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (loading) {
    return <ScreenMessage loading title="Checking your session" detail="Looking up the token saved in this browser." />;
  }

  if (user) {
    return <Navigate to="/matches" replace />;
  }

  function goMatches() {
    const next = location.state?.from;
    navigate(next && next !== '/login' ? next : '/matches', { replace: true });
  }

  async function handlePasswordLogin({ email, password }) {
    await login({ email, password });
    goMatches();
  }

  async function handleRequestCode({ email, name, password, mode }) {
    await requestCode({ email, name, password, mode });
  }

  async function handleVerifyCode({ email, code }) {
    await verifyCode({ email, code });
    goMatches();
  }

  async function handleRequestPasswordReset({ email }) {
    await requestPasswordReset({ email });
  }

  async function handleResetPassword({ email, code, password }) {
    await resetPassword({ email, code, password });
    goMatches();
  }

  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-5xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1.1fr_0.9fr]">
      <section>
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-lime">
          <Mark className="h-6 w-6" />
          Krikbuzz
        </p>
        <h1 className="mt-4 max-w-xl font-display text-5xl font-extrabold leading-[0.95] text-cream sm:text-6xl">
          Take a seat on the boundary.
        </h1>
        <p className="mt-4 max-w-md text-lg text-mist">
          The server bowls a ball every few seconds. Sign in with a code from your email and the score updates on its own.
        </p>
      </section>

      <CleanSignInCard
        onPasswordLogin={handlePasswordLogin}
        onRequestCode={handleRequestCode}
        onVerifyCode={handleVerifyCode}
        onRequestPasswordReset={handleRequestPasswordReset}
        onResetPassword={handleResetPassword}
      />
    </div>
  );
}
