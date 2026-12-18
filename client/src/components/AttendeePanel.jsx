import { Download, Search } from 'lucide-react';

export function AttendeePanel({
  event,
  attendees,
  loading,
  search,
  onSearchChange,
}) {
  if (!event) return null;

  const filtered = attendees.filter((a) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q) ||
      a.ticketCode.toLowerCase().includes(q)
    );
  });

  return (
    <section
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-strong)',
        borderRadius: 'var(--radius-lg)',
        padding: '1.5rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1rem',
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>Attendees: {event.title}</h2>
          <p style={{ color: 'var(--text-muted)', margin: '0.25rem 0 0' }}>
            {attendees.length} active registrations
          </p>
        </div>

        <a
          href={`/api/organizer/events/${event._id}/export.csv`}
          className="btn btn-primary"
          download
        >
          <Download size={16} aria-hidden="true" />
          <span>Export CSV</span>
        </a>
      </div>

      <div style={{ position: 'relative', maxWidth: 360, marginBottom: '1rem' }}>
        <label htmlFor="attendee-search" className="sr-only">
          Search attendees
        </label>
        <Search
          size={16}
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
          id="attendee-search"
          type="search"
          className="form-input"
          style={{ paddingLeft: '2.35rem' }}
          placeholder="Search by name, email, or code"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 120 }} />
      ) : filtered.length === 0 ? (
        <p style={{ color: 'var(--text-muted)' }}>No matching attendees.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-strong)' }}>
                <th style={{ padding: '0.6rem 0.5rem' }}>Name</th>
                <th style={{ padding: '0.6rem 0.5rem' }}>Email</th>
                <th style={{ padding: '0.6rem 0.5rem' }}>Ticket code</th>
                <th style={{ padding: '0.6rem 0.5rem' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a._id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td style={{ padding: '0.65rem 0.5rem', fontWeight: 600 }}>{a.name}</td>
                  <td style={{ padding: '0.65rem 0.5rem', color: 'var(--text-muted)' }}>
                    {a.email}
                  </td>
                  <td
                    style={{
                      padding: '0.65rem 0.5rem',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {a.ticketCode}
                  </td>
                  <td style={{ padding: '0.65rem 0.5rem' }}>
                    {a.checkedInAt ? (
                      <span style={{ color: 'var(--accent-teal)', fontWeight: 600 }}>
                        Checked in
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>Registered</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
