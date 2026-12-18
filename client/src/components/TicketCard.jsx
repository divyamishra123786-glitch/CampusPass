import { Link } from 'react-router-dom';
import { Calendar, MapPin } from 'lucide-react';
import { formatEventDate, formatEventTimeRange, formatStubDate } from '../utils/format';

export function TicketCard({
  event,
  registration = null,
  isPreview = false,
  actions = null,
  className = '',
}) {
  if (!event) return null;

  const { month, day } = formatStubDate(event.startsAt);
  const seatsLeft =
    event.seatsLeft !== undefined
      ? event.seatsLeft
      : Math.max(0, (event.capacity || 0) - (event.registeredCount || 0));
  const isFull = seatsLeft <= 0;
  const hasEnded = event.endsAt && new Date(event.endsAt) <= new Date();

  const cardContent = (
    <article
      className={`ticket-card ${isPreview ? '' : 'interactive'} ${className}`}
      style={{ '--event-accent': event.accent || '#ff9f1c' }}
    >
      <div className="ticket-main">
        <div>
          <div className="ticket-header-row">
            <span className="ticket-category">{event.category}</span>
            {registration ? (
              <span className="ticket-seats">
                <span className="status-dot" aria-hidden="true" />
                <span>{registration.checkedInAt ? 'Checked in' : 'Confirmed'}</span>
              </span>
            ) : (
              <span className="ticket-seats">
                <span className={`status-dot ${isFull ? 'full' : ''}`} aria-hidden="true" />
                <span>
                  {hasEnded
                    ? 'Ended'
                    : isFull
                    ? 'Sold out'
                    : `${seatsLeft} ${seatsLeft === 1 ? 'seat' : 'seats'} left`}
                </span>
              </span>
            )}
          </div>

          <h3 className="ticket-title" style={{ marginTop: '0.6rem' }}>
            {event.title || 'Untitled event'}
          </h3>
        </div>

        <div className="ticket-meta">
          <div className="ticket-meta-item">
            <Calendar size={14} aria-hidden="true" />
            <span>
              {formatEventDate(event.startsAt)} {formatEventTimeRange(event.startsAt, event.endsAt)}
            </span>
          </div>
          <div className="ticket-meta-item">
            <MapPin size={14} aria-hidden="true" />
            <span>{event.venue || 'Campus venue'}</span>
          </div>
        </div>

        {(actions || registration) && (
          <div className="ticket-footer">
            {registration ? (
              <span className="ticket-code-mono">{registration.ticketCode}</span>
            ) : (
              <span />
            )}
            {actions}
          </div>
        )}
      </div>

      {registration ? (
        <div className="ticket-stub with-qr">
          <img
            src={`/api/registrations/${registration._id}/qr`}
            alt="QR code for your event ticket"
            className="ticket-qr-img"
            loading="lazy"
          />
          <span className="ticket-stub-sub">
            {month} {day}
          </span>
        </div>
      ) : (
        <div className="ticket-stub">
          <span className="ticket-stub-date">
            {month} {day}
          </span>
          <span className="ticket-stub-sub">ADMIT ONE</span>
        </div>
      )}
    </article>
  );

  if (isPreview || registration || !event._id) {
    return cardContent;
  }

  return (
    <Link to={`/events/${event._id}`} className="ticket-link">
      {cardContent}
    </Link>
  );
}
