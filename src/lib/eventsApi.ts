import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, MASTER_ADMIN_EMAIL, OperationType } from './firebase';
import {
  CalendarEvent,
  EventDraft,
  EventStatus,
  EventType,
  FIELD_LIMITS,
  getTodayIso,
  toIsoDate,
  validateEventDraft,
} from './types';

const EVENTS_COLLECTION = 'events';
const STATS_DOC_PATH = 'meta/stats';
const ADMINS_COLLECTION = 'admins';

const CONTRIBUTOR_PIN = String(import.meta.env.VITE_CONTRIBUTOR_PIN || '1234');

function mapDocToEvent(id: string, data: Record<string, unknown>): CalendarEvent {
  return {
    id,
    title: String(data.title || ''),
    type: (data.type as EventType) || 'Event',
    startDate: String(data.startDate || ''),
    endDate: String(data.endDate || data.startDate || ''),
    startTime: String(data.startTime || ''),
    endTime: String(data.endTime || ''),
    venue: String(data.venue || ''),
    description: String(data.description || ''),
    organizer: String(data.organizer || ''),
    contact: String(data.contact || ''),
    link: String(data.link || ''),
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
    status: (data.status as EventStatus) || 'Pending',
    reviewNote: String(data.reviewNote || ''),
    reviewedAt: data.reviewedAt instanceof Timestamp ? data.reviewedAt : null,
    submittedBy: String(data.submittedBy || ''),
  };
}

function generateEventId(): string {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  const rand = Math.floor(Math.random() * 900 + 100);
  return `E${stamp}${rand}`;
}

export async function fetchApprovedEvents(): Promise<CalendarEvent[]> {
  try {
    const q = query(
      collection(db, EVENTS_COLLECTION),
      where('status', '==', 'Approved'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToEvent(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (a.startDate + a.startTime).localeCompare(b.startDate + b.startTime));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, EVENTS_COLLECTION);
  }
}

export async function fetchPendingCount(): Promise<number> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'stats'));
    if (!snap.exists()) return 0;
    const data = snap.data();
    return typeof data.pendingCount === 'number' ? data.pendingCount : 0;
  } catch (error) {
    console.warn('Could not read pending count badge:', error);
    return 0;
  }
}

