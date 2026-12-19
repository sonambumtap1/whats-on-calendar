/**
 * What's on Calendar – Gelephu Mindfulness City
 * Google Apps Script backend (creates the "Events" sheet + JSON REST API for Vercel)
 *
 * SETUP
 *  1. Open your Google Sheet:
 *     https://docs.google.com/spreadsheets/d/16uU0_GYVS9KrCigk6eL_LIu7AfzuJ_NMIa6fGuA8e4o/edit
 *     (or create a new blank Google Sheet)
 *  2. Go to Extensions > Apps Script, delete any placeholder code, and paste this file.
 *  3. Change ADMIN_PIN (contributors) and MASTER_PIN (reviewers) to your own values.
 *  4. Select "setup" in the toolbar and click Run (authorize when prompted).
 *     -> Creates and formats the "Events" tab with all 16 columns.
 *  5. Click Deploy > New deployment > Select type: Web app
 *     - Execute as: Me
 *     - Who has access: Anyone
 *     Click Deploy and copy the Web app URL (ends in /exec).
 */

const SHEET_ID   = '16uU0_GYVS9KrCigk6eL_LIu7AfzuJ_NMIa6fGuA8e4o';
const SHEET_NAME = 'Events';
const ADMIN_PIN  = '1234';   // Shared with event contributors (submission only)
const MASTER_PIN = '2027!';  // Private reviewer PIN for the Vetting tab

const TZ = 'Asia/Thimphu';
const TYPES = ['Festival', 'Event', 'Tourism Activity'];
const STATUS = { PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected' };

const HEADERS = [
  'ID', 'Title', 'Type', 'StartDate', 'EndDate', 'StartTime', 'EndTime',
  'Venue', 'Description', 'Organizer', 'Contact', 'Link', 'CreatedAt',
  'Status', 'ReviewNote', 'ReviewedAt'
];

const COL = {};
HEADERS.forEach((h, i) => { COL[h] = i; });

/** Creates or updates the "Events" tab and applies formatting. Safe to re-run. */
function setup() {
  const ss = getSpreadsheet_();
  const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

  sh.getRange(1, 1, 1, HEADERS.length)
    .setValues([HEADERS])
    .setFontWeight('bold')
    .setBackground('#173E4A')
    .setFontColor('#ffffff');
  sh.setFrozenRows(1);

  // Backfill Status as Approved for any legacy rows that have a blank Status cell
  const last = sh.getLastRow();
  if (last >= 2) {
    const n = last - 1;
    const ids = sh.getRange(2, COL.ID + 1, n, 1).getValues();
    const st = sh.getRange(2, COL.Status + 1, n, 1).getValues();
    let changed = false;
    for (let i = 0; i < n; i++) {
      if (String(ids[i][0]).trim() && !String(st[i][0]).trim()) {
        st[i][0] = STATUS.APPROVED;
        changed = true;
      }
    }
    if (changed) sh.getRange(2, COL.Status + 1, n, 1).setValues(st);
  }

  // Formatting & column widths
  sh.getRange('D:E').setNumberFormat('yyyy-mm-dd');
  sh.getRange('F:G').setNumberFormat('hh:mm');
  sh.setColumnWidth(COL.ID + 1, 165);
  sh.setColumnWidth(COL.Title + 1, 250);
  sh.setColumnWidth(COL.Type + 1, 145);
  sh.setColumnWidth(COL.Venue + 1, 180);
  sh.setColumnWidth(COL.Description + 1, 320);
  sh.setColumnWidth(COL.Organizer + 1, 180);
  sh.setColumnWidth(COL.Contact + 1, 170);
  sh.setColumnWidth(COL.Link + 1, 210);
  sh.setColumnWidth(COL.Status + 1, 105);
  sh.setColumnWidth(COL.ReviewNote + 1, 240);

  return 'Sheet ready: ' + SHEET_NAME + ' (' + ss.getUrl() + ')';
}

/* ------------------------------------------------------------------ *
 *  HTTP WEB APP ENDPOINTS (for Vercel / GitHub frontend)
 * ------------------------------------------------------------------ */

function doGet(e) {
  const action = String((e && e.parameter && e.parameter.action) || 'events');
  try {
    if (action === 'pendingCount') {
      const count = readAll_().filter(ev => ev.status === STATUS.PENDING).length;
      return jsonOut_({ ok: true, count });
    }
    if (action === 'events') {
      const events = readAll_().filter(ev => ev.status === STATUS.APPROVED);
      return jsonOut_({ ok: true, events });
    }
    return jsonOut_({ ok: false, error: 'Unknown GET action.' });
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message });
  }
}

