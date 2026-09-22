import { lazy, Suspense, useState } from 'react';
import { NavLink, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.js';
import { errorMessage } from './api.js';
import { AuthPage } from './pages/AuthPage.js';
import { DiscoverPage } from './pages/DiscoverPage.js';
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage.js').then((module) => ({
    default: module.ProfilePage,
  })),
);
import { MatchesPage } from './pages/MatchesPage.js';
function Layout() {
  const { user, logout } = useAuth();
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  if (!user) return <Navigate to="/login" replace />;
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <NavLink to="/discover" className="brand">
          <span className="brand-mark">f.</span> FounderMatch
        </NavLink>
        <nav aria-label="Main navigation">
          <NavLink to="/discover">Discover</NavLink>
          <NavLink to="/matches">Matches</NavLink>
          <NavLink to="/profile">My profile</NavLink>
        </nav>
        <button
          className="quiet"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              await logout();
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          Sign out
        </button>
      </header>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      <main id="main" className="main" tabIndex={-1}>
        <Outlet key={user.id} />
      </main>
      <footer className="site-footer">
        FounderMatch <span>Good companies start with good conversations.</span>
      </footer>
    </>
  );
}
export function App() {
  const { user } = useAuth();
  return (
    <Suspense
      fallback={
        <main className="boot" role="status">
          Opening page…
        </main>
      }
    >
      <Routes>
        <Route
          path="/login"
          element={user ? <Navigate to="/discover" replace /> : <AuthPage />}
        />
        <Route
          path="/register"
          element={
            user ? <Navigate to="/profile" replace /> : <AuthPage register />
          }
        />
        <Route element={<Layout />}>
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/matches" element={<MatchesPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route
          path="*"
          element={<Navigate to={user ? '/discover' : '/login'} replace />}
        />
      </Routes>
    </Suspense>
  );
}
