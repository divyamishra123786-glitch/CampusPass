export function TicketSkeletonGrid({ count = 6 }) {
  return (
    <div className="ticket-grid" aria-busy="true" aria-label="Loading events">
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className="skeleton" style={{ height: 172 }} />
      ))}
    </div>
  );
}