/**
 * Accepts POST JSON sent with Content-Type: text/plain;charset=utf-8
 * to avoid browser CORS preflight issues on static hosts like Vercel.
 */
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = String(body.action || '');

    if (action === 'add') {
      return jsonOut_(addEvent(body.data || {}, body.pin));
    }
    if (action === 'adminList') {
      return jsonOut_(adminGetEvents(body.pin));
    }
    if (action === 'review') {
      return jsonOut_(reviewEvent(body.pin, body.id, body.decision, body.note));
    }
    if (action === 'update') {
      return jsonOut_(updateEvent(body.pin, body.id, body.data || {}, body.status, body.note));
    }
    if (action === 'delete') {
      return jsonOut_(deleteEvent(body.pin, body.id));
    }
    return jsonOut_({ ok: false, error: 'Unknown POST action.' });
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message });
  }
}

/* ------------------------------------------------------------------ *
 *  CORE ACTIONS
 * ------------------------------------------------------------------ */

function addEvent(data, pin) {
  if (String(pin || '') !== String(ADMIN_PIN)) {
    return { ok: false, error: 'Invalid contributor PIN.' };
  }

  const title = cleanText_(data.title, 150);
  const type = String(data.type || '').trim();
  const startDate = String(data.startDate || '').trim();
  if (!title) return { ok: false, error: 'Title is required.' };
  if (TYPES.indexOf(type) < 0) return { ok: false, error: 'Choose a valid category.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { ok: false, error: 'Start date is required.' };

  const endDate = /^\d{4}-\d{2}-\d{2}$/.test(data.endDate || '') ? data.endDate : startDate;
  if (endDate < startDate) return { ok: false, error: 'End date cannot be before start date.' };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = getSheet_();
    const id = 'E' + Utilities.formatDate(new Date(), TZ, 'yyyyMMddHHmmss') + Math.floor(Math.random() * 900 + 100);
    sh.appendRow([
      id,
      safeCell_(title),
      type,
      startDate,
      endDate,
      String(data.startTime || '').trim().slice(0, 5),
      String(data.endTime || '').trim().slice(0, 5),
      safeCell_(cleanText_(data.venue, 200)),
      safeCell_(cleanText_(data.description, 2000)),
      safeCell_(cleanText_(data.organizer, 160)),
      safeCell_(cleanText_(data.contact, 160)),
      safeUrl_(data.link),
      Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'),
      STATUS.PENDING,
      '',
      ''
    ]);
    return { ok: true, id, status: STATUS.PENDING };
  } finally {
    lock.releaseLock();
  }
}

function adminGetEvents(pin) {
  if (!isMaster_(pin)) return { ok: false, error: 'Invalid master PIN.' };
  const all = readAll_();
  return {
    ok: true,
    pending: all.filter(ev => ev.status === STATUS.PENDING),
    reviewed: all
      .filter(ev => ev.status !== STATUS.PENDING)
      .sort((a, b) => String(b.reviewedAt).localeCompare(String(a.reviewedAt))),
    all
  };
}

function reviewEvent(pin, id, decision, note) {
  if (!isMaster_(pin)) return { ok: false, error: 'Invalid master PIN.' };
  const act = String(decision || '').toLowerCase();
  if (act !== 'approve' && act !== 'reject') return { ok: false, error: 'Unknown action.' };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = getSheet_();
    const row = findRow_(sh, id);
    if (row < 0) return { ok: false, error: 'Event not found.' };

    const newStatus = act === 'approve' ? STATUS.APPROVED : STATUS.REJECTED;
    const reviewedAt = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    sh.getRange(row, COL.Status + 1, 1, 3).setValues([
      [newStatus, safeCell_(cleanText_(note, 500)), reviewedAt]
    ]);
    return { ok: true, id: String(id), status: newStatus, reviewedAt };
  } finally {
    lock.releaseLock();
  }
}

