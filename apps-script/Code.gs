// Standalone Apps Script project. Deploy > Web app > Execute as: Me, Who has access: Anyone.
// The account you deploy with must have Editor access to the spreadsheet (sme.terracore@gmail.com does).
const SHEET_ID = '1BK7BQqnVRN1wyBNgQ32vP2GLeHD5RHym';   // never depends on the file name
const CLIENT_ID = 'your-oauth-client-id.apps.googleusercontent.com';
const DISPATCH = 'Dispatch';
const SESSION_DAYS = 30;   // sign in with Google once, stay signed in this long on a device
// First 9 columns = Excel export. The rest are TMS working columns (added to the right if a tab lacks them).
const COLS = ['Date','Vehicle Number','Driver Name','Material / Grade','Net Dispatch (MT) at Weight bridge','Correction','Net Dispatch from mines','Correction amount','Loading Received',
  'Transporter','Driver Mobile','Call Status','Vehicle Status','Rawana At','Timer (min)','Confirm By','Arrived At','Next Follow-up','Location Shared','ID','Updated By'];
const WB = 'Net Dispatch (MT) at Weight bridge';
const ss_ = () => SpreadsheetApp.openById(SHEET_ID);

function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    if (q.action === 'login') {   // Google sign-in happens once here; everything after uses the 30-day session
      const email = verify_(q.idToken);
      if (!member_(email)) throw new Error('Access denied: ' + email + ' is not shared on this spreadsheet');
      const exp = Date.now() + SESSION_DAYS * 864e5;
      return out_({ user: email, session: sign_(Utilities.base64EncodeWebSafe(email + '|' + exp)), expires: exp });
    }
    const email = readSession_(q.session);
    if (!member_(email)) throw new Error('Access denied: ' + email + ' is not shared on this spreadsheet');   // unsharing someone cuts them off at once
    if (q.action === 'schema') return out_({ user: email, schema: schema_() });
    if (q.action === 'table') return out_(Object.assign({ user: email }, readTab_(q.tab)));   // generic read-only, for future modules
    if (q.action === 'preview') return out_(publicStats_(true));   // website dashboard preview, shown even while hidden on the site
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      const d = dispatch_();
      if (q.action === 'add') q.rows.forEach((r, i) => {
        Object.assign(r, { 'Call Status': 'pending', 'Vehicle Status': 'new', ID: 'V' + Date.now() + i, 'Updated By': email });
        d.sh.appendRow(d.h.map(c => r[c] === undefined ? '' : r[c]));
      });
      if (q.action === 'update') update_(d, q.id, q.patch, email);
      if (q.action === 'delete') d.sh.deleteRow(findRow_(d, q.id));
      if (q.action === 'transporter') simpleTab_('Transporters', 'Name').appendRow([q.name]);
      if (q.action === 'setting') { const s = simpleTab_('Settings', 'Key', 'Value'), k = s.getRange(2, 1, Math.max(s.getLastRow() - 1, 1), 1).getValues().flat().indexOf(q.key);
        k < 0 ? s.appendRow([q.key, q.value]) : s.getRange(k + 2, 2).setValue(q.value); }
    } finally { lock.releaseLock(); }
    if (q.action !== 'list') CacheService.getScriptCache().remove('pub');   // website numbers refresh right after any change
    return out_({ user: email, rows: rows_(), transporters: list_('Transporters'), settings: settings_() });
  } catch (err) { return out_({ error: String(err.message || err) }); }
}

