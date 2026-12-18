import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { CalendarView } from './components/CalendarView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EventDetailModal } from './components/EventDetailModal';
import { SubmitEventView } from './components/SubmitEventView';
import { VettingView } from './components/VettingView';
import { auth } from './lib/firebase';
import { fetchApprovedEvents, fetchPendingCount } from './lib/eventsApi';
import type { CalendarEvent } from './lib/types';

type Tab = 'calendar' | 'add' | 'vetting';

interface ToastState {
  message: string;
  isError: boolean;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('calendar');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const loadCalendar = useCallback(async () => {
    setLoadingEvents(true);
    setEventsError(null);
    try {
      const data = await fetchApprovedEvents();
      setEvents(data);
    } catch (err) {
      let msg = 'Could not load events.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          msg = parsed.error || err.message;
        } catch {
          msg = err.message;
        }
      }
      setEventsError(msg);
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  const refreshBadge = useCallback(async () => {
    const count = await fetchPendingCount();
    setPendingCount(count);
  }, []);

  useEffect(() => {
    void loadCalendar();
    void refreshBadge();
  }, [loadCalendar, refreshBadge]);

  const handleDataChanged = useCallback(() => {
    void loadCalendar();
    void refreshBadge();
  }, [loadCalendar, refreshBadge]);

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-canvas text-ink">
        {/* Clean 3-zone Top Bar Contract */}
        <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-sm border-b border-hairline">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
            {/* Zone 1: Single text element wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-brand whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand rounded-sm"
            >
              What's on Calendar
            </button>

            {/* Zone 2: Clean single-line navigation links */}
            <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-7 text-sm">
              <button
                type="button"
                onClick={() => setActiveTab('calendar')}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'calendar'
                    ? 'border-brand text-brand font-medium'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                Calendar
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('add')}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'add'
                    ? 'border-brand text-brand font-medium'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                Submit
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('vetting')}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                  activeTab === 'vetting'
                    ? 'border-brand text-brand font-medium'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                <span>Vetting</span>
                {pendingCount > 0 ? (
                  <span className="font-mono text-[11px] font-medium text-saffron tabular-nums">
                    ({pendingCount})
                  </span>
                ) : null}
              </button>
            </nav>

            {/* Zone 3: Single primary action */}
            <div className="hidden sm:flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('add')}
                className="px-4 py-2 bg-brand text-white text-xs font-medium rounded-md hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
              >
                Add Event
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
          {activeTab === 'calendar' ? (
            <CalendarView
              events={events}
              loading={loadingEvents}
              error={eventsError}
              onSelectEvent={setSelectedEvent}
              onRetry={() => void loadCalendar()}
              onGoSubmit={() => setActiveTab('add')}
            />
          ) : activeTab === 'add' ? (
            <SubmitEventView
              onSubmitted={() => void refreshBadge()}
              onToast={showToast}
            />
          ) : (
            <VettingView
              user={user}
              authReady={authReady}
              onDataChanged={handleDataChanged}
              onToast={showToast}
            />
          )}
        </main>

        {/* Quiet Institutional Footer */}
        <footer className="border-t border-hairline bg-surface mt-12">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-muted">
            <p>What's on Calendar · Gelephu Mindfulness City, Bhutan (Asia/Thimphu)</p>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => setActiveTab('calendar')}
                className="hover:text-ink transition-colors"
              >
                Public calendar
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('add')}
                className="hover:text-ink transition-colors"
              >
                Contributor submission
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('vetting')}
                className="hover:text-ink transition-colors"
              >
                Admin vetting
              </button>
            </div>
          </div>
        </footer>

        <EventDetailModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />

        {toast ? (
          <div
            role="status"
            aria-live="polite"
            className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-md text-sm font-medium shadow-lg max-w-[92vw] ${
              toast.isError ? 'bg-festival text-white' : 'bg-ink text-white'
            }`}
          >
            {toast.message}
          </div>
        ) : null}
      </div>
    </ErrorBoundary>
  );
}
