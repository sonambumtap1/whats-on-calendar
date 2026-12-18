import { useState } from 'react';
import { CalendarPlus, ExternalLink, X } from 'lucide-react';
import {
  buildIcsContent,
  CalendarEvent,
  formatDateRange,
  formatTimeRange,
  TYPE_CONFIG,
} from '../lib/types';

interface EventDetailModalProps {
  event: CalendarEvent | null;
  onClose: () => void;
}

export function EventDetailModal({ event, onClose }: EventDetailModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!event) return null;

  const meta = TYPE_CONFIG[event.type] || TYPE_CONFIG.Event;
  const dateLabel = formatDateRange(event.startDate, event.endDate);
  const timeLabel = formatTimeRange(event.startTime, event.endTime);

  const handleDownloadIcs = () => {
    const ics = buildIcsContent(event);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'event'}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-hairline rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[16/7] w-full overflow-hidden bg-surface-muted border-b border-hairline">
          {!imgFailed ? (
            <img
              src={meta.image}
              alt={`${event.type} in Gelephu Mindfulness City`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-end p-6 bg-gradient-to-br from-brand/10 via-surface-muted to-canvas">
              <span className="font-serif text-lg text-brand/70">{event.type}</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event details"
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-md bg-white/90 text-ink hover:bg-white flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-4 left-6 right-6 text-white">
            <p className="text-xs font-mono tracking-wider uppercase text-white/85">
              {event.type} · Gelephu Mindfulness City
            </p>
            <h2
              id="event-modal-title"
              className="font-serif text-2xl sm:text-3xl font-medium mt-1 leading-tight"
            >
              {event.title}
            </h2>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <dl className="divide-y divide-hairline border-y border-hairline text-sm">
            <div className="py-3 grid grid-cols-[120px_1fr] gap-4">
              <dt className="text-ink-muted">Date</dt>
              <dd className="text-ink font-medium tabular-nums">{dateLabel}</dd>
            </div>
            <div className="py-3 grid grid-cols-[120px_1fr] gap-4">
              <dt className="text-ink-muted">Time</dt>
              <dd className="text-ink tabular-nums">
                {timeLabel}
                {event.startTime ? <span className="text-ink-muted"> · Bhutan Time (BTT)</span> : null}
              </dd>
            </div>
            <div className="py-3 grid grid-cols-[120px_1fr] gap-4">
              <dt className="text-ink-muted">Venue</dt>
              <dd className="text-ink">{event.venue || 'To be announced'}</dd>
            </div>
            <div className="py-3 grid grid-cols-[120px_1fr] gap-4">
              <dt className="text-ink-muted">Organizer</dt>
              <dd className="text-ink">{event.organizer || '—'}</dd>
            </div>
            <div className="py-3 grid grid-cols-[120px_1fr] gap-4">
              <dt className="text-ink-muted">Contact</dt>
              <dd className="text-ink break-words">{event.contact || '—'}</dd>
            </div>
            {event.link ? (
              <div className="py-3 grid grid-cols-[120px_1fr] gap-4">
                <dt className="text-ink-muted">Website</dt>
                <dd className="min-w-0">
                  <a
                    href={event.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-brand hover:underline break-all"
                  >
                    <span>{event.link}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>

          {event.description ? (
            <div className="mt-6">
              <h3 className="text-xs font-mono tracking-wider uppercase text-ink-muted mb-2">
                About this gathering
              </h3>
              <p className="text-[15px] leading-relaxed text-ink whitespace-pre-line">
                {event.description}
              </p>
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-hairline">
            <button
              type="button"
              onClick={handleDownloadIcs}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-brand text-white text-sm font-medium rounded-md hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Add to calendar (.ics)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-ink-muted hover:text-ink border border-hairline rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