// Public, read-only: the website dashboard. Totals only, no vehicle numbers, drivers, phones or transporters. Cached 60 s.
function doGet(e) {
  try {
    if (!e || !e.parameter || e.parameter.action !== 'public') throw new Error('Unknown request');
    const cache = CacheService.getScriptCache(), hit = cache.get('pub');
    if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
    const body = JSON.stringify(publicStats_(false));
    cache.put('pub', body, 60);
    return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
  } catch (err) { return out_({ error: String(err.message || err) }); }
}
const WEB_DEFAULT = { enabled: true, heading: 'Live from our plant', kpis: true, trend: true, materials: true };
function publicStats_(all) {
  let cfg = WEB_DEFAULT; try { cfg = Object.assign({}, WEB_DEFAULT, JSON.parse(settings_().webDashboard || '{}')); } catch (x) {}
  if (!cfg.enabled && !all) return { enabled: false };
  const tz = ss_().getSpreadsheetTimeZone(), t = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'), mo = t.slice(0, 7), NET = 'Net Dispatch from mines';
  const rows = rows_(), mt = r => Number(r[NET] || r[WB]) || 0, sum = a => a.reduce((x, r) => x + mt(r), 0);
  const td = rows.filter(r => r.Date === t), mn = rows.filter(r => String(r.Date).slice(0, 7) === mo), out = { enabled: cfg.enabled, cfg: cfg, updated: new Date().toISOString() };
  const r3 = n => Math.round(n * 1000) / 1000;
  if (cfg.kpis || all) out.kpis = { vehiclesToday: td.length, mtToday: r3(sum(td)), vehiclesMonth: mn.length, mtMonth: r3(sum(mn)) };
  if (cfg.trend || all) { const days = {}; rows.forEach(r => { if (r.Date) days[r.Date] = (days[r.Date] || 0) + mt(r); });
    out.trend = Object.keys(days).sort().slice(-14).map(d => [d, r3(days[d])]); }
  if (cfg.materials || all) { const m = {}; mn.forEach(r => { const k = String(r['Material / Grade'] || '').trim(); if (k) m[k] = (m[k] || 0) + mt(r); });
    out.materials = Object.keys(m).map(k => [k, r3(m[k])]).sort((a, b) => b[1] - a[1]).slice(0, 6); }
  return out;
}

