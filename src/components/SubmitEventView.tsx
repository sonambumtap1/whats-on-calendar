import { FormEvent, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { submitPublicEvent } from '../lib/eventsApi';
import { EVENT_TYPES, EventDraft, EventType, FIELD_LIMITS } from '../lib/types';

interface SubmitEventViewProps {
  onSubmitted: () => void;
  onToast: (message: string, isError?: boolean) => void;
}

const EMPTY_DRAFT: EventDraft = {
  title: '',
  type: '',
  startDate: '',
  endDate: '',
  startTime: '',
  endTime: '',
  venue: '',
  description: '',
  organizer: '',
  contact: '',
  link: '',
};

export function SubmitEventView({ onSubmitted, onToast }: SubmitEventViewProps) {
  const [draft, setDraft] = useState<EventDraft>(EMPTY_DRAFT);
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmittedTitle, setLastSubmittedTitle] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const updateField = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (formError) setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setLastSubmittedTitle(null);
    setSubmitting(true);
    try {
      await submitPublicEvent(draft, pin);
      setLastSubmittedTitle(draft.title.trim());
      setDraft(EMPTY_DRAFT);
      setPin('');
      onToast('Submitted for review. Your event will appear once approved.');
      onSubmitted();
    } catch (err) {
      let msg = 'Could not submit event.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          msg = parsed.error || err.message;
        } catch {
          msg = err.message;
        }
      }
      setFormError(msg);
      onToast(msg, true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Editorial Guidelines Column */}
      <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-8">
        <div>
          <p className="text-xs font-mono tracking-wider uppercase text-ink-muted mb-2">
            Contributor Desk
          </p>
          <h1 className="font-serif text-3xl text-brand leading-tight">
            Submit a festival, event or activity
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed mt-3">
            Share upcoming cultural programs, community gatherings, or guided experiences in
            Gelephu Mindfulness City. Every submission enters the vetting queue before appearing
            publicly.
          </p>
        </div>

        <ol className="divide-y divide-hairline border-y border-hairline text-sm">
          <li className="py-3.5 flex gap-3">
            <span className="font-mono text-xs text-brand pt-0.5 tabular-nums">01</span>
            <div>
              <p className="font-medium text-ink">Provide complete schedule details</p>
              <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                Dates follow Bhutan Time (Asia/Thimphu). Leave times blank for all-day programs.
              </p>
            </div>
          </li>
          <li className="py-3.5 flex gap-3">
            <span className="font-mono text-xs text-brand pt-0.5 tabular-nums">02</span>
            <div>
              <p className="font-medium text-ink">Enter your contributor PIN</p>
              <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                Required to queue submissions. Contact the calendar desk if you need access.
              </p>
            </div>
          </li>
          <li className="py-3.5 flex gap-3">
            <span className="font-mono text-xs text-brand pt-0.5 tabular-nums">03</span>
            <div>
              <p className="font-medium text-ink">Master admin review</p>
              <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                Pending entries remain private until verified and published by the administrator.
              </p>
            </div>
          </li>
        </ol>
      </aside>

      {/* Submission Form */}
      <section className="lg:col-span-8 bg-surface border border-hairline rounded-lg p-6 sm:p-8">
        {lastSubmittedTitle ? (
          <div className="mb-6 p-4 bg-tourism-soft border border-tourism/25 rounded-md flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-tourism shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-ink">Received for vetting</p>
              <p className="text-ink-muted mt-0.5">
                “{lastSubmittedTitle}” is now in the review queue and will appear on the public
                calendar once approved.
              </p>
            </div>
          </div>
        ) : null}

        {formError ? (
          <div className="mb-6 p-4 bg-festival-soft border border-festival/25 rounded-md text-sm text-festival">
            {formError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="s-title" className="text-xs font-medium text-ink-muted">
                Event title *
              </label>
              <span className="text-[11px] font-mono text-ink-muted tabular-nums">
                {draft.title.length}/{FIELD_LIMITS.titleMax}
              </span>
            </div>
            <input
              id="s-title"
              required
              maxLength={FIELD_LIMITS.titleMax}
              value={draft.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="e.g. Gelephu Winter Tshechu"
              className="w-full h-11 px-3.5 bg-canvas/50 border border-hairline rounded-md text-sm text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-brand"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="s-type" className="block text-xs font-medium text-ink-muted mb-1.5">
                Category *
              </label>
              <select
                id="s-type"
                required
                value={draft.type}
                onChange={(e) => updateField('type', e.target.value as EventType | '')}
                className="w-full h-11 px-3 bg-canvas/50 border border-hairline rounded-md text-sm text-ink focus:outline-none focus:border-brand"
              >
                <option value="">Select category…</option>
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="s-venue" className="block text-xs font-medium text-ink-muted mb-1.5">
                Venue / location
              </label>
              <input
                id="s-venue"
                maxLength={FIELD_LIMITS.venueMax}
                value={draft.venue}
                onChange={(e) => updateField('venue', e.target.value)}
                placeholder="e.g. Dzong Courtyard"
                className="w-full h-11 px-3.5 bg-canvas/50 border border-hairline rounded-md text-sm text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="s-start" className="block text-xs font-medium text-ink-muted mb-1.5">
                Start date *
              </label>
              <input
                id="s-start"
                type="date"
                required
                value={draft.startDate}
                onChange={(e) => updateField('startDate', e.target.value)}
                className="w-full h-11 px-3 bg-canvas/50 border border-hairline rounded-md text-sm text-ink tabular-nums focus:outline-none focus:border-brand"
              />
            </div>
            <div>
              <label htmlFor="s-end" className="block text-xs font-medium text-ink-muted mb-1.5">
                End date
              </label>
              <input
                id="s-end"
                type="date"
                min={draft.startDate || undefined}
                value={draft.endDate}
                onChange={(e) => updateField('endDate', e.target.value)}
                className="w-full h-11 px-3 bg-canvas/50 border border-hairline rounded-md text-sm text-ink tabular-nums focus:outline-none focus:border-brand"
              />
            </div>
            <div>
              <label htmlFor="s-stime" className="block text-xs font-medium text-ink-muted mb-1.5">
                Start time
              </label>
              <input
                id="s-stime"
                type="time"
                value={draft.startTime}
                onChange={(e) => updateField('startTime', e.target.value)}
                className="w-full h-11 px-3 bg-canvas/50 border border-hairline rounded-md text-sm text-ink tabular-nums focus:outline-none focus:border-brand"
              />
            </div>
            <div>
              <label htmlFor="s-etime" className="block text-xs font-medium text-ink-muted mb-1.5">
                End time
              </label>
              <input
                id="s-etime"
                type="time"
                value={draft.endTime}
                onChange={(e) => updateField('endTime', e.target.value)}
                className="w-full h-11 px-3 bg-canvas/50 border border-hairline rounded-md text-sm text-ink tabular-nums focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="s-org" className="block text-xs font-medium text-ink-muted mb-1.5">
                Organizer
              </label>
              <input
                id="s-org"
                maxLength={FIELD_LIMITS.organizerMax}
                value={draft.organizer}
                onChange={(e) => updateField('organizer', e.target.value)}
                placeholder="Host office or community group"
                className="w-full h-11 px-3.5 bg-canvas/50 border border-hairline rounded-md text-sm text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-brand"
              />
            </div>
            <div>
              <label htmlFor="s-contact" className="block text-xs font-medium text-ink-muted mb-1.5">
                Public contact (phone / email)
              </label>
              <input
                id="s-contact"
                maxLength={FIELD_LIMITS.contactMax}
                value={draft.contact}
                onChange={(e) => updateField('contact', e.target.value)}
                placeholder="Shown on approved listings"
                className="w-full h-11 px-3.5 bg-canvas/50 border border-hairline rounded-md text-sm text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <div>
            <label htmlFor="s-link" className="block text-xs font-medium text-ink-muted mb-1.5">
              Website / booking link
            </label>
            <input
              id="s-link"
              type="url"
              maxLength={FIELD_LIMITS.linkMax}
              value={draft.link}
              onChange={(e) => updateField('link', e.target.value)}
              placeholder="https://"
              className="w-full h-11 px-3.5 bg-canvas/50 border border-hairline rounded-md text-sm text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-brand"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="s-desc" className="text-xs font-medium text-ink-muted">
                Description
              </label>
              <span className="text-[11px] font-mono text-ink-muted tabular-nums">
                {draft.description.length}/{FIELD_LIMITS.descriptionMax}
              </span>
            </div>
            <textarea
              id="s-desc"
              rows={4}
              maxLength={FIELD_LIMITS.descriptionMax}
              value={draft.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Schedule highlights, registration notes, or visitor guidance…"
              className="w-full p-3.5 bg-canvas/50 border border-hairline rounded-md text-sm text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-brand resize-y"
            />
          </div>

          <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="sm:max-w-[260px] w-full">
              <label htmlFor="s-pin" className="block text-xs font-medium text-ink-muted mb-1.5">
                Contributor PIN *
              </label>
              <input
                id="s-pin"
                type="password"
                required
                autoComplete="off"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter PIN"
                className="w-full h-11 px-3.5 bg-canvas/50 border border-hairline rounded-md text-sm font-mono tracking-widest text-ink placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:border-brand"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 bg-brand text-white text-sm font-medium rounded-md hover:bg-brand-hover disabled:opacity-60 disabled:cursor-wait transition-colors whitespace-nowrap shrink-0"
            >
              {submitting ? 'Submitting…' : 'Submit for review'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