export async function submitPublicEvent(
  draft: EventDraft,
  pin: string
): Promise<{ id: string }> {
  if (pin.trim() !== CONTRIBUTOR_PIN) {
    throw new Error('Invalid contributor PIN.');
  }
  const validationError = validateEventDraft(draft);
  if (validationError) {
    throw new Error(validationError);
  }

  const eventId = generateEventId();
  const startDate = draft.startDate.trim();
  const endDate = draft.endDate.trim() || startDate;
  const submittedBy = auth.currentUser?.uid || '';

  const payload = {
    title: draft.title.trim().slice(0, FIELD_LIMITS.titleMax),
    type: draft.type as EventType,
    startDate,
    endDate,
    startTime: draft.startTime.trim(),
    endTime: draft.endTime.trim(),
    venue: draft.venue.trim().slice(0, FIELD_LIMITS.venueMax),
    description: draft.description.trim().slice(0, FIELD_LIMITS.descriptionMax),
    organizer: draft.organizer.trim().slice(0, FIELD_LIMITS.organizerMax),
    contact: draft.contact.trim().slice(0, FIELD_LIMITS.contactMax),
    link: draft.link.trim().slice(0, FIELD_LIMITS.linkMax),
    createdAt: serverTimestamp(),
    status: 'Pending' as EventStatus,
    reviewNote: '',
    reviewedAt: null,
    submittedBy,
  };

  try {
    const statsRef = doc(db, 'meta', 'stats');
    const statsSnap = await getDoc(statsRef);
    const batch = writeBatch(db);
    batch.set(doc(db, EVENTS_COLLECTION, eventId), payload);

    if (statsSnap.exists()) {
      const currentPending =
        typeof statsSnap.data().pendingCount === 'number'
          ? statsSnap.data().pendingCount
          : 0;
      const currentApproved =
        typeof statsSnap.data().approvedCount === 'number'
          ? statsSnap.data().approvedCount
          : 0;
      batch.update(statsRef, {
        pendingCount: currentPending + 1,
        lastEventId: eventId,
        updatedAt: serverTimestamp(),
      });
      void currentApproved;
    } else {
      batch.set(statsRef, {
        pendingCount: 1,
        approvedCount: 0,
        lastEventId: eventId,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { id: eventId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${EVENTS_COLLECTION}/${eventId}`);
  }
}

export async function checkIsAuthorizedAdmin(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  if (user.email === MASTER_ADMIN_EMAIL && user.emailVerified) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, ADMINS_COLLECTION, user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

async function syncStatsFromEvents(events: CalendarEvent[], lastEventId: string) {
  const pendingCount = events.filter((e) => e.status === 'Pending').length;
  const approvedCount = events.filter((e) => e.status === 'Approved').length;
  try {
    await setDoc(doc(db, 'meta', 'stats'), {
      pendingCount,
      approvedCount,
      lastEventId: lastEventId || 'sync',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, STATS_DOC_PATH);
  }
}

export async function fetchAdminQueue(): Promise<{
  pending: CalendarEvent[];
  reviewed: CalendarEvent[];
  all: CalendarEvent[];
}> {
  try {
    const q = query(collection(db, EVENTS_COLLECTION), limit(300));
    const snap = await getDocs(q);
    const all = snap.docs
      .map((d) => mapDocToEvent(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (a.startDate + a.startTime).localeCompare(b.startDate + b.startTime));

    const pending = all.filter((e) => e.status === 'Pending');
    const reviewed = all
      .filter((e) => e.status !== 'Pending')
      .sort((a, b) => {
        const at = a.reviewedAt?.toMillis() ?? 0;
        const bt = b.reviewedAt?.toMillis() ?? 0;
        return bt - at;
      });

    await syncStatsFromEvents(all, all[0]?.id || 'sync');
    return { pending, reviewed, all };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, EVENTS_COLLECTION);
  }
}

export async function reviewEventRecord(
  eventId: string,
  action: 'approve' | 'reject',
  note: string
): Promise<EventStatus> {
  const newStatus: EventStatus = action === 'approve' ? 'Approved' : 'Rejected';
  try {
    await updateDoc(doc(db, EVENTS_COLLECTION, eventId), {
      status: newStatus,
      reviewNote: note.trim().slice(0, FIELD_LIMITS.reviewNoteMax),
      reviewedAt: serverTimestamp(),
    });
    return newStatus;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${EVENTS_COLLECTION}/${eventId}`);
  }
}

export async function updateEventRecord(
  eventId: string,
  draft: EventDraft,
  status: EventStatus,
  reviewNote: string
): Promise<void> {
  const validationError = validateEventDraft(draft);
  if (validationError) throw new Error(validationError);

  const startDate = draft.startDate.trim();
  const endDate = draft.endDate.trim() || startDate;
  try {
    await updateDoc(doc(db, EVENTS_COLLECTION, eventId), {
      title: draft.title.trim().slice(0, FIELD_LIMITS.titleMax),
      type: draft.type as EventType,
      startDate,
      endDate,
      startTime: draft.startTime.trim(),
      endTime: draft.endTime.trim(),
      venue: draft.venue.trim().slice(0, FIELD_LIMITS.venueMax),
      description: draft.description.trim().slice(0, FIELD_LIMITS.descriptionMax),
      organizer: draft.organizer.trim().slice(0, FIELD_LIMITS.organizerMax),
      contact: draft.contact.trim().slice(0, FIELD_LIMITS.contactMax),
      link: draft.link.trim().slice(0, FIELD_LIMITS.linkMax),
      status,
      reviewNote: reviewNote.trim().slice(0, FIELD_LIMITS.reviewNoteMax),
      reviewedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${EVENTS_COLLECTION}/${eventId}`);
  }
}

export async function deleteEventRecord(eventId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, EVENTS_COLLECTION, eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${EVENTS_COLLECTION}/${eventId}`);
  }
}

/**
 * Admin-only explicit seeding helper for demonstrating the calendar layout
 * with realistic Gelephu Mindfulness City listings. Never runs on mount.
 */
export async function seedSampleEvents(): Promise<number> {
  const today = new Date(`${getTodayIso()}T00:00:00`);
  const addDays = (offset: number) => {
    const dt = new Date(today);
    dt.setDate(dt.getDate() + offset);
    return toIsoDate(dt);
  };

  const samples: Array<Omit<CalendarEvent, 'id' | 'createdAt' | 'reviewedAt' | 'submittedBy'>> = [
    {
      title: 'Gelephu Winter Tshechu & Mask Dance',
      type: 'Festival',
      startDate: addDays(2),
      endDate: addDays(4),
      startTime: '09:00',
      endTime: '16:30',
      venue: 'Gelephu Dzong Courtyard',
      description:
        'Three days of traditional sacred mask dances (Cham), folk performances, and blessings celebrating community harmony in the southern foothills.',
      organizer: 'Sarpang Dzongkhag Culture Office',
      contact: 'culture@sarpang.gov.bt',
      link: 'https://gmc.bt',
      status: 'Approved',
      reviewNote: 'Verified annual festival listing.',
    },
    {
      title: 'Mindfulness City Architecture Dialogue',
      type: 'Event',
      startDate: addDays(6),
      endDate: addDays(6),
      startTime: '10:00',
      endTime: '13:00',
      venue: 'Timber Civic Pavilion',
      description:
        'Architects, urban planners, and local craftspeople discuss vernacular Bhutanese timber framing, passive cooling, and riverfront walkways.',
      organizer: 'GMC Urban Design Studio',
      contact: '+975 17 00 12 34',
      link: 'https://gmc.bt',
      status: 'Approved',
      reviewNote: 'Confirmed speaker schedule.',
    },
    {
      title: 'Mao River Dawn Birding & Forest Walk',
      type: 'Tourism Activity',
      startDate: addDays(8),
      endDate: addDays(8),
      startTime: '06:00',
      endTime: '09:30',
      venue: 'Mao River Overlook Boardwalk',
      description:
        'Guided small-group naturalist walk through subtropical sal forest looking for hornbills, river terns, and medicinal botanicals. Comfortable walking shoes recommended.',
      organizer: 'Southern Foothills Eco-Guides',
      contact: 'walks@gelephueco.bt',
      link: '',
      status: 'Approved',
      reviewNote: 'Approved seasonal trail activity.',
    },
    {
      title: 'Artisans & Organic Harvest Market',
      type: 'Event',
      startDate: addDays(11),
      endDate: addDays(12),
      startTime: '08:30',
      endTime: '15:00',
      venue: 'Central Garden Courtyard',
      description:
        'Weekend gathering featuring handwoven textiles, bamboo basketry, local citrus, ginger infusions, and live Dranyen music.',
      organizer: 'Gelephu Growers & Weavers Cooperative',
      contact: 'market@gelephucoop.bt',
      link: '',
      status: 'Approved',
      reviewNote: '',
    },
    {
      title: 'Gelephu Hot Spring Wellness Retreat',
      type: 'Tourism Activity',
      startDate: addDays(14),
      endDate: addDays(16),
      startTime: '07:30',
      endTime: '18:00',
      venue: 'Gelephu Tshachu Sanctuary',
      description:
        'Three-day restorative itinerary combining traditional herbal soaking, guided breathwork, and locally sourced seasonal meals.',
      organizer: 'Mindfulness Hospitality Circle',
      contact: 'retreats@gmc-wellness.bt',
      link: '',
      status: 'Pending',
      reviewNote: '',
    },
    {
      title: 'Royal Manas Corridor Cycling Loop',
      type: 'Tourism Activity',
      startDate: addDays(19),
      endDate: addDays(19),
      startTime: '07:00',
      endTime: '12:00',
      venue: 'Gelephu East Gate Trailhead',
      description:
        'Moderate 38 km scenic cycling route following foothills streams and rural orange groves with hydration stops hosted by village youth groups.',
      organizer: 'Sarpang Cycling Collective',
      contact: '+975 77 00 44 19',
      link: '',
      status: 'Approved',
      reviewNote: 'Route safety cleared.',
    },
  ];

  const batch = writeBatch(db);
  samples.forEach((item, idx) => {
    const id = `SAMPLE${new Date().toISOString().replace(/\D/g, '').slice(0, 10)}${String(idx + 1).padStart(2, '0')}`;
    batch.set(doc(db, EVENTS_COLLECTION, id), {
      ...item,
      createdAt: serverTimestamp(),
      reviewedAt: item.status === 'Approved' ? serverTimestamp() : null,
      submittedBy: auth.currentUser?.uid || '',
    });
  });

  try {
    await batch.commit();
    return samples.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, EVENTS_COLLECTION);
  }
}
