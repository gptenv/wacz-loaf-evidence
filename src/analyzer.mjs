const MAX_BYTES = 12 * 1024 * 1024;
const MAX_RECORDS = 5000;
const hex = bytes => [...bytes].map(x => x.toString(16).padStart(2, '0')).join('');
async function digest(bytes) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))); }
function safeUrl(value) { try { const u = new URL(value); if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) return null; return u.href; } catch { return null; } }
function parseHeaders(text) { const out = {}; for (const line of text.split(/\r?\n/)) { const p = line.indexOf(':'); if (p > 0) out[line.slice(0, p).trim().toLowerCase()] = line.slice(p + 1).trim(); } return out; }
function separator(bytes, start, end) { for (let i = start; i < end - 1; i++) { if (bytes[i] === 10 && bytes[i + 1] === 10) return { at: i, size: 2 }; if (i + 3 < end && bytes[i] === 13 && bytes[i + 1] === 10 && bytes[i + 2] === 13 && bytes[i + 3] === 10) return { at: i, size: 4 }; } return null; }
function decodeHttp(bytes) { const s = separator(bytes, 0, bytes.length); if (!s) return { headers: {}, body: bytes }; const head = new TextDecoder().decode(bytes.subarray(0, s.at)); if (!/^HTTP\/\d(?:\.\d)?\s+\d+/.test(head)) return { headers: {}, body: bytes }; const lines = head.split(/\r?\n/); const statusLine = lines.shift(); return { statusLine, headers: parseHeaders(lines.join('\n')), body: bytes.subarray(s.at + s.size) }; }
function base64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); }
export async function analyzeWarcBytes(input, { filename = 'capture.warc' } = {}) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length > MAX_BYTES) throw new Error('WARC input exceeds 12 MiB.');
  const records = []; let p = 0;
  while (p < bytes.length) {
    while (p < bytes.length && (bytes[p] === 10 || bytes[p] === 13)) p++;
    if (p >= bytes.length) break;
    if (records.length >= MAX_RECORDS) throw new Error('WARC exceeds 5,000 records.');
    const start = p; let lineEnd = -1;
    for (let i = p; i < Math.min(bytes.length, p + 2048); i++) if (bytes[i] === 10) { lineEnd = i; break; }
    if (lineEnd < 0) throw new Error('Invalid WARC: incomplete record start line.');
    const first = new TextDecoder().decode(bytes.subarray(p, lineEnd)).replace(/\r$/, '');
    if (!/^WARC\/1\.[01]$/.test(first)) throw new Error(`Invalid WARC version at byte ${p}.`);
    p = lineEnd + 1; let hEnd = -1;
    for (let i = p; i < Math.min(bytes.length, p + 65536); i++) if (bytes[i] === 10 && bytes[i - 1] === 10) { hEnd = i + 1; break; }
    if (hEnd < 0) for (let i = p + 3; i < Math.min(bytes.length, p + 65536); i++) if (bytes[i - 3] === 13 && bytes[i - 2] === 10 && bytes[i - 1] === 13 && bytes[i] === 10) { hEnd = i + 1; break; }
    if (hEnd < 0) throw new Error('WARC headers are incomplete or exceed 64 KiB.');
    const headers = parseHeaders(new TextDecoder().decode(bytes.subarray(p, hEnd)));
    const length = Number(headers['content-length']);
    if (!Number.isSafeInteger(length) || length < 0 || hEnd + length > bytes.length) throw new Error('WARC Content-Length is invalid or truncated.');
    const recordEnd = hEnd + length, raw = bytes.subarray(hEnd, recordEnd); p = recordEnd;
    while (p < bytes.length && (bytes[p] === 10 || bytes[p] === 13)) p++;
    const type = headers['warc-type'] || 'unknown', url = safeUrl(headers['warc-target-uri'] || '');
    const http = type === 'response' ? decodeHttp(raw) : { headers: {}, body: raw };
    const mimeType = (http.headers['content-type'] || headers['content-type'] || '').split(';')[0].toLowerCase() || null;
    const isText = /^(text\/html|text\/plain|text\/vtt|text\/srt|application\/x-subrip)$/.test(mimeType || '');
    const recordBytes = bytes.subarray(start, recordEnd);
    records.push({ index: records.length, type, url, date: headers['warc-date'] || null, recordId: headers['warc-record-id'] || null, warcDigest: headers['warc-payload-digest'] || null, blockDigest: headers['warc-block-digest'] || null, recordBytes: recordBytes.length, sha256: await digest(recordBytes), httpStatus: http.statusLine || null, mimeType, bodyBytes: http.body.length, bodyBase64: isText ? base64(http.body) : null, preview: isText ? new TextDecoder().decode(http.body.subarray(0, 2048)) : null });
  }
  const byUrl = new Map(); for (const r of records) if (r.url) { const a = byUrl.get(r.url) || []; a.push(r.index); byUrl.set(r.url, a); }
  return { schema: 'wacz-loaf-evidence-inventory-v1', filename: String(filename).slice(0, 200), sourceBytes: bytes.length, sourceSha256: await digest(bytes), recordCount: records.length, records, revisionGroups: [...byUrl].filter(([, indexes]) => indexes.length > 1).map(([url, recordIndexes]) => ({ url, recordIndexes })), captionRecordIndexes: records.filter(r => /vtt|srt|subtitle|transcript/i.test(`${r.mimeType || ''} ${r.url || ''}`)).map(r => r.index), limitations: ['Only uncompressed WARC 1.0/1.1 response streams are supported; extract WACZ ZIP and compressed WARC locally first.', 'Declared WARC digest headers are preserved, not algorithm-validated. SHA-256 is computed per complete record.', 'This does not establish source authenticity, capture completeness, or replay correctness.'] };
}
export function selectWarcRecords(inventory, indexes) {
  if (!inventory || inventory.schema !== 'wacz-loaf-evidence-inventory-v1' || !Array.isArray(indexes) || indexes.length > 100) throw new Error('Provide a valid inventory and up to 100 record indexes.');
  const seen = new Set(); const selected = indexes.map(i => { if (!Number.isInteger(i) || i < 0 || i >= inventory.records.length || seen.has(i)) throw new Error('Record indexes must be unique and in range.'); seen.add(i); const r = inventory.records[i]; return { index: r.index, type: r.type, url: r.url, date: r.date, mimeType: r.mimeType, bodyBytes: r.bodyBytes, recordBytes: r.recordBytes, sha256: r.sha256, declaredPayloadDigest: r.warcDigest, preview: r.preview }; });
  return { schema: 'wacz-loaf-evidence-selection-v1', source: { filename: inventory.filename, sha256: inventory.sourceSha256, bytes: inventory.sourceBytes }, selectedCount: selected.length, selected, revisionGroups: inventory.revisionGroups, createdAt: new Date().toISOString() };
}
export async function validateWarcSelection(selection) {
  if (!selection || selection.schema !== 'wacz-loaf-evidence-selection-v1' || !Array.isArray(selection.selected) || selection.selected.length > 100) throw new Error('Provide a valid WARC selection manifest.');
  for (const r of selection.selected) if (!Number.isInteger(r.index) || !/^[a-f0-9]{64}$/.test(r.sha256 || '') || (r.url !== null && safeUrl(r.url) !== r.url)) throw new Error('Selection contains an invalid index, SHA-256 value, or URL.');
  const raw = new TextEncoder().encode(JSON.stringify(selection)); if (raw.length > 256000) throw new Error('Selection manifest exceeds 256 KB.');
  return { schema: 'wacz-loaf-evidence-report-v1', verified: true, selectionSha256: await digest(raw), source: selection.source, selectedCount: selection.selected.length, captionCandidates: selection.selected.filter(r => /vtt|srt|subtitle|transcript/i.test(`${r.mimeType || ''} ${r.url || ''}`)).map(r => r.index), revisionGroups: selection.revisionGroups || [], limitations: ['This validates report metadata only. It cannot inspect the original WARC/WACZ bytes.', 'A SHA-256 value proves identity only when independently recomputed from the source record.', 'This is not legal advice or a certification of authenticity.'] };
}
export function compareWarcSelections(before,after){
  for(const x of [before,after])if(!x||x.schema!=='wacz-loaf-evidence-selection-v1'||!Array.isArray(x.selected)||x.selected.length>100)throw new Error('Both inputs must be valid WARC selection manifests with at most 100 records.');
  const key=r=>`${r.url||''}\n${r.date||''}\n${r.sha256}`;const a=new Map(before.selected.map(r=>[key(r),r])),b=new Map(after.selected.map(r=>[key(r),r]));
  const added=[...b].filter(([k])=>!a.has(k)).map(([,v])=>v),removed=[...a].filter(([k])=>!b.has(k)).map(([,v])=>v),unchanged=[...a].filter(([k])=>b.has(k)).map(([,v])=>v);
  const changedUrls=new Map();for(const r of [...added,...removed]){const xs=changedUrls.get(r.url||'')||[];xs.push(r);changedUrls.set(r.url||'',xs);}
  return{schema:'wacz-loaf-evidence-dossier-v1',before:{filename:before.source?.filename,sha256:before.source?.sha256,bytes:before.source?.bytes},after:{filename:after.source?.filename,sha256:after.source?.sha256,bytes:after.source?.bytes},counts:{added:added.length,removed:removed.length,unchanged:unchanged.length},added,removed,unchanged,changedUrls:[...changedUrls].map(([url,records])=>({url,records})),limitations:['A hash match means identity only if the digest was independently computed from the source record.','This report does not certify the authenticity, completeness, or legal admissibility of either capture.']};
}
export function previewWarcComparison(before,after){
  for(const x of [before,after])if(!x||x.schema!=='wacz-loaf-evidence-selection-v1'||!Array.isArray(x.selected)||x.selected.length>10)throw new Error('Free preview supports up to 10 selected records per capture; use the paid dossier for up to 100.');
  const full=compareWarcSelections(before,after);return{schema:'wacz-loaf-evidence-preview-v1',before:full.before,after:full.after,counts:full.counts,changedUrls:full.changedUrls.map(x=>x.url),limits:{maxRecordsPerCapture:10,fullRecordDetails:'Paid dossier supports up to 100 records per capture.'}};
}
