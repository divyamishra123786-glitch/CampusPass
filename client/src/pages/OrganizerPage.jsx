import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Edit3, Plus, QrCode, Trash2, Users } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatEventDate, formatEventTimeRange } from '../utils/format';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AttendeePanel } from '../components/AttendeePanel';
import { CheckinPanel } from '../components/CheckinPanel';

export function OrganizerPage() {
  const { addToast } = useToast();
  const [tab, setTab] = useState('overview');
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedEventId, setSelectedEventId] = useState('');
  const [attendees, setAttendees] = useState([]);
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [attendeesLoading, setAttendeesLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [checkinEventId, setCheckinEventId] = useState('');
  const [ticketCodeInput, setTicketCodeInput] = useState('');
  const [checkinBusy, setCheckinBusy] = useState(false);
  const [checkinFeedback, setCheckinFeedback] = useState(null);
  const checkinInputRef = useRef(null);

  const loadOrganizerEvents = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/api/organizer/events');
      setEvents(data.events);
    } catch (err) {
      setError(err.message || 'Could not load organizer events');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrganizerEvents();
  }, []);

  useEffect(() => {
    if (tab === 'checkin') {
      checkinInputRef.current?.focus();
    }
  }, [tab]);

  const loadAttendees = async (eventId) => {
    setSelectedEventId(eventId);
    setAttendeeSearch('');
    setAttendeesLoading(true);
    try {
      const data = await api.get(`/api/organizer/events/${eventId}/registrations`);
      setAttendees(data.registrations);
    } catch (err) {
      addToast(err.message || 'Could not load attendees', 'error');
    } finally {
      setAttendeesLoading(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/api/events/${deleteTarget._id}`);
      setEvents((prev) => prev.filter((e) => e._id !== deleteTarget._id));
      if (selectedEventId === deleteTarget._id) {
        setSelectedEventId('');
        setAttendees([]);
      }
      addToast('Event deleted.');
      setDeleteTarget(null);
    } catch (err) {
      addToast(err.message || 'Could not delete event', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleCheckin = async (e) => {
    e.preventDefault();
    const code = ticketCodeInput.trim().toUpperCase();
    if (!code) return;

    setCheckinBusy(true);
    try {
      const payload = { code };
      if (checkinEventId) payload.eventId = checkinEventId;

      const data = await api.post('/api/organizer/checkin', payload);
      setCheckinFeedback({
        ok: true,
        title: `Checked in: ${data.registration.attendee.name}`,
        detail: `${data.registration.event.title} (${data.registration.ticketCode})`,
      });
      setTicketCodeInput('');
      loadOrganizerEvents();
    } catch (err) {
      setCheckinFeedback({
        ok: false,
        title: 'Check-in failed',
        detail: err.message || 'Invalid ticket code',
      });
      setTicketCodeInput('');
    } finally {
      setCheckinBusy(false);
      setTimeout(() => checkinInputRef.current?.focus(), 0);
    }
  };

  const totalEvents = events.length;
  const totalRegistrations = events.reduce((sum, e) => sum + (e.registeredCount || 0), 0);
  const totalCheckIns = events.reduce((sum, e) => sum + (e.checkedInCount || 0), 0);
  const totalCapacity = events.reduce((sum, e) => sum + (e.capacity || 0), 0);
  const avgFillRate =
    totalCapacity > 0 ? Math.round((totalRegistrations / totalCapacity) * 100) : 0;

  const selectedEvent = events.find((e) => e._id === selectedEventId);

  return (
    <div className="container">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <div>
          <h1>Organizer studio</h1>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            Manage your events, track seat fill rates, and check attendees in at the door.
          </p>
        </div>
        <Link to="/organizer/events/new" className="btn btn-primary">
          <Plus size={18} aria-hidden="true" />
          <span>Create event</span>
        </Link>
      </div>

      <div
        role="tablist"
        aria-label="Organizer sections"
        style={{
          display: 'flex',
          gap: '0.5rem',
          borderBottom: '1px solid var(--border-subtle)',
          paddingBottom: '0.75rem',
          marginBottom: '1.75rem',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'overview'}
          className={`btn ${tab === 'overview' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('overview')}
        >
          <BarChart3 size={16} aria-hidden="true" />
          <span>Overview</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'events'}
          className={`btn ${tab === 'events' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('events')}
        >
          <Users size={16} aria-hidden="true" />
          <span>Events</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'checkin'}
          className={`btn ${tab === 'checkin' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('checkin')}
        >
          <QrCode size={16} aria-hidden="true" />
          <span>Check-in</span>
        </button>
      </div>

      {error && (
        <div className="alert-banner error" role="alert">
          {error}
        </div>
      )}

      {loading && events.length === 0 ? (
        <div className="skeleton" style={{ height: 260 }} />
      ) : tab === 'overview' ? (
        <div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '1rem',
              marginBottom: '2rem',
            }}
          >
            {[
              { label: 'Events', value: totalEvents },
              { label: 'Total registrations', value: totalRegistrations },
              { label: 'Door check-ins', value: totalCheckIns },
              { label: 'Average fill rate', value: `${avgFillRate}%` },
            ].map((stat) => (
              <div
                key={stat.label}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '1.25rem',
                }}
              >
                <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '0.35rem' }}>
                  {stat.label}
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 800,
                    fontSize: '2rem',
                  }}
                >
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          <section
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: '1.5rem',
            }}
          >
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>
              Registrations vs capacity
            </h2>

            {events.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>
                Create your first event to see registration capacity metrics here.
              </p>
            ) : (
              <>
                <div style={{ overflowX: 'auto' }}>
                  <svg
                    viewBox={`0 0 640 ${Math.max(140, events.length * 52 + 24)}`}
                    width="100%"
                    role="img"
                    aria-labelledby="chart-title"
                    style={{ minWidth: 320, display: 'block' }}
                  >
                    <title id="chart-title">
                      Bar chart comparing registered attendees to event capacity
                    </title>
                    {events.map((ev, index) => {
                      const y = 16 + index * 52;
                      const maxBarWidth = 360;
                      const regRatio = Math.min(1, (ev.registeredCount || 0) / Math.max(1, ev.capacity));
                      const regWidth = Math.max(2, Math.round(regRatio * maxBarWidth));

                      return (
                        <g key={ev._id} transform={`translate(0, ${y})`}>
                          <text x="0" y="15" fill="currentColor" fontSize="13" fontWeight="600">
                            {ev.title.length > 26 ? `${ev.title.slice(0, 25)}...` : ev.title}
                          </text>
                          <rect
                            x="200"
                            y="2"
                            width={maxBarWidth}
                            height="18"
                            rx="5"
                            fill="rgba(255,255,255,0.08)"
                            stroke="var(--border-strong)"
                          />
                          <rect
                            x="200"
                            y="2"
                            width={regWidth}
                            height="18"
                            rx="5"
                            fill={ev.accent || '#ff9f1c'}
                            className="chart-bar-grow"
                          />
                          <text
                            x="572"
                            y="15"
                            fill="var(--text-muted)"
                            fontSize="12"
                            fontFamily="var(--font-mono)"
                          >
                            {ev.registeredCount}/{ev.capacity}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <ul className="sr-only">
                  {events.map((ev) => (
                    <li key={ev._id}>
                      {ev.title}: {ev.registeredCount} registered out of {ev.capacity} capacity,{' '}
                      {ev.checkedInCount} checked in.
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      ) : tab === 'events' ? (
        <div style={{ display: 'grid', gap: '1.5rem' }}>
          {events.length === 0 ? (
            <div className="empty-state">
              <h2>No events created yet</h2>
              <p>Create an event to start issuing QR tickets.</p>
              <Link to="/organizer/events/new" className="btn btn-primary">
                Create event
              </Link>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {events.map((ev) => (
                <div
                  key={ev._id}
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    borderLeft: `5px solid ${ev.accent || '#ff9f1c'}`,
                    borderRadius: 'var(--radius-md)',
                    padding: '1.25rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '1rem',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                      <h3 style={{ margin: 0 }}>{ev.title}</h3>
                      {!ev.published && (
                        <span
                          style={{
                            fontSize: '0.78rem',
                            padding: '0.15rem 0.5rem',
                            borderRadius: 999,
                            background: 'rgba(232,63,139,0.2)',
                            color: 'var(--accent-magenta)',
                            fontWeight: 600,
                          }}
                        >
                          Draft
                        </span>
                      )}
                    </div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.3rem' }}>
                      {formatEventDate(ev.startsAt)} {formatEventTimeRange(ev.startsAt, ev.endsAt)} —{' '}
                      {ev.venue}
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.85rem',
                        marginTop: '0.4rem',
                      }}
                    >
                      {ev.registeredCount}/{ev.capacity} registered, {ev.checkedInCount || 0} checked in
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => loadAttendees(ev._id)}
                    >
                      <Users size={16} aria-hidden="true" />
                      <span>Attendees</span>
                    </button>
                    <Link to={`/organizer/events/${ev._id}/edit`} className="btn btn-secondary">
                      <Edit3 size={16} aria-hidden="true" />
                      <span>Edit</span>
                    </Link>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => setDeleteTarget(ev)}
                      aria-label={`Delete ${ev.title}`}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <AttendeePanel
            event={selectedEvent}
            attendees={attendees}
            loading={attendeesLoading}
            search={attendeeSearch}
            onSearchChange={setAttendeeSearch}
          />
        </div>
      ) : (
        <CheckinPanel
          events={events}
          checkinEventId={checkinEventId}
          onEventChange={setCheckinEventId}
          ticketCodeInput={ticketCodeInput}
          onCodeChange={setTicketCodeInput}
          onSubmit={handleCheckin}
          busy={checkinBusy}
          feedback={checkinFeedback}
          inputRef={checkinInputRef}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this event?"
        message={
          deleteTarget
            ? `Deleting "${deleteTarget.title}" will also remove all its registrations. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete event"
        cancelLabel="Keep event"
        danger
        busy={deleting}
        onConfirm={handleDeleteEvent}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
