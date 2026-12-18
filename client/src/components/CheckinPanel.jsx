import { CheckCircle2, XCircle } from 'lucide-react';

export function CheckinPanel({
  events,
  checkinEventId,
  onEventChange,
  ticketCodeInput,
  onCodeChange,
  onSubmit,
  busy,
  feedback,
  inputRef,
}) {
  return (
    <section
      style={{
        maxWidth: 580,
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: '2rem',
      }}
    >
      <h2 style={{ marginBottom: '0.5rem' }}>Door check-in</h2>
      <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
        Type a 10-character ticket code or scan with a USB barcode reader. Focus stays in the input
        for rapid scanning.
      </p>

      <form onSubmit={onSubmit}>
        <div className="form-group">
          <label htmlFor="checkin-event" className="form-label">
            Event filter (optional)
          </label>
          <select
            id="checkin-event"
            className="form-select"
            value={checkinEventId}
            onChange={(e) => onEventChange(e.target.value)}
          >
            <option value="">Any of my events</option>
            {events.map((ev) => (
              <option key={ev._id} value={ev._id}>
                {ev.title}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="checkin-code" className="form-label">
            Ticket code
          </label>
          <input
            ref={inputRef}
            id="checkin-code"
            type="text"
            className="form-input"
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '1.5rem',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              minHeight: 58,
            }}
            placeholder="ABCD123456"
            value={ticketCodeInput}
            onChange={(e) => onCodeChange(e.target.value)}
            autoComplete="off"
            autoFocus
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: '100%' }}
          disabled={busy || !ticketCodeInput.trim()}
        >
          {busy ? 'Checking in...' : 'Check in attendee'}
        </button>
      </form>

      {feedback && (
        <div
          className={`alert-banner ${feedback.ok ? 'success' : 'error'}`}
          role="status"
          aria-live="polite"
          style={{ marginTop: '1.5rem', marginBottom: 0 }}
        >
          {feedback.ok ? (
            <CheckCircle2 size={22} aria-hidden="true" />
          ) : (
            <XCircle size={22} aria-hidden="true" />
          )}
          <div>
            <div style={{ fontWeight: 700 }}>{feedback.title}</div>
            <div style={{ fontSize: '0.9rem' }}>{feedback.detail}</div>
          </div>
        </div>
      )}
    </section>
  );
}
