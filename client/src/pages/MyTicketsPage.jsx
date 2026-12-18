import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { TicketCard } from '../components/TicketCard';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TicketSkeletonGrid } from '../components/Skeleton';

export function MyTicketsPage() {
  const { addToast } = useToast();
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await api.get('/api/me/registrations');
        if (active) setRegistrations(data.registrations);
      } catch (err) {
        if (active) setError(err.message || 'Could not load your tickets');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.delete(`/api/registrations/${cancelTarget._id}`);
      setRegistrations((prev) => prev.filter((r) => r._id !== cancelTarget._id));
      addToast('Ticket cancelled.');
      setCancelTarget(null);
    } catch (err) {
      addToast(err.message || 'Could not cancel ticket', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const now = new Date();
  const upcoming = registrations.filter((r) => new Date(r.event.endsAt) >= now);
  const past = registrations.filter((r) => new Date(r.event.endsAt) < now);

  return (
    <div className="container">
      <h1 style={{ marginBottom: '0.5rem' }}>My tickets</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>
        Present your QR stub at the door for check-in.
      </p>

      {error && (
        <div className="alert-banner error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <TicketSkeletonGrid count={3} />
      ) : registrations.length === 0 ? (
        <div className="empty-state">
          <h2>No tickets yet</h2>
          <p>Browse upcoming campus events and claim a seat.</p>
          <Link to="/" className="btn btn-primary">
            Explore events
          </Link>
        </div>
      ) : (
        <>
          <section style={{ marginBottom: '2.5rem' }}>
            <h2 style={{ fontSize: '1.35rem', marginBottom: '1rem' }}>Upcoming</h2>
            {upcoming.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No upcoming tickets.</p>
            ) : (
              <div className="ticket-grid">
                {upcoming.map((reg) => (
                  <TicketCard
                    key={reg._id}
                    event={reg.event}
                    registration={reg}
                    actions={
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <Link
                          to={`/events/${reg.event._id}`}
                          className="btn btn-secondary"
                          style={{ minHeight: 34, padding: '0.25rem 0.65rem', fontSize: '0.82rem' }}
                        >
                          Details
                        </Link>
                        <button
                          type="button"
                          className="btn btn-danger"
                          style={{ minHeight: 34, padding: '0.25rem 0.65rem', fontSize: '0.82rem' }}
                          onClick={() => setCancelTarget(reg)}
                        >
                          Cancel
                        </button>
                      </div>
                    }
                  />
                ))}
              </div>
            )}
          </section>

          {past.length > 0 && (
            <section>
              <h2 style={{ fontSize: '1.35rem', marginBottom: '1rem' }}>Past</h2>
              <div className="ticket-grid" style={{ opacity: 0.85 }}>
                {past.map((reg) => (
                  <TicketCard key={reg._id} event={reg.event} registration={reg} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this ticket?"
        message={
          cancelTarget
            ? `Your seat for "${cancelTarget.event.title}" will be released.`
            : ''
        }
        confirmLabel="Cancel ticket"
        cancelLabel="Keep ticket"
        danger
        busy={cancelling}
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
