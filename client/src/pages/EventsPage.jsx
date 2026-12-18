import { useEffect, useRef, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { api } from '../api/client';
import { EVENT_CATEGORIES } from '../utils/format';
import { TicketCard } from '../components/TicketCard';
import { TicketSkeletonGrid } from '../components/Skeleton';

export function EventsPage() {
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [when, setWhen] = useState('upcoming');
  const [page, setPage] = useState(1);

  const searchRef = useRef(null);

  // Keyboard shortcut: "/" focuses event search
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          when,
          page: String(page),
          limit: '9',
        });
        if (q) params.set('q', q);
        if (category) params.set('category', category);

        const data = await api.get(`/api/events?${params.toString()}`);
        if (active) {
          setEvents(data.events);
          setPagination(data.pagination);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Could not load events');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [q, category, when, page]);

  return (
    <div className="container">
      <section style={{ padding: '1.5rem 0 2rem' }}>
        <h1
          style={{
            fontSize: 'clamp(2rem, 5vw, 3.25rem)',
            maxWidth: '18ch',
            marginBottom: '0.75rem',
          }}
        >
          Find something worth showing up for.
        </h1>
        <p style={{ color: 'var(--text-muted)', maxWidth: '56ch', marginBottom: '1.5rem' }}>
          Browse campus talks, hackathons, live sets, and workshops. Claim a seat and get your
          ticket with a scannable QR stub in seconds.
        </p>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.75rem',
            alignItems: 'center',
            marginBottom: '1rem',
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 440 }}>
            <label htmlFor="event-search" className="sr-only">
              Search events
            </label>
            <Search
              size={18}
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              ref={searchRef}
              id="event-search"
              type="search"
              className="form-input"
              style={{ paddingLeft: '2.5rem' }}
              placeholder="Search events or venues (press /)"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <SlidersHorizontal size={16} aria-hidden="true" style={{ color: 'var(--text-muted)' }} />
            <label htmlFor="when-filter" className="sr-only">
              Time filter
            </label>
            <select
              id="when-filter"
              className="form-select"
              style={{ width: 'auto', minWidth: 140 }}
              value={when}
              onChange={(e) => {
                setWhen(e.target.value);
                setPage(1);
              }}
            >
              <option value="upcoming">Upcoming</option>
              <option value="past">Past events</option>
              <option value="all">All events</option>
            </select>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filter by category"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <button
            type="button"
            className={`btn ${category === '' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ minHeight: 38, padding: '0.35rem 0.9rem', fontSize: '0.9rem' }}
            onClick={() => {
              setCategory('');
              setPage(1);
            }}
          >
            All
          </button>
          {EVENT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`btn ${category === cat ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: 38, padding: '0.35rem 0.9rem', fontSize: '0.9rem' }}
              onClick={() => {
                setCategory(cat);
                setPage(1);
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="alert-banner error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <TicketSkeletonGrid count={6} />
      ) : events.length === 0 ? (
        <div className="empty-state">
          <h2>No matching events</h2>
          <p>Try clearing your search or switching the category filter.</p>
          {(q || category || when !== 'upcoming') && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearchInput('');
                setQ('');
                setCategory('');
                setWhen('upcoming');
                setPage(1);
              }}
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="ticket-grid">
            {events.map((event) => (
              <TicketCard key={event._id} event={event} />
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <nav
              aria-label="Pagination"
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '0.75rem',
                marginTop: '2.25rem',
              }}
            >
              <button
                type="button"
                className="btn btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