function updateEvent(pin, id, data, status, note) {
  if (!isMaster_(pin)) return { ok: false, error: 'Invalid master PIN.' };
  const title = cleanText_(data.title, 150);
  const type = String(data.type || '').trim();
  const startDate = String(data.startDate || '').trim();
  const endDate = /^\d{4}-\d{2}-\d{2}$/.test(data.endDate || '') ? data.endDate : startDate;
  if (!title) return { ok: false, error: 'Title is required.' };
  if (TYPES.indexOf(type) < 0) return { ok: false, error: 'Choose a valid category.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { ok: false, error: 'Start date is required.' };
  if (endDate < startDate) return { ok: false, error: 'End date cannot be before start date.' };

  const validStatus = [STATUS.PENDING, STATUS.APPROVED, STATUS.REJECTED].indexOf(status) >= 0
    ? status
    : STATUS.PENDING;

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = getSheet_();
    const row = findRow_(sh, id);
    if (row < 0) return { ok: false, error: 'Event not found.' };

    const existingCreatedAt = fmtDateTime_(sh.getRange(row, COL.CreatedAt + 1).getValue());
    const reviewedAt = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    sh.getRange(row, 1, 1, HEADERS.length).setValues([[
      String(id),
      safeCell_(title),
      type,
      startDate,
      endDate,
      String(data.startTime || '').trim().slice(0, 5),
      String(data.endTime || '').trim().slice(0, 5),
      safeCell_(cleanText_(data.venue, 200)),
      safeCell_(cleanText_(data.description, 2000)),
      safeCell_(cleanText_(data.organizer, 160)),
      safeCell_(cleanText_(data.contact, 160)),
      safeUrl_(data.link),
      existingCreatedAt || reviewedAt,
      validStatus,
      safeCell_(cleanText_(note, 500)),
      reviewedAt
    ]]);
    return { ok: true, id: String(id), status: validStatus };
  } finally {
    lock.releaseLock();
  }
}

function deleteEvent(pin, id) {
  if (!isMaster_(pin)) return { ok: false, error: 'Invalid master PIN.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = getSheet_();
    const row = findRow_(sh, id);
    if (row < 0) return { ok: false, error: 'Event not found.' };
    sh.deleteRow(row);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------------ *
 *  HELPERS
 * ------------------------------------------------------------------ */

function getSpreadsheet_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  return SpreadsheetApp.openById(SHEET_ID);
}

function getSheet_() {
  const ss = getSpreadsheet_();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    setup();
    sh = ss.getSheetByName(SHEET_NAME);
  }
  return sh;
}

function readAll_() {
  const sh = getSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const rows = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
  return rows
    .filter(r => String(r[COL.ID] || '').trim() && String(r[COL.Title] || '').trim())
    .map(r => ({
      id: String(r[COL.ID]),
      title: String(r[COL.Title]),
      type: String(r[COL.Type]),
      startDate: fmtDate_(r[COL.StartDate]),
      endDate: fmtDate_(r[COL.EndDate]) || fmtDate_(r[COL.StartDate]),
      startTime: fmtTime_(r[COL.StartTime]),
      endTime: fmtTime_(r[COL.EndTime]),
      venue: String(r[COL.Venue] || ''),
      description: String(r[COL.Description] || ''),
      organizer: String(r[COL.Organizer] || ''),
      contact: String(r[COL.Contact] || ''),
      link: String(r[COL.Link] || ''),
      createdAt: fmtDateTime_(r[COL.CreatedAt]),
      status: String(r[COL.Status] || '').trim() || STATUS.APPROVED,
      reviewNote: String(r[COL.ReviewNote] || ''),
      reviewedAt: fmtDateTime_(r[COL.ReviewedAt])
    }))
    .sort((a, b) => (a.startDate + a.startTime).localeCompare(b.startDate + b.startTime));
}

function findRow_(sh, id) {
  const last = sh.getLastRow();
  if (last < 2) return -1;
  const ids = sh.getRange(2, COL.ID + 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return -1;
}

function isMaster_(pin) {
  return String(pin || '') === String(MASTER_PIN);
}

function fmtDate_(v) {
  if (!v) return '';
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v).slice(0, 10);
}

function fmtTime_(v) {
  if (!v) return '';
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'HH:mm');
  return String(v).slice(0, 5);
}

function fmtDateTime_(v) {
  if (!v) return '';
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm');
  return String(v);
}

function cleanText_(v, maxLen) {
  return String(v || '').trim().slice(0, maxLen);
}

function safeCell_(v) {
  // Prevent spreadsheet formula injection from user-submitted strings
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function safeUrl_(v) {
  const s = String(v || '').trim().slice(0, 500);
  if (!s) return '';
  return /^https?:\/\//i.test(s) ? s : '';
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
