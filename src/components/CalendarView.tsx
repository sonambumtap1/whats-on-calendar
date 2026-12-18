import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import {
  CalendarEvent,
  EVENT_TYPES,
  EventType,
  formatLongDate,
  formatTimeRange,
  getTodayIso,
  HERO_IMAGE,
  toIsoDate,
  TYPE_CONFIG,
} from '../lib/types';

interface CalendarViewProps {
  events: CalendarEvent[];
  loading: boolean;
  error: string | null;
  onSelectEvent: (event: CalendarEvent) => void;
  onRetry: () => void;
  onGoSubmit: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({
  events,
  loading,
  error,
  onSelectEvent,
  onRetry,
  onGoSubmit,
}: CalendarViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [curMonth, setCurMonth] = useState<Date>(() => {
    const todayIso = getTodayIso();
    const dt = new Date(`${todayIso}T00:00:00`);
    dt.setDate(1);
    return dt;
  });
  const [viewMode, setViewMode] = useState<'month' | 'list'>('month');
  const [filterType, setFilterType] = useState<EventType | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const todayIso = getTodayIso();

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((e) => {
      if (filterType && e.type !== filterType) return false;
      if (q) {
        const haystack = `${e.title} ${e.venue} ${e.description} ${e.organizer}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (dateFrom && e.endDate < dateFrom) return false;
      if (dateTo && e.startDate > dateTo) return false;
      return true;
    });
  }, [events, filterType, searchQuery, dateFrom, dateTo]);

  const monthCells = useMemo(() => {
    const y = curMonth.getFullYear();
    const m = curMonth.getMonth();
    const first = new Date(y, m, 1);
    const startOffset = first.getDay();
    const gridStart = new Date(y, m, 1 - startOffset);

    const cells: Array<{ iso: string; dayNum: number; isOtherMonth: boolean; isToday: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const iso = toIsoDate(d);
      cells.push({
        iso,
        dayNum: d.getDate(),
        isOtherMonth: d.getMonth() !== m,
        isToday: iso === todayIso,
      });
    }
    return cells;
  }, [curMonth, todayIso]);

  const groupedList = useMemo(() => {
    const groups: Record<string, CalendarEvent[]> = {};
    filteredEvents.forEach((e) => {
      const key = e.startDate;
      if (!groups[key]) groups[key] = [];
      groups[key].push(e);
    });
    return Object.keys(groups)
      .sort()
      .map((day) => ({ day, items: groups[day] }));
  }, [filteredEvents]);

  const monthLabel = curMonth.toLocaleString('en-GB', { month: 'long', year: 'numeric' });
  const hasActiveFilters = Boolean(filterType || searchQuery || dateFrom || dateTo);

  const categoryCounts = useMemo(() => {
    const counts: Record<EventType, number> = {
      Festival: 0,
      Event: 0,
      'Tourism Activity': 0,
    };
    events.forEach((e) => {
      if (counts[e.type] !== undefined) counts[e.type] += 1;
    });
    return counts;
  }, [events]);

  const clearFilters = () => {
    setFilterType('');
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
  };

  const handleMoreClick = (iso: string) => {
    setDateFrom(iso);
    setDateTo(iso);
    setViewMode('list');
  };

  const shiftMonth = (delta: number) => {
    setCurMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const goToday = () => {
    const dt = new Date(`${todayIso}T00:00:00`);
    dt.setDate(1);
    setCurMonth(dt);
  };

  return (
    <div className="space-y-8">
      {/* Editorial Hero Banner */}
      <section className="relative overflow-hidden rounded-lg border border-hairline bg-brand">
        <div className="relative min-h-[260px] sm:min-h-[300px] lg:min-h-[320px] flex items-end">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE}
              alt="Misty valley and sustainable timber pavilion in Gelephu Mindfulness City, Bhutan"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-brand via-[#1f4e5f] to-[#122e36]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/15" />

          <div className="relative z-10 w-full p-6 sm:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-mono tracking-widest uppercase text-white/80 mb-2">
                Gelephu Mindfulness City · Bhutan
              </p>
              <h1 className="font-serif text-3xl sm:text-5xl font-medium text-white tracking-tight leading-[1.1]">
                What's on Calendar
              </h1>
              <p className="text-sm sm:text-base text-white/85 mt-3 max-w-xl leading-relaxed">
                A curated public record of sacred festivals, civic gatherings, and guided tourism
                activities across the southern foothills.
              </p>
            </div>

            <div className="flex items-center gap-6 text-white/95 border-t lg:border-t-0 lg:border-l border-white/25 pt-4 lg:pt-0 lg:pl-6 shrink-0">
              {EVENT_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setFilterType((prev) => (prev === type ? '' : type))}
                  className="text-left group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white rounded-sm"
                >
                  <div className="font-serif text-2xl sm:text-3xl font-medium tabular-nums leading-none">
                    {loading ? '—' : categoryCounts[type]}
                  </div>
                  <div className="text-xs text-white/80 mt-1.5 group-hover:text-white group-hover:underline whitespace-nowrap">
                    {type === 'Tourism Activity' ? 'Tourism' : `${type}s`}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section
        aria-label="Filter calendar listings"
        className="bg-surface border border-hairline rounded-lg p-4 sm:p-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
          <div className="lg:col-span-4">
            <label htmlFor="f-search" className="block text-xs font-medium text-ink-muted mb-1.5">
              Search
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="f-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Title, venue, or organizer"
                className="w-full h-10 pl-9 pr-3 bg-canvas/60 border border-hairline rounded-md text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-brand transition-colors"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="f-type" className="block text-xs font-medium text-ink-muted mb-1.5">
              Category
            </label>
            <select
              id="f-type"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as EventType | '')}
              className="w-full h-10 px-3 bg-canvas/60 border border-hairline rounded-md text-sm text-ink focus:outline-none focus:border-brand transition-colors"
            >
              <option value="">All categories</option>
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="f-from" className="block text-xs font-medium text-ink-muted mb-1.5">
              From
            </label>
            <input
              id="f-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-10 px-2.5 bg-canvas/60 border border-hairline rounded-md text-sm text-ink tabular-nums focus:outline-none focus:border-brand transition-colors"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="f-to" className="block text-xs font-medium text-ink-muted mb-1.5">
              To
            </label>
            <input
              id="f-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full h-10 px-2.5 bg-canvas/60 border border-hairline rounded-md text-sm text-ink tabular-nums focus:outline-none focus:border-brand transition-colors"
            />
          </div>

          <div className="lg:col-span-1">
            <button
              type="button"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
              className="w-full h-10 px-3 border border-hairline rounded-md text-sm font-medium text-ink-muted hover:text-ink hover:bg-canvas disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              Reset
            </button>
          </div>
        </div>
      </section>

      {/* Calendar Controls Toolbar */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center border border-hairline rounded-md bg-surface overflow-hidden">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="w-9 h-9 flex items-center justify-center text-ink-muted hover:text-ink hover:bg-canvas transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goToday}
                className="h-9 px-3 border-x border-hairline text-xs font-medium text-ink hover:bg-canvas transition-colors whitespace-nowrap"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="w-9 h-9 flex items-center justify-center text-ink-muted hover:text-ink hover:bg-canvas transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-medium text-brand ml-1">
              {monthLabel}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="hidden sm:flex items-center gap-4 text-xs text-ink-muted">
              {EVENT_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setFilterType((prev) => (prev === type ? '' : type))}
                  className={`flex items-center gap-1.5 transition-opacity whitespace-nowrap ${
                    filterType && filterType !== type ? 'opacity-40' : 'opacity-100'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-[2px] inline-block"
                    style={{ backgroundColor: TYPE_CONFIG[type].color }}
                    aria-hidden="true"
                  />
                  <span>{type}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center p-1 bg-surface-muted rounded-md border border-hairline">
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'month'
                    ? 'bg-surface text-brand shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Month
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'list'
                    ? 'bg-surface text-brand shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                List
              </button>
            </div>
          </div>
        </div>

        {/* Data Area */}
        {loading ? (
          <div className="bg-surface border border-hairline rounded-lg p-12 text-center">
            <p className="text-sm text-ink-muted">Loading approved calendar listings…</p>
          </div>
        ) : error ? (
          <div className="bg-surface border border-hairline rounded-lg p-10 text-center space-y-4">
            <p className="text-sm text-festival">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 bg-brand text-white text-sm font-medium rounded-md hover:bg-brand-hover transition-colors"
            >
              Try again
            </button>
          </div>
        ) : viewMode === 'month' ? (
          <div className="bg-surface border border-hairline rounded-lg overflow-hidden">
            <div className="grid grid-cols-7 border-b border-hairline bg-canvas/70">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2.5 text-center text-[11px] sm:text-xs font-medium text-ink-muted tracking-wide"
                >
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthCells.map((cell, idx) => {
                const dayEvents = filteredEvents.filter(
                  (e) => e.startDate <= cell.iso && e.endDate >= cell.iso
                );
                const isLastCol = (idx + 1) % 7 === 0;
                const isLastRow = idx >= 35;

                return (
                  <div
                    key={cell.iso}
                    className={`min-h-[82px] sm:min-h-[122px] p-1.5 sm:p-2 flex flex-col gap-1 min-w-0 ${
                      !isLastCol ? 'border-r border-hairline' : ''
                    } ${!isLastRow ? 'border-b border-hairline' : ''} ${
                      cell.isOtherMonth ? 'bg-canvas/55 text-ink-muted/50' : 'bg-surface'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-0.5">
                      <span
                        className={`text-xs font-medium tabular-nums inline-flex items-center justify-center w-6 h-6 rounded-full ${
                          cell.isToday
                            ? 'bg-saffron text-white font-semibold'
                            : cell.isOtherMonth
                            ? 'text-ink-muted/55'
                            : 'text-ink'
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1 min-w-0">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => onSelectEvent(ev)}
                          title={`${ev.type}: ${ev.title}`}
                          className={`text-left w-full rounded-[3px] transition-opacity focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand ${
                            TYPE_CONFIG[ev.type]?.barClass || 'bg-brand text-white'
                          } h-2 sm:h-auto sm:px-1.5 sm:py-0.5`}
                        >
                          <span className="hidden sm:block text-[11px] font-medium leading-tight truncate">
                            {ev.title}
                          </span>
                        </button>
                      ))}
                      {dayEvents.length > 3 ? (
                        <button
                          type="button"
                          onClick={() => handleMoreClick(cell.iso)}
                          className="text-left text-[10px] sm:text-[11px] font-medium text-brand hover:underline px-0.5 mt-0.5 tabular-nums whitespace-nowrap"
                        >
                          +{dayEvents.length - 3} more
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : groupedList.length === 0 ? (
          <div className="bg-surface border border-dashed border-hairline rounded-lg px-6 py-16 text-center">
            <h3 className="font-serif text-xl text-brand">No matching events</h3>
            <p className="text-sm text-ink-muted mt-2 max-w-md mx-auto">
              {hasActiveFilters
                ? 'Try adjusting or resetting your category, search, or date filters.'
                : 'Approved festivals, events, and tourism activities will appear here once published.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-4 py-2 border border-hairline rounded-md text-sm font-medium text-ink hover:bg-canvas transition-colors"
                >
                  Clear filters
                </button>
              ) : null}
              <button
                type="button"
                onClick={onGoSubmit}
                className="px-4 py-2 bg-brand text-white rounded-md text-sm font-medium hover:bg-brand-hover transition-colors"
              >
                Submit an event
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedList.map(({ day, items }) => (
              <div key={day}>
                <h3 className="font-serif text-lg text-brand pb-2 mb-0 border-b border-hairline tabular-nums">
                  {formatLongDate(day)}
                </h3>
                <div className="divide-y divide-hairline bg-surface border-x border-b border-hairline rounded-b-lg">
                  {items.map((ev) => {
                    const meta = TYPE_CONFIG[ev.type] || TYPE_CONFIG.Event;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="w-full text-left px-5 py-4 hover:bg-canvas/55 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mb-1">
                            <span className="font-medium" style={{ color: meta.color }}>
                              {ev.type}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatTimeRange(ev.startTime, ev.endTime)}
                            </span>
                            {ev.endDate !== ev.startDate ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">Until {formatLongDate(ev.endDate)}</span>
                              </>
                            ) : null}
                          </div>
                          <div className="font-medium text-[15px] text-ink leading-snug">
                            {ev.title}
                          </div>
                          {ev.venue || ev.organizer ? (
                            <div className="text-sm text-ink-muted mt-1 truncate">
                              {[ev.venue, ev.organizer].filter(Boolean).join(' · ')}
                            </div>
                          ) : null}
                        </div>
                        <span className="text-xs font-medium text-brand whitespace-nowrap shrink-0">
                          View details
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Curated Category Guide */}
      <section className="pt-4 border-t border-hairline">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
          <h2 className="font-serif text-xl sm:text-2xl text-brand">Explore by program</h2>
          <p className="text-xs text-ink-muted">Select a category to filter the calendar</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {EVENT_TYPES.map((type) => {
            const meta = TYPE_CONFIG[type];
            const isSelected = filterType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setFilterType(isSelected ? '' : type);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`group text-left bg-surface border rounded-lg overflow-hidden transition-colors flex flex-col ${
                  isSelected ? 'border-brand ring-1 ring-brand' : 'border-hairline hover:border-brand/45'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-surface-muted border-b border-hairline">
                  <img
                    src={meta.image}
                    alt={`${type} program in Gelephu Mindfulness City`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-baseline justify-between gap-2 text-xs mb-1.5">
                    <span className="font-medium" style={{ color: meta.color }}>
                      {type}
                    </span>
                    <span className="font-mono text-ink-muted tabular-nums">
                      {categoryCounts[type]} listed
                    </span>
                  </div>
                  <p className="text-sm text-ink-muted leading-relaxed">{meta.summary}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
