import { Component, useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { ScreenMessage } from './components/AppShell.jsx';
import { ScribbleTransition } from './components/ui/ScribbleTransition.jsx';
import NotFoundPage from './components/ui/PageNotFound.jsx';
import { Home } from './pages/Home.jsx';
import { Login } from './pages/Login.jsx';
import { MatchCentre } from './pages/MatchCentre.jsx';
import { MatchChat } from './pages/MatchChat.jsx';
import { Matches } from './pages/Matches.jsx';
import { News } from './pages/News.jsx';
import { Profile } from './pages/Profile.jsx';
import { Settings } from './pages/Settings.jsx';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-4">
          <h1 className="font-display text-3xl font-bold text-cream">Something went wrong</h1>
          <p className="rounded-2xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
            {this.state.error.message || 'Unexpected render error'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-lime px-5 py-2.5 text-sm font-semibold text-pitch"
          >
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <ScreenMessage loading title="Checking your session" detail="Looking up the token saved in this browser." />;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}

export default function App() {
  const location = useLocation();
  const [displayLocation, setDisplayLocation] = useState(location);
  const [transitionActive, setTransitionActive] = useState(false);
  const [transitionKey, setTransitionKey] = useState(0);
  const pendingLocationRef = useRef(location);
  const activeRef = useRef(false);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (location.pathname === pendingLocationRef.current.pathname) return;
    pendingLocationRef.current = location;

    // If a transition is already mid-flight (e.g. RequireAuth redirect),
    // update the underlying route without restarting and locking the overlay.
    if (activeRef.current) {
      setDisplayLocation(location);
      return;
    }

    activeRef.current = true;
    setTransitionKey((k) => k + 1);
    setTransitionActive(true);
  }, [location]);

  const handleMidpoint = useCallback(() => {
    setDisplayLocation(pendingLocationRef.current);
    window.scrollTo(0, 0);
  }, []);

  const handleComplete = useCallback(() => {
    activeRef.current = false;
    setTransitionActive(false);
  }, []);

  return (
    <ErrorBoundary>
      <ScribbleTransition
        active={transitionActive}
        transitionKey={transitionKey}
        color="#FB542B"
        onMidpoint={handleMidpoint}
        onComplete={handleComplete}
      />
      <Routes location={displayLocation}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/matches" element={<RequireAuth><Matches /></RequireAuth>} />
        <Route path="/matches/:id" element={<RequireAuth><MatchCentre /></RequireAuth>} />
        <Route path="/matches/:id/chat" element={<RequireAuth><MatchChat /></RequireAuth>} />
        <Route path="/news" element={<RequireAuth><News /></RequireAuth>} />
        <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
        <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </ErrorBoundary>
  );
}
