import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import {
  EVENT_ACCENTS,
  EVENT_CATEGORIES,
  formatDateTimeLocalInput,
} from '../utils/format';
import { TicketCard } from '../components/TicketCard';

function defaultStartLocal() {
  const d = new Date(Date.now() + 48 * 3600 * 1000);
  d.setMinutes(0, 0, 0);
  return formatDateTimeLocalInput(d.toISOString());
}

function defaultEndLocal() {
  const d = new Date(Date.now() + 50 * 3600 * 1000);
  d.setMinutes(0, 0, 0);
  return formatDateTimeLocalInput(d.toISOString());
}

export function EventEditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Tech');
  const [venue, setVenue] = useState('');
  const [startsAt, setStartsAt] = useState(defaultStartLocal);
  const [endsAt, setEndsAt] = useState(defaultEndLocal);
  const [capacity, setCapacity] = useState(50);
  const [accent, setAccent] = useState(EVENT_ACCENTS[0].hex);
  const [published, setPublished] = useState(true);
  const [registeredCount, setRegisteredCount] = useState(0);

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEditing) return;
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const data = await api.get(`/api/events/${id}`);
        if (!active) return;
        const ev = data.event;
        setTitle(ev.title);
        setDescription(ev.description);
        setCategory(ev.category);
        setVenue(ev.venue);
        setStartsAt(formatDateTimeLocalInput(ev.startsAt));
        setEndsAt(formatDateTimeLocalInput(ev.endsAt));
        setCapacity(ev.capacity);
        setAccent(ev.accent);
        setPublished(ev.published);
        setRegisteredCount(ev.registeredCount || 0);
      } catch (err) {
        if (active) setError(err.message || 'Could not load event');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, isEditing]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const startIso = new Date(startsAt).toISOString();
    const endIso = new Date(endsAt).toISOString();
    if (new Date(endIso) <= new Date(startIso)) {
      setError('End time must be after start time.');
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      category,
      venue: venue.trim(),
      startsAt: startIso,
      endsAt: endIso,
      capacity: Number(capacity),
      accent,
      published,
    };

    setSaving(true);
    try {
      if (isEditing) {
        await api.patch(`/api/events/${id}`, payload);
        addToast('Event updated.');
      } else {
        await api.post('/api/events', payload);
        addToast('Event created.');
      }
      navigate('/organizer');
    } catch (err) {
      setError(err.message || 'Could not save event');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <div className="skeleton" style={{ height: 320 }} />
      </div>
    );
  }

  const previewEvent = {
    title: title || 'Your event title',
    category,
    venue: venue || 'Campus venue',
    startsAt: startsAt ? new Date(startsAt).toISOString() : new Date().toISOString(),
    endsAt: endsAt ? new Date(endsAt).toISOString() : new Date().toISOString(),
    capacity: Number(capacity) || 50,
    registeredCount,
    accent,
  };

  return (
    <div className="container">
      <Link
        to="/organizer"
        className="nav-link"
        style={{ paddingLeft: 0, marginBottom: '1rem', display: 'inline-flex' }}
      >
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Back to organizer studio</span>
      </Link>

      <h1 style={{ marginBottom: '1.5rem' }}>
        {isEditing ? 'Edit event' : 'Create event'}
      </h1>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '2rem',
          alignItems: 'start',
        }}
      >
        <form
          onSubmit={handleSubmit}
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: '1.75rem',
          }}
        >
          {error && (
            <div className="alert-banner error" role="alert">
              {error}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="ev-title" className="form-label">
              Event title
            </label>
            <input
              id="ev-title"
              type="text"
              className="form-input"
              minLength={3}
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="ev-category" className="form-label">
              Category
            </label>
            <select
              id="ev-category"
              className="form-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="ev-venue" className="form-label">
              Venue
            </label>
            <input
              id="ev-venue"
              type="text"
              className="form-input"
              minLength={2}
              maxLength={120}
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              required
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '0.85rem',
            }}
          >
            <div className="form-group">
              <label htmlFor="ev-start" className="form-label">
                Starts at
              </label>
              <input
                id="ev-start"
                type="datetime-local"
                className="form-input"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="ev-end" className="form-label">
                Ends at
              </label>
              <input
                id="ev-end"
                type="datetime-local"
                className="form-input"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="ev-capacity" className="form-label">
              Capacity
            </label>
            <input
              id="ev-capacity"
              type="number"
              className="form-input"
              min={Math.max(1, registeredCount)}
              max={5000}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <span className="form-label">Ticket accent color</span>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
              {EVENT_ACCENTS.map((item) => (
                <button
                  key={item.hex}
                  type="button"
                  onClick={() => setAccent(item.hex)}
                  aria-label={`${item.name} accent`}
                  aria-pressed={accent === item.hex}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    background: item.hex,
                    border: accent === item.hex ? '3px solid var(--text-primary)' : '2px solid transparent',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="ev-desc" className="form-label">
              Description
            </label>
            <textarea
              id="ev-desc"
              className="form-textarea"
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              marginBottom: '1.25rem',
              cursor: 'pointer',
              minHeight: 44,
            }}
          >
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              style={{ width: 20, height: 20 }}
            />
            <span>Published (visible to students)</span>
          </label>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEditing ? 'Save changes' : 'Publish event'}
          </button>
        </form>

        <div style={{ position: 'sticky', top: '5.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.75rem', color: 'var(--text-muted)' }}>
            Live ticket preview
          </h2>
          <TicketCard event={previewEvent} isPreview />
        </div>
      </div>
    </div>
  );
}
