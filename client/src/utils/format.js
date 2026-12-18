export const EVENT_CATEGORIES = ['Tech', 'Cultural', 'Sports', 'Workshop', 'Talk', 'Other'];

export const EVENT_ACCENTS = [
  { hex: '#ff9f1c', name: 'Saffron' },
  { hex: '#e83f8b', name: 'Magenta' },
  { hex: '#2ec4b6', name: 'Teal' },
  { hex: '#ff6b6b', name: 'Coral' },
  { hex: '#a855f7', name: 'Violet' },
  { hex: '#38bdf8', name: 'Sky' },
];

export function formatEventDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatEventTimeRange(startsIso, endsIso) {
  if (!startsIso) return '';
  const start = new Date(startsIso);
  const timeFmt = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  if (!endsIso) return timeFmt.format(start);
  const end = new Date(endsIso);
  return `${timeFmt.format(start)} - ${timeFmt.format(end)}`;
}

export function formatStubDate(iso) {
  if (!iso) return { month: '---', day: '--' };
  const d = new Date(iso);
  return {
    month: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(d).toUpperCase(),
    day: String(d.getDate()).padStart(2, '0'),
  };
}

export function formatDateTimeLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
