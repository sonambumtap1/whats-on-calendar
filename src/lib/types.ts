export const EVENT_TYPES = ['Festival', 'Event', 'Tourism Activity'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type EventStatus = 'Pending' | 'Approved' | 'Rejected';

export const SHEET_HEADERS = [
  'ID',
  'Title',
  'Type',
  'StartDate',
  'EndDate',
  'StartTime',
  'EndTime',
  'Venue',
  'Description',
  'Organizer',
  'Contact',
  'Link',
  'CreatedAt',
  'Status',
  'ReviewNote',
  'ReviewedAt',
] as const;

export const FIELD_LIMITS = {
  titleMin: 1,
  titleMax: 150,
  venueMax: 200,
  descriptionMax: 2000,
  organizerMax: 160,
  contactMax: 160,
  linkMax: 500,
  reviewNoteMax: 500,
} as const;

export const FIELD_PATTERNS = {
  date: /^\d{4}-\d{2}-\d{2}$/,
  time: /^([01]\d|2[0-3]):[0-5]\d$|^$/,
  link: /^https?:\/\/.+|^$/,
} as const;

export interface CalendarEvent {
  id: string;
  rowNumber?: number;
  title: string;
  type: EventType;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  description: string;
  organizer: string;
  contact: string;
  link: string;
  createdAt: string;
  status: EventStatus;
  reviewNote: string;
  reviewedAt: string;
}

export interface EventDraft {
  title: string;
  type: EventType | '';
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  description: string;
  organizer: string;
  contact: string;
  link: string;
}

export const TYPE_CONFIG: Record<
  EventType,
  {
    color: string;
    softBg: string;
    barClass: string;
    textClass: string;
    borderClass: string;
    image: string;
    summary: string;
  }
> = {
  Festival: {
    color: '#A63429',
    softBg: '#FBF0EE',
    barClass: 'bg-festival text-white hover:opacity-90',
    textClass: 'text-festival',
    borderClass: 'border-festival/25',
    image: '/src/assets/images/gmc_festival_tshechu_1797621943249.jpg',
    summary: 'Sacred Tshechus, masked dances, and seasonal celebrations.',
  },
  Event: {
    color: '#1F5E85',
    softBg: '#EEF4F8',
    barClass: 'bg-event text-white hover:opacity-90',
    textClass: 'text-event',
    borderClass: 'border-event/25',
    image: '/src/assets/images/gmc_community_event_1797621943148.jpg',
    summary: 'Conferences, craft exhibitions, music, and civic gatherings.',
  },
  'Tourism Activity': {
    color: '#246A4B',
    softBg: '#EEF6F2',
    barClass: 'bg-tourism text-white hover:opacity-90',
    textClass: 'text-tourism',
    borderClass: 'border-tourism/25',
    image: '/src/assets/images/gmc_tourism_trail_1797621944161.jpg',
    summary: 'Guided forest trails, wellness retreats, and heritage walks.',
  },
};

export const HERO_IMAGE = '/src/assets/images/gmc_hero_valley_1797621943074.jpg';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function getTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Thimphu',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return toIsoDate(new Date());
  }
}

