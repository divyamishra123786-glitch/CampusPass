import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="container">
      <div className="empty-state" style={{ maxWidth: 520, margin: '3rem auto' }}>
        <h1 style={{ fontSize: '3.5rem', marginBottom: '0.25rem' }}>404</h1>
        <h2>Page not found</h2>
        <p>The ticket stub or page you were looking for is not here.</p>
        <Link to="/" className="btn btn-primary">
          Back to events
        </Link>
      </div>
    </div>
  );
}
