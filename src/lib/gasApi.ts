import {
  CalendarEvent,
  EVENT_TYPES,
  EventDraft,
  EventStatus,
  EventType,
  validateEventDraft,
} from './types';

export const APPS_SCRIPT_URL =
  String(import.meta.env.VITE_APPS_SCRIPT_URL || '').trim() ||
  'https://script.google.com/macros/s/AKfycbx2YBRUWcvevuXLbnqWAN6GMHaKwB7v1FG5PWt40E9t22E26c6cxAZuZT9MJhFbrjjP/exec';

export const SPREADSHEET_ID =
  String(import.meta.env.VITE_GOOGLE_SHEET_ID || '').trim() ||
  '16uU0_GYVS9KrCigk6eL_LIu7AfzuJ_NMIa6fGuA8e4o';

export const SPREADSHEET_URL = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/edit`;

function normalizeType(value: unknown): EventType {
  const raw = String(value ?? '').trim();
  if ((EVENT_TYPES as readonly string[]).includes(raw)) {
    return raw as EventType;
  }
  const lower = raw.toLowerCase();
  if (lower.includes('festival')) return 'Festival';
  if (lower.includes('tourism')) return 'Tourism Activity';
  return 'Event';
}

function normalizeStatus(value: unknown): EventStatus {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'approved') return 'Approved';
  if (raw === 'rejected') return 'Rejected';
  return 'Pending';
}

function mapEvent(raw: Record<string, unknown>): CalendarEvent {
  const startDate = String(raw.startDate ?? '').slice(0, 10);
  return {
    id: String(raw.id ?? ''),
    rowNumber: typeof raw.rowNumber === 'number' ? raw.rowNumber : undefined,
    title: String(raw.title ?? ''),
    type: normalizeType(raw.type),
    startDate,
    endDate: String(raw.endDate ?? startDate).slice(0, 10) || startDate,
    startTime: String(raw.startTime ?? '').slice(0, 5),
    endTime: String(raw.endTime ?? '').slice(0, 5),
    venue: String(raw.venue ?? ''),
    description: String(raw.description ?? ''),
    organizer: String(raw.organizer ?? ''),
    contact: String(raw.contact ?? ''),
    link: String(raw.link ?? ''),
    createdAt: String(raw.createdAt ?? ''),
    status: normalizeStatus(raw.status),
    reviewNote: String(raw.reviewNote ?? ''),
    reviewedAt: String(raw.reviewedAt ?? ''),
  };
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Could not reach Google Apps Script (${res.status}).`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      'Unexpected response from the Google Apps Script URL. Verify the deployment is set to "Who has access: Anyone" and uses the latest Code.gs.'
    );
  }
}

async function gasGet<T>(action: string): Promise<T> {
  const sep = APPS_SCRIPT_URL.includes('?') ? '&' : '?';
  const res = await fetch(`${APPS_SCRIPT_URL}${sep}action=${encodeURIComponent(action)}`, {
    method: 'GET',
    redirect: 'follow',
  });
  return parseJsonResponse<T>(res);
}

async function gasPost<T>(payload: Record<string, unknown>): Promise<T> {
  // Sending JSON as text/plain keeps it a simple CORS request so Apps Script
  // does not fail on an OPTIONS preflight.
  const res = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<T>(res);
}

export async function fetchApprovedEvents(): Promise<CalendarEvent[]> {
  const json = await gasGet<{
    ok?: boolean;
    events?: Array<Record<string, unknown>>;
    error?: string;
  }>('events');
  if (!json.ok) {
    throw new Error(json.error || 'Could not load events from Google Sheets.');
  }
  return (json.events || []).map(mapEvent);
}

export async function fetchPendingCount(): Promise<number> {
  try {
    const json = await gasGet<{ ok?: boolean; count?: number }>('pendingCount');
    if (!json.ok) return 0;
    return Number(json.count) || 0;
  } catch {
    return 0;
  }
}

export async function submitEvent(draft: EventDraft, pin: string): Promise<{ id: string }> {
  const validationError = validateEventDraft(draft);
  if (validationError) {
    throw new Error(validationError);
  }
  const cleanPin = pin.trim();
  if (!cleanPin) {
    throw new Error('Contributor PIN is required.');
  }

  const json = await gasPost<{ ok?: boolean; id?: string; error?: string }>({
    action: 'add',
    pin: cleanPin,
    data: {
      title: draft.title.trim(),
      type: draft.type,
      startDate: draft.startDate.trim(),
      endDate: draft.endDate.trim() || draft.startDate.trim(),
      startTime: draft.startTime.trim(),
      endTime: draft.endTime.trim(),
      venue: draft.venue.trim(),
      description: draft.description.trim(),
      organizer: draft.organizer.trim(),
      contact: draft.contact.trim(),
      link: draft.link.trim(),
    },
  });

  if (!json.ok) {
    throw new Error(json.error || 'Could not submit event.');
  }
  return { id: json.id || '' };
}

export interface AdminQueueResponse {
  pending: CalendarEvent[];
  reviewed: CalendarEvent[];
  all: CalendarEvent[];
}

export async function fetchAdminQueue(masterPin: string): Promise<AdminQueueResponse> {
  const json = await gasPost<{
    ok?: boolean;
    pending?: Array<Record<string, unknown>>;
    reviewed?: Array<Record<string, unknown>>;
    all?: Array<Record<string, unknown>>;
    error?: string;
  }>({
    action: 'adminList',
    pin: masterPin,
  });

  if (!json.ok) {
    throw new Error(json.error || 'Invalid master PIN.');
  }

  const pending = (json.pending || []).map(mapEvent);
  const reviewed = (json.reviewed || []).map(mapEvent);
  const all = json.all ? json.all.map(mapEvent) : [...pending, ...reviewed];
  return { pending, reviewed, all };
}

export async function reviewEvent(
  masterPin: string,
  id: string,
  decision: 'approve' | 'reject',
  note: string
): Promise<EventStatus> {
  const json = await gasPost<{ ok?: boolean; status?: string; error?: string }>({
    action: 'review',
    pin: masterPin,
    id,
    decision,
    note: note.trim(),
  });
  if (!json.ok) {
    throw new Error(json.error || 'Review action failed.');
  }
  return normalizeStatus(json.status);
}

export async function updateEvent(
  masterPin: string,
  id: string,
  draft: EventDraft,
  status: EventStatus,
  note: string
): Promise<void> {
  const validationError = validateEventDraft(draft);
  if (validationError) {
    throw new Error(validationError);
  }
  const json = await gasPost<{ ok?: boolean; error?: string }>({
    action: 'update',
    pin: masterPin,
    id,
    status,
    note: note.trim(),
    data: {
      title: draft.title.trim(),
      type: draft.type,
      startDate: draft.startDate.trim(),
      endDate: draft.endDate.trim() || draft.startDate.trim(),
      startTime: draft.startTime.trim(),
      endTime: draft.endTime.trim(),
      venue: draft.venue.trim(),
      description: draft.description.trim(),
      organizer: draft.organizer.trim(),
      contact: draft.contact.trim(),
      link: draft.link.trim(),
    },
  });
  if (!json.ok) {
    throw new Error(json.error || 'Could not update event.');
  }
}

export async function deleteEvent(masterPin: string, id: string): Promise<void> {
  const json = await gasPost<{ ok?: boolean; error?: string }>({
    action: 'delete',
    pin: masterPin,
    id,
  });
  if (!json.ok) {
    throw new Error(json.error || 'Could not delete event.');
  }
}