// ---- Dispatch (header-driven: column order in the sheet does not matter)
function dispatch_() {
  let sh = ss_().getSheetByName(DISPATCH);
  if (!sh) { sh = ss_().insertSheet(DISPATCH); sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold'); sh.setFrozenRows(1); }
  const lc = Math.max(sh.getLastColumn(), 1), h = sh.getRange(1, 1, 1, lc).getValues()[0].map(String);
  const missing = COLS.filter(c => h.indexOf(c) < 0);          // only ever appends headers to the right
  if (missing.length && h.some(x => x)) { sh.getRange(1, h.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold'); h.push.apply(h, missing); }
  return { sh: sh, h: h };
}
function rows_() {
  const d = dispatch_(), n = d.sh.getLastRow() - 1; if (n < 1) return [];
  const tz = ss_().getSpreadsheetTimeZone(), id = d.h.indexOf('ID'), vn = d.h.indexOf('Vehicle Number');
  return d.sh.getRange(2, 1, n, d.h.length).getValues().map((v, i) => {
    const o = {}; d.h.forEach((c, j) => { if (c) o[c] = dv_(v[j], c === 'Date', tz); });
    o.ID = o.ID || 'L' + (i + 2); return v[vn] === '' && !o.ID.startsWith('V') ? null : o;   // legacy rows without an ID get L<row>
  }).filter(Boolean);
}
function findRow_(d, id) {
  const ids = d.sh.getRange(2, d.h.indexOf('ID') + 1, Math.max(d.sh.getLastRow() - 1, 1), 1).getValues().flat(), i = ids.indexOf(id);
  if (i >= 0) return i + 2; if (/^L\d+$/.test(id)) return +id.slice(1); throw new Error('Vehicle not found');
}
function update_(d, id, patch, email) {
  const row = findRow_(d, id), rg = d.sh.getRange(row, 1, 1, d.h.length), v = rg.getValues()[0], f = rg.getFormulas()[0];
  const put = (name, val) => { const c = d.h.indexOf(name); if (c >= 0 && !f[c]) v[c] = val; };   // never overwrite a formula
  Object.keys(patch).forEach(k => put(k, patch[k]));
  if (WB in patch || 'Correction' in patch) {   // same maths as the old register
    const wb = v[d.h.indexOf(WB)], c = Number(v[d.h.indexOf('Correction')] || 0), blank = wb === '' || wb === null;
    const net = blank ? '' : Math.round((Number(wb) + c) * 1000) / 1000;
    put('Net Dispatch from mines', net); put('Loading Received', blank ? '' : Math.round(net * 50 * 100) / 100); put('Correction amount', c !== 0 ? 300 : 0);
  }
  put('Updated By', email);
  rg.setValues([v.map((x, j) => f[j] || x)]);
}

// ---- Helpers for TMS side tabs
function simpleTab_(name) {
  const head = Array.prototype.slice.call(arguments, 1); let s = ss_().getSheetByName(name);
  if (!s) { s = ss_().insertSheet(name); s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); s.setFrozenRows(1); }
  else if (String(s.getRange(1, 1).getValue()) !== head[0]) throw new Error('Tab "' + name + '" exists with a different layout (expected first header "' + head[0] + '")');
  return s;
}
function list_(name) { const s = simpleTab_(name, 'Name'); return s.getLastRow() < 2 ? [] : s.getRange(2, 1, s.getLastRow() - 1, 1).getValues().flat(); }
function settings_() { const s = simpleTab_('Settings', 'Key', 'Value'); return s.getLastRow() < 2 ? {} : Object.fromEntries(s.getRange(2, 1, s.getLastRow() - 1, 2).getValues()); }

// ---- Discovery: tabs and headers, found by content, never by cell coordinates
function headerRow_(top) { for (let i = 0; i < top.length; i++) if (top[i].filter(x => String(x) !== '').length >= 3) return i + 1; return 0; }
function schema_() {
  return ss_().getSheets().map(s => {
    const lr = s.getLastRow(), lc = s.getLastColumn(), top = lr && lc ? s.getRange(1, 1, Math.min(lr, 15), Math.min(lc, 40)).getDisplayValues() : [], hr = headerRow_(top);
    return { name: s.getName(), rows: Math.max(lr - hr, 0), headerRow: hr, hidden: s.isSheetHidden(), headers: hr ? top[hr - 1].filter(x => x !== '') : [] };
  });
}
function readTab_(name) {   // any tab as header-keyed rows, read-only (max 5000 rows)
  const s = ss_().getSheetByName(name); if (!s) throw new Error('Tab not found: ' + name);
  const lr = s.getLastRow(), lc = s.getLastColumn(); if (!lr || !lc) return { headers: [], rows: [] };
  const hr = headerRow_(s.getRange(1, 1, Math.min(lr, 15), Math.min(lc, 40)).getDisplayValues()); if (!hr || lr <= hr) return { headers: [], rows: [] };
  const all = s.getRange(hr, 1, Math.min(lr - hr + 1, 5001), lc).getValues(), h = all[0].map(String), tz = ss_().getSpreadsheetTimeZone();
  return { headers: h.filter(Boolean), rows: all.slice(1).filter(r => r.some(x => x !== '')).map(r => Object.fromEntries(h.map((c, j) => [c, dv_(r[j], true, tz)]).filter(x => x[0]))) };
}
function dv_(v, dateOnly, tz) { return v instanceof Date ? (dateOnly ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : v.toISOString()) : v; }

// ---- Auth: Google ID token is used once (login); after that a signed 30-day session. Must be shared on the spreadsheet.
function verify_(t) {
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(t), { muteHttpExceptions: true }), d = JSON.parse(r.getContentText());
  if (r.getResponseCode() !== 200 || d.aud !== CLIENT_ID || d.email_verified !== 'true') throw new Error('Google sign-in expired or invalid, please sign in again');
  return d.email.toLowerCase();
}
function secret_() {
  const p = PropertiesService.getScriptProperties(); let s = p.getProperty('SESSION_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SESSION_SECRET', s); }
  return s;
}
function sign_(payload) { return payload + '.' + Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secret_())); }
function readSession_(t) {
  const bad = new Error('Session expired, please sign in again');
  if (!t || typeof t !== 'string') throw bad;
  const i = t.lastIndexOf('.'); if (i < 0 || sign_(t.slice(0, i)) !== t) throw bad;
  const p = Utilities.newBlob(Utilities.base64DecodeWebSafe(t.slice(0, i))).getDataAsString().split('|');
  if (Date.now() > Number(p[1])) throw bad;
  return p[0];
}
function member_(email) {
  const f = ss_(), all = f.getEditors().concat(f.getViewers()).map(u => u.getEmail().toLowerCase());
  try { all.push(DriveApp.getFileById(SHEET_ID).getOwner().getEmail().toLowerCase()); } catch (e) {}
  return all.indexOf(email) >= 0;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// Run once from the editor (Run > describeSheet) to authorise, and to see every tab with its headers in the log.
function describeSheet() { Logger.log(JSON.stringify(schema_(), null, 1)); }
