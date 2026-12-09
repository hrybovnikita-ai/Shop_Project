import { Navigate, useLocation } from 'react-router-dom';

export default function ProtectedRoute({ user, authReady, children }) {
  const location = useLocation();

  if (!authReady) {
    return (
      <main className="auth-page" aria-busy="true">
        <section className="auth-card" aria-label="Loading session">
          <p className="auth-subtitle" style={{ marginBottom: 0 }}>
            Checking your session...
          </p>
        </section>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/account" replace state={{ from: location.pathname + location.search }} />;
  }

  return children;
}
