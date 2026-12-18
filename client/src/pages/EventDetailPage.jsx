import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatEventDate, formatEventTimeRange } from '../utils/format';
import { TicketCard } from '../components/TicketCard';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function EventDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToast } = useToast();
  const location = useLocation();

  const [event, setEvent] = useState(null);
  const [myTicket, setMyTicket] = useState(null);
  const [justPrinted, setJustPrinted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const evData = await api.get(`/api/events/${id}`);
        if (!active) return;
        setEvent(evData.event);

        if (user) {
          const myRegs = await api.get('/api/me/registrations');
          if (!active) return;
          const match = myRegs.registrations.find(
            (r) => r.event && r.event._id === id && r.status === 'active'
          );
          setMyTicket(match || null);
        } else {
          setMyTicket(null);
        }
      } catch (err) {
        if (active) setError(err.message || 'Event not found');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, user]);

  const handleRegister = async () => {
    setActionBusy(true);
    try {
      const data = await api.post(`/api/events/${id}/register`);
      setMyTicket(data.registration);
      setJustPrinted(true);
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              registeredCount: prev.registeredCount + 1,
              seatsLeft: Math.max(0, prev.seatsLeft - 1),
            }
          : prev
      );
      addToast('Ticket issued! Show your QR code at the door.');
    } catch (err) {
      addToast(err.message || 'Could not register', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!myTicket) return;
    setActionBusy(true);
    try {
      await api.delete(`/api/registrations/${myTicket._id}`);
      setMyTicket(null);
      setJustPrinted(false);
      setConfirmCancelOpen(false);
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              registeredCount: Math.max(0, prev.registeredCount - 1),
              seatsLeft: Math.min(prev.capacity, prev.seatsLeft + 1),
            }
          : prev
      );
      addToast('Registration cancelled and seat released.');
    } catch (err) {
      addToast(err.message || 'Could not cancel registration', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ maxWidth: 820 }}>
        <div className="skeleton" style={{ height: 280 }} />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="container" style={{ maxWidth: 820 }}>
        <div className="empty-state">
          <h2>Event unavailable</h2>
          <p>{error || 'This event could not be found.'}</p>
          <Link to="/" className="btn btn-secondary">
            Back to events
          </Link>
        </div>
      </div>
    );
  }

  const fillPct = Math.min(
    100,
    Math.round(((event.registeredCount || 0) / Math.max(1, event.capacity)) * 100)
  );
  const hasEnded = new Date(event.endsAt) <= new Date();
  const isFull = event.seatsLeft <= 0;

  return (
    <div className="container" style={{ maxWidth: 840 }}>
      <Link
        to="/"
        className="nav-link"
        style={{ paddingLeft: 0, marginBottom: '1rem', display: 'inline-flex' }}
      >
        <ArrowLeft size={16} aria-hidden="true" />
        <span>All events</span>
      </Link>

      <article
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderTop: `6px solid ${event.accent || '#ff9f1c'}`,
          borderRadius: 'var(--radius-lg)',
          padding: '2rem',
          boxShadow: 'var(--shadow-surface)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
            marginBottom: '0.75rem',
          }}
        >
          <span
            style={{
              background: 'rgba(255, 159, 28, 0.16)',
              color: 'var(--accent-saffron-text)',
              padding: '0.25rem 0.75rem',
              borderRadius: '999px',
              fontWeight: 600,
              fontSize: '0.88rem',
            }}
          >
            {event.category}
          </span>
          {!event.published && (
            <span
              style={{
                background: 'rgba(232, 63, 139, 0.18)',
                color: 'var(--accent-magenta)',
                padding: '0.25rem 0.75rem',
                borderRadius: '999px',
                fontWeight: 600,
                fontSize: '0.88rem',
              }}
            >
              Draft
            </span>
          )}
        </div>

        <h1 style={{ fontSize: 'clamp(1.75rem, 4vw, 2.5rem)', marginBottom: '1rem' }}>
          {event.title}
        </h1>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.85rem',
            marginBottom: '1.5rem',
            color: 'var(--text-muted)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Calendar size={18} aria-hidden="true" />
            <span>
              {formatEventDate(event.startsAt)} {formatEventTimeRange(event.startsAt, event.endsAt)}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <MapPin size={18} aria-hidden="true" />
            <span>{event.venue}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Users size={18} aria-hidden="true" />
            <span>
              {event.seatsLeft} of {event.capacity} seats left
            </span>
          </div>
        </div>

        {/* Seats progress bar */}
        <div style={{ marginBottom: '1.5rem' }}>
          <div
            style={{
              height: 10,
              borderRadius: 999,
              background: 'var(--bg-input)',
              overflow: 'hidden',
              border: '1px solid var(--border-subtle)',
            }}
            role="progressbar"
            aria-valuenow={event.registeredCount}
            aria-valuemin={0}
            aria-valuemax={event.capacity}
            aria-label="Event seat capacity"
          >
            <div
              style={{
                width: `${fillPct}%`,
                height: '100%',
                background: isFull ? 'var(--accent-magenta)' : 'var(--accent-teal)',
                transition: 'width 300ms ease',
              }}
            />
          </div>
        </div>

        <p style={{ whiteSpace: 'pre-wrap', marginBottom: '2rem', lineHeight: 1.7 }}>
          {event.description}
        </p>

        {/* Action area */}
        {!user ? (
          <div className="alert-banner" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <span>Sign in to claim your seat and receive a QR ticket.</span>
            <Link
              to="/login"
              state={{ from: location }}
              className="btn btn-primary"
            >
              Sign in to register
            </Link>
          </div>
        ) : myTicket ? (
          <div>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>Your ticket</h2>
            <div className="ticket-printed-slot">
              <div className={justPrinted ? 'ticket-printed' : ''}>
                <TicketCard
                  event={event}
                  registration={myTicket}
                  actions={
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ minHeight: 36, padding: '0.35rem 0.75rem', fontSize: '0.85rem' }}
                      onClick={() => setConfirmCancelOpen(true)}
                      disabled={actionBusy}
                    >
                      Cancel ticket
                    </button>
                  }
                />
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={actionBusy || hasEnded || isFull || !event.published}
              onClick={handleRegister}
            >
              {actionBusy
                ? 'Issuing ticket...'
                : hasEnded
                ? 'Event has ended'
                : isFull
                ? 'Sold out'
                : 'Get free ticket'}
            </button>
            {isFull && !hasEnded && (
              <span style={{ color: 'var(--accent-magenta)', fontWeight: 600 }}>
                All {event.capacity} seats are currently claimed.
              </span>
            )}
          </div>
        )}
      </article>

      <ConfirmDialog
        open={confirmCancelOpen}
        title="Cancel your ticket?"
        message={`This will release your seat for "${event.title}". You can register again later if seats remain.`}
        confirmLabel="Cancel ticket"
        cancelLabel="Keep ticket"
        danger
        busy={actionBusy}
        onConfirm={handleConfirmCancel}
        onCancel={() => setConfirmCancelOpen(false)}
      />
    </div>
  );
}
