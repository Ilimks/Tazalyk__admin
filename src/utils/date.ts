export const BUSINESS_TIME_ZONE = 'Asia/Bishkek';

export const localToday = (date: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

const BUSINESS_OFFSET = '+06:00';

const businessParts = (date: Date) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: BUSINESS_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value]),
  );

export const toBusinessInput = (iso: string): string => {
  if (!iso) return '';
  const parts = businessParts(new Date(iso));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
};

export const fromBusinessInput = (value: string): string => (value ? `${value}:00${BUSINESS_OFFSET}` : '');

export const formatBusinessDateTime = (iso: string): string => {
  const parts = businessParts(new Date(iso));
  return `${parts.day}.${parts.month}.${parts.year}, ${parts.hour}:${parts.minute}`;
};

export const formatBusinessDate = (iso: string): string => {
  const parts = businessParts(new Date(iso));
  return `${parts.day}.${parts.month}.${parts.year}`;
};
