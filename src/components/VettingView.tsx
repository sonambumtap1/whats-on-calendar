import { FormEvent, useCallback, useState } from 'react';
import { Download, ExternalLink, LogOut, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  deleteEvent,
  fetchAdminQueue,
  reviewEvent,
  SPREADSHEET_URL,
  updateEvent,
} from '../lib/gasApi';
import {
  CalendarEvent,
  downloadCsv,
  EVENT_TYPES,
  EventDraft,
  EventStatus,
  EventType,
  FIELD_LIMITS,
  formatDateRange,
  formatTimeRange,
  TYPE_CONFIG,
  validateEventDraft,
} from '../lib/types';

interface VettingViewProps {
  onDataChanged: () => void;
  onToast: (message: string, isError?: boolean) => void;
}

export function VettingView({ onDataChanged, onToast }: VettingViewProps) {
  // Master PIN stays strictly in memory (page reload locks the queue).
  const [masterPin, setMasterPin] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [checkingPin, setCheckingPin] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [queueFilter, setQueueFilter] = useState<'pending' | 'reviewed' | 'all'>('pending');
  const [pending, setPending] = useState<CalendarEvent[]>([]);
  const [reviewed, setReviewed] = useState<CalendarEvent[]>([]);
  const [allEvents, setAllEvents] = useState<CalendarEvent[]>([]);

  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CalendarEvent | null>(null);

  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [editDraft, setEditDraft] = useState<EventDraft | null>(null);
  const [editStatus, setEditStatus] = useState<EventStatus>('Pending');
  const [editNote, setEditNote] = useState('');

  const handleSignOut = useCallback(() => {
    setMasterPin('');
    setPinInput('');
    setPending([]);
    setReviewed([]);
    setAllEvents([]);
    setRejectingId(null);
    setRejectNote('');
    setDeleteTarget(null);
    setEditing(null);
    setEditDraft(null);
  }, []);

  const refreshQueue = useCallback(
    async (pinToUse: string) => {
      setLoading(true);
      try {
        const res = await fetchAdminQueue(pinToUse);
        setPending(res.pending);
        setReviewed(res.reviewed);
        setAllEvents(res.all);
        onDataChanged();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not load review queue.';
        onToast(msg, true);
        if (msg.toLowerCase().includes('invalid master pin')) {
          handleSignOut();
        }
      } finally {
        setLoading(false);
      }
    },
    [onDataChanged, onToast, handleSignOut]
  );

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const candidate = pinInput.trim();
    if (!candidate) return;
    setCheckingPin(true);
    try {
      const res = await fetchAdminQueue(candidate);
      setMasterPin(candidate);
      setPinInput('');
      setPending(res.pending);
      setReviewed(res.reviewed);
      setAllEvents(res.all);
      onDataChanged();
      onToast('Signed in as master admin.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      setLoginError(msg);
      onToast(msg, true);
    } finally {
      setCheckingPin(false);
    }
  };

  const handleReview = async (id: string, decision: 'approve' | 'reject', note: string) => {
    setBusyId(id);
    try {
      await reviewEvent(masterPin, id, decision, note);
      setRejectingId(null);
      setRejectNote('');
      onToast(
        decision === 'approve'
          ? 'Event approved and published.'
          : 'Event rejected and kept off the calendar.'
      );
      await refreshQueue(masterPin);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Review action failed.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await deleteEvent(masterPin, deleteTarget.id);
      setDeleteTarget(null);
      onToast('Event deleted from Google Sheet.');
      await refreshQueue(masterPin);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed.', true);
    } finally {
      setBusyId(null);
    }
  };

  const openEdit = (ev: CalendarEvent) => {
    setEditing(ev);
    setEditDraft({
      title: ev.title,
      type: ev.type,
      startDate: ev.startDate,
      endDate: ev.endDate,
      startTime: ev.startTime,
      endTime: ev.endTime,
      venue: ev.venue,
      description: ev.description,
      organizer: ev.organizer,
      contact: ev.contact,
      link: ev.link,
    });
    setEditStatus(ev.status);
    setEditNote(ev.reviewNote);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !editDraft) return;
    const validationError = validateEventDraft(editDraft);
    if (validationError) {
      onToast(validationError, true);
      return;
    }
    setBusyId(editing.id);
    try {
      await updateEvent(masterPin, editing.id, editDraft, editStatus, editNote);
      setEditing(null);
      setEditDraft(null);
      onToast('Event updated in Google Sheet.');
      await refreshQueue(masterPin);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update event.', true);
    } finally {
      setBusyId(null);
    }
  };

  if (!masterPin) {
    return (
      <div className="max-w-lg mx-auto bg-surface border border-hairline rounded-lg p-8 sm:p-10 mt-4">
        <div className="w-10 h-10 rounded-md bg-brand/8 text-brand flex items-center justify-center mb-5">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <h1 className="font-serif text-3xl text-brand">Master Admin Vetting</h1>
        <p className="text-sm text-ink-muted leading-relaxed mt-3">
          Sign in with your Master PIN to review pending submissions, approve listings for the
          public calendar, or edit and delete entries in your Google Sheet.
        </p>

        {loginError ? (
          <div className="mt-4 p-3 bg-festival-soft border border-festival/25 rounded-md text-sm text-festival">
            {loginError}
          </div>
        ) : null}

        <form onSubmit={handleSignIn} className="mt-6 space-y-4">
          <div>
            <label htmlFor="master-pin" className="block text-xs font-medium text-ink-muted mb-1.5">
              Master PIN
            </label>
            <input
              id="master-pin"
              type="password"
              required
              autoComplete="off"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter master PIN"
              className="w-full h-11 px-3.5 bg-canvas/50 border border-hairline rounded-md text-sm font-mono tracking-widest text-ink placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:border-brand"
            />
          </div>
          <button
            type="submit"
            disabled={checkingPin}
            className="w-full h-11 bg-brand text-white text-sm font-medium rounded-md hover:bg-brand-hover disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {checkingPin ? 'Checking…' : 'Sign in'}
          </button>
        </form>
        <p className="text-xs text-ink-muted mt-5 pt-4 border-t border-hairline">
          Verified against your Google Apps Script backend. Session is kept in memory only.
        </p>
      </div>
    );
  }

  const approvedCount = allEvents.filter((e) => e.status === 'Approved').length;
  const rejectedCount = allEvents.filter((e) => e.status === 'Rejected').length;
  const displayed =
    queueFilter === 'pending' ? pending : queueFilter === 'reviewed' ? reviewed : allEvents;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono tracking-wider uppercase text-ink-muted mb-1">
            Google Sheet Backend
          </p>
          <h1 className="font-serif text-3xl text-brand">Review queue</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={SPREADSHEET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3.5 inline-flex items-center gap-1.5 border border-hairline bg-surface rounded-md text-xs font-medium text-ink hover:bg-canvas transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Sheet</span>
          </a>
          <button
            type="button"
            onClick={() => downloadCsv(allEvents)}
            disabled={allEvents.length === 0}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 border border-hairline bg-surface rounded-md text-xs font-medium text-ink hover:bg-canvas disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void refreshQueue(masterPin)}
            disabled={loading}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 border border-hairline bg-surface rounded-md text-xs font-medium text-ink hover:bg-canvas disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              handleSignOut();
              onToast('Signed out.');
            }}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 border border-hairline bg-surface rounded-md text-xs font-medium text-ink-muted hover:text-ink hover:bg-canvas transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Flat Hairline KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-surface border border-hairline rounded-lg divide-x divide-y lg:divide-y-0 divide-hairline overflow-hidden">
        <div className="p-5">
          <div className="text-xs text-ink-muted">Pending review</div>
          <div className="font-serif text-3xl text-saffron font-medium tabular-nums mt-1">
            {pending.length}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-ink-muted">Approved live</div>
          <div className="font-serif text-3xl text-tourism font-medium tabular-nums mt-1">
            {approvedCount}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-ink-muted">Rejected</div>
          <div className="font-serif text-3xl text-festival font-medium tabular-nums mt-1">
            {rejectedCount}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-ink-muted">Total rows</div>
          <div className="font-serif text-3xl text-brand font-medium tabular-nums mt-1">
            {allEvents.length}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="inline-flex items-center p-1 bg-surface-muted border border-hairline rounded-md">
          {(
            [
              ['pending', `Pending (${pending.length})`],
              ['reviewed', `Reviewed (${reviewed.length})`],
              ['all', `All (${allEvents.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setQueueFilter(key)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-[4px] transition-colors tabular-nums whitespace-nowrap ${
                queueFilter === key
                  ? 'bg-surface text-brand shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading && displayed.length === 0 ? (
        <div className="bg-surface border border-hairline rounded-lg p-12 text-center text-sm text-ink-muted">
          Loading review queue…
        </div>
      ) : displayed.length === 0 ? (
        <div className="bg-surface border border-dashed border-hairline rounded-lg p-12 text-center">
          <h2 className="font-serif text-xl text-brand">
            {queueFilter === 'pending' ? 'Queue is clear' : 'No rows in this view'}
          </h2>
          <p className="text-sm text-ink-muted mt-2 max-w-md mx-auto">
            {queueFilter === 'pending'
              ? 'Nothing is waiting for review. The public calendar is up to date.'
              : 'Submitted and reviewed events from your Google Sheet will appear here.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-hairline bg-surface border border-hairline rounded-lg">
          {displayed.map((ev) => {
            const typeMeta = TYPE_CONFIG[ev.type] || TYPE_CONFIG.Event;
            const isBusy = busyId === ev.id;
            const isRejectOpen = rejectingId === ev.id;
            const statusColor =
              ev.status === 'Approved'
                ? 'text-tourism'
                : ev.status === 'Rejected'
                ? 'text-festival'
                : 'text-saffron';

            return (
              <article key={ev.id} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mb-1">
                      <span className="font-medium" style={{ color: typeMeta.color }}>
                        {ev.type}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${statusColor}`}>{ev.status}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDateRange(ev.startDate, ev.endDate)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatTimeRange(ev.startTime, ev.endTime)}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl text-ink leading-snug">{ev.title}</h3>
                    <p className="text-sm text-ink-muted mt-1">
                      {[ev.venue, ev.organizer, ev.contact].filter(Boolean).join(' · ') ||
                        'No venue or contact specified'}
                    </p>
                    {ev.description ? (
                      <p className="text-sm text-ink/90 mt-2.5 leading-relaxed max-w-3xl whitespace-pre-line">
                        {ev.description}
                      </p>
                    ) : null}
                    {ev.link ? (
                      <p className="text-xs mt-2">
                        <a
                          href={ev.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand hover:underline break-all"
                        >
                          {ev.link}
                        </a>
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted mt-3 font-mono tabular-nums">
                      <span>Submitted: {ev.createdAt || '—'}</span>
                      {ev.reviewedAt ? <span>Reviewed: {ev.reviewedAt}</span> : null}
                      {ev.reviewNote ? (
                        <span className="font-sans italic text-ink-muted">Note: {ev.reviewNote}</span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {ev.status === 'Pending' ? (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleReview(ev.id, 'approve', '')}
                        className="h-9 px-4 bg-brand text-white text-xs font-medium rounded-md hover:bg-brand-hover disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        Approve &amp; publish
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          if (isRejectOpen) {
                            setRejectingId(null);
                            setRejectNote('');
                          } else {
                            setRejectingId(ev.id);
                            setRejectNote('');
                          }
                        }}
                        className="h-9 px-4 border border-hairline text-ink text-xs font-medium rounded-md hover:bg-canvas disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        {isRejectOpen ? 'Cancel rejection' : 'Reject'}
                      </button>
                    </>
                  ) : ev.status === 'Rejected' ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleReview(ev.id, 'approve', ev.reviewNote)}
                      className="h-9 px-4 border border-hairline text-tourism text-xs font-medium rounded-md hover:bg-tourism-soft disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      Approve &amp; publish
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleReview(ev.id, 'reject', ev.reviewNote)}
                      className="h-9 px-4 border border-hairline text-ink text-xs font-medium rounded-md hover:bg-canvas disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      Unpublish
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => openEdit(ev)}
                    className="h-9 px-4 border border-hairline text-ink text-xs font-medium rounded-md hover:bg-canvas disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    Edit details
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setDeleteTarget(ev)}
                    className="h-9 px-4 border border-hairline text-festival text-xs font-medium rounded-md hover:bg-festival-soft disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    Delete
                  </button>
                </div>

                {isRejectOpen ? (
                  <div className="pt-2 space-y-2.5 max-w-xl">
                    <textarea
                      rows={2}
                      maxLength={FIELD_LIMITS.reviewNoteMax}
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                      placeholder="Reason for rejection (optional, stored in the sheet)…"
                      className="w-full p-3 bg-canvas/60 border border-hairline rounded-md text-sm text-ink focus:outline-none focus:border-brand resize-y"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleReview(ev.id, 'reject', rejectNote)}
                      className="h-9 px-4 bg-festival text-white text-xs font-medium rounded-md hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap"
                    >
                      Confirm rejection
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      {editing && editDraft ? (
        <div
          className="fixed inset-0 z-50 bg-ink/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            setEditing(null);
            setEditDraft(null);
          }}
        >
          <div
            className="bg-surface border border-hairline rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-ink-muted">
                  Edit listing
                </p>
                <h2 className="font-serif text-2xl text-brand mt-0.5">{editing.title}</h2>
              </div>
              <button
                type="button"
                aria-label="Close edit modal"
                onClick={() => {
                  setEditing(null);
                  setEditDraft(null);
                }}
                className="w-8 h-8 rounded-md border border-hairline flex items-center justify-center text-ink-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">Title *</label>
                <input
                  required
                  maxLength={FIELD_LIMITS.titleMax}
                  value={editDraft.title}
                  onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                  className="w-full h-10 px-3 bg-canvas/50 border border-hairline rounded-md text-sm focus:outline-none focus:border-brand"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">Category *</label>
                  <select
                    required
                    value={editDraft.type}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, type: e.target.value as EventType })
                    }
                    className="w-full h-10 px-3 bg-canvas/50 border border-hairline rounded-md text-sm focus:outline-none focus:border-brand"
                  >
                    {EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as EventStatus)}
                    className="w-full h-10 px-3 bg-canvas/50 border border-hairline rounded-md text-sm focus:outline-none focus:border-brand"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">Start date</label>
                  <input
                    type="date"
                    required
                    value={editDraft.startDate}
                    onChange={(e) => setEditDraft({ ...editDraft, startDate: e.target.value })}
                    className="w-full h-10 px-2.5 bg-canvas/50 border border-hairline rounded-md text-sm tabular-nums focus:outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">End date</label>
                  <input
                    type="date"
                    value={editDraft.endDate}
                    onChange={(e) => setEditDraft({ ...editDraft, endDate: e.target.value })}
                    className="w-full h-10 px-2.5 bg-canvas/50 border border-hairline rounded-md text-sm tabular-nums focus:outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">Start time</label>
                  <input
                    type="time"
                    value={editDraft.startTime}
                    onChange={(e) => setEditDraft({ ...editDraft, startTime: e.target.value })}
                    className="w-full h-10 px-2.5 bg-canvas/50 border border-hairline rounded-md text-sm tabular-nums focus:outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">End time</label>
                  <input
                    type="time"
                    value={editDraft.endTime}
                    onChange={(e) => setEditDraft({ ...editDraft, endTime: e.target.value })}
                    className="w-full h-10 px-2.5 bg-canvas/50 border border-hairline rounded-md text-sm tabular-nums focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">Venue</label>
                  <input
                    maxLength={FIELD_LIMITS.venueMax}
                    value={editDraft.venue}
                    onChange={(e) => setEditDraft({ ...editDraft, venue: e.target.value })}
                    className="w-full h-10 px-3 bg-canvas/50 border border-hairline rounded-md text-sm focus:outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">Organizer</label>
                  <input
                    maxLength={FIELD_LIMITS.organizerMax}
                    value={editDraft.organizer}
                    onChange={(e) => setEditDraft({ ...editDraft, organizer: e.target.value })}
                    className="w-full h-10 px-3 bg-canvas/50 border border-hairline rounded-md text-sm focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">Contact</label>
                  <input
                    maxLength={FIELD_LIMITS.contactMax}
                    value={editDraft.contact}
                    onChange={(e) => setEditDraft({ ...editDraft, contact: e.target.value })}
                    className="w-full h-10 px-3 bg-canvas/50 border border-hairline rounded-md text-sm focus:outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">Link</label>
                  <input
                    type="url"
                    maxLength={FIELD_LIMITS.linkMax}
                    value={editDraft.link}
                    onChange={(e) => setEditDraft({ ...editDraft, link: e.target.value })}
                    className="w-full h-10 px-3 bg-canvas/50 border border-hairline rounded-md text-sm focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">Description</label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.descriptionMax}
                  value={editDraft.description}
                  onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })}
                  className="w-full p-3 bg-canvas/50 border border-hairline rounded-md text-sm focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">Review note</label>
                <input
                  maxLength={FIELD_LIMITS.reviewNoteMax}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full h-10 px-3 bg-canvas/50 border border-hairline rounded-md text-sm focus:outline-none focus:border-brand"
                />
              </div>

              <div className="pt-4 border-t border-hairline flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setEditDraft(null);
                  }}
                  className="h-10 px-4 border border-hairline rounded-md text-sm font-medium text-ink-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === editing.id}
                  className="h-10 px-5 bg-brand text-white rounded-md text-sm font-medium hover:bg-brand-hover disabled:opacity-50"
                >
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmActionModal
        open={deleteTarget !== null}
        title="Delete event permanently?"
        description={
          deleteTarget
            ? `This will permanently remove “${deleteTarget.title}” from your Google Sheet. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete event"
        destructive
        busy={deleteTarget !== null && busyId === deleteTarget.id}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
