import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="centered-card">
      <p className="eyebrow">404</p>
      <h1>Page not found</h1>
      <p className="muted">The page you requested does not exist in this workspace.</p>
      <Link className="btn btn-primary" to="/">
        Back to dashboard
      </Link>
    </div>
  );
}