export function getNowBhutanDateTime(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Thimphu',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const map: Record<string, string> = {};
    parts.forEach((p) => {
      map[p.type] = p.value;
    });
    return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}`;
  } catch {
    const d = new Date();
    return `${toIsoDate(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
}

export function formatLongDate(isoDate: string): string {
  if (!isoDate || !FIELD_PATTERNS.date.test(isoDate)) return isoDate;
  const dt = new Date(`${isoDate}T00:00:00`);
  return dt.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate || !FIELD_PATTERNS.date.test(isoDate)) return isoDate;
  const dt = new Date(`${isoDate}T00:00:00`);
  return dt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateRange(startDate: string, endDate: string): string {
  if (!endDate || startDate === endDate) return formatLongDate(startDate);
  return `${formatShortDate(startDate)} – ${formatLongDate(endDate)}`;
}

export function formatTimeRange(startTime: string, endTime: string): string {
  if (!startTime) return 'All day';
  if (!endTime) return startTime;
  return `${startTime} – ${endTime}`;
}

export function validateEventDraft(draft: EventDraft): string | null {
  const title = draft.title.trim();
  if (!title) return 'Title is required.';
  if (title.length > FIELD_LIMITS.titleMax) {
    return `Title must be ${FIELD_LIMITS.titleMax} characters or fewer.`;
  }
  if (!EVENT_TYPES.includes(draft.type as EventType)) {
    return 'Please choose a valid category.';
  }
  const startDate = draft.startDate.trim();
  if (!FIELD_PATTERNS.date.test(startDate)) {
    return 'Start date is required in YYYY-MM-DD format.';
  }
  const endDate = draft.endDate.trim() || startDate;
  if (!FIELD_PATTERNS.date.test(endDate)) {
    return 'End date must be in YYYY-MM-DD format.';
  }
  if (endDate < startDate) {
    return 'End date cannot be earlier than start date.';
  }
  const startTime = draft.startTime.trim();
  const endTime = draft.endTime.trim();
  if (startTime && !FIELD_PATTERNS.time.test(startTime)) {
    return 'Start time must use 24-hour HH:mm format.';
  }
  if (endTime && !FIELD_PATTERNS.time.test(endTime)) {
    return 'End time must use 24-hour HH:mm format.';
  }
  if (draft.venue.trim().length > FIELD_LIMITS.venueMax) {
    return `Venue must be ${FIELD_LIMITS.venueMax} characters or fewer.`;
  }
  if (draft.description.trim().length > FIELD_LIMITS.descriptionMax) {
    return `Description must be ${FIELD_LIMITS.descriptionMax} characters or fewer.`;
  }
  if (draft.organizer.trim().length > FIELD_LIMITS.organizerMax) {
    return `Organizer must be ${FIELD_LIMITS.organizerMax} characters or fewer.`;
  }
  if (draft.contact.trim().length > FIELD_LIMITS.contactMax) {
    return `Contact must be ${FIELD_LIMITS.contactMax} characters or fewer.`;
  }
  const link = draft.link.trim();
  if (link) {
    if (link.length > FIELD_LIMITS.linkMax) {
      return `Link must be ${FIELD_LIMITS.linkMax} characters or fewer.`;
    }
    if (!FIELD_PATTERNS.link.test(link)) {
      return 'Website link must begin with http:// or https://';
    }
  }
  return null;
}

export function buildIcsContent(event: CalendarEvent): string {
  const escIcs = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const compactDate = (isoDate: string) => isoDate.replace(/-/g, '');
  const nextDayIso = (isoDate: string) => {
    const dt = new Date(`${isoDate}T00:00:00`);
    dt.setDate(dt.getDate() + 1);
    return compactDate(toIsoDate(dt));
  };

  let dtStart: string;
  let dtEnd: string;
  if (event.startTime) {
    const sTime = event.startTime.replace(':', '') + '00';
    const eTime = (event.endTime || event.startTime).replace(':', '') + '00';
    dtStart = `DTSTART;TZID=Asia/Thimphu:${compactDate(event.startDate)}T${sTime}`;
    dtEnd = `DTEND;TZID=Asia/Thimphu:${compactDate(event.endDate || event.startDate)}T${eTime}`;
  } else {
    dtStart = `DTSTART;VALUE=DATE:${compactDate(event.startDate)}`;
    dtEnd = `DTEND;VALUE=DATE:${nextDayIso(event.endDate || event.startDate)}`;
  }

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gelephu Mindfulness City//Whats On Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.id}@gelephucalendar`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    dtStart,
    dtEnd,
    `SUMMARY:${escIcs(event.title)}`,
    event.venue ? `LOCATION:${escIcs(event.venue)}` : '',
    event.description ? `DESCRIPTION:${escIcs(event.description)}` : '',
    event.link ? `URL:${event.link}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
}

export function downloadCsv(events: CalendarEvent[]): void {
  const cell = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = events.map((e) =>
    [
      e.id,
      e.title,
      e.type,
      e.startDate,
      e.endDate,
      e.startTime,
      e.endTime,
      e.venue,
      e.description,
      e.organizer,
      e.contact,
      e.link,
      e.createdAt,
      e.status,
      e.reviewNote,
      e.reviewedAt,
    ]
      .map(cell)
      .join(',')
  );
  const blob = new Blob([[SHEET_HEADERS.join(','), ...rows].join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gmc-events-${getTodayIso()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
