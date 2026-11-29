// PhishGuard scoring engine: pure functions, no DOM, so it runs in the browser and under `node --test`.

export const MAX_LENGTH = 5000;

// Endings that make a bare "word.word" a website, not a file name like report.pdf.
const TLDS = new Set(('com net org in co io info biz xyz top click zip online site live app me ly gl ru cn tk ml ga cf gq ' +
  'shop store link sbi bank gov edu ac uk us ai dev cc tv ws pw icu buzz cam rest win loan work club vip mobi pro').split(' '));
const URL_RE = /https?:\/\/[^\s<>"']+|(?<![@\w.-])(?:www\.)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?![\w@-])(?::\d+)?(?:\/[^\s<>"']*)?/gi;
const IP_RE = /^\d{1,3}(\.\d{1,3}){3}$/;

const toUrl = s => { try { return new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { return null; } };

/** Every link in the text, as written (no scheme added), without duplicates or e-mail addresses. */
export function extractUrls(text) {
  const found = new Set();
  for (let m of text.match(URL_RE) ?? []) {
    m = m.replace(/[.,;:!?)\]'"]+$/, '');
    const u = toUrl(m);
    if (u && (IP_RE.test(u.hostname) || TLDS.has(u.hostname.split('.').at(-1)))) found.add(m);
  }
  return [...found];
}

// Edit distance: how many letters must change to turn a into b.
function lev(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

// shortcut: name-prefix matching can flag a real site that starts with a brand name; add it to brands.json if seen.
function isLookalike(host, { officialSuffixes, brands }) {
  const isUnder = d => host === d || host.endsWith('.' + d);
  if (officialSuffixes.some(isUnder)) return false;
  const parts = host.split(/[.-]/);
  return brands.some(b => !b.domains.some(isUnder) && parts.some(p =>
    (b.name.length >= 4 ? p.startsWith(b.name) : p === b.name) ||
    (b.name.length >= 5 && p.length > 2 && lev(p, b.name) <= (b.name.length >= 8 ? 2 : 1))));
}

const CHECKS = {
  ipHost: u => IP_RE.test(u.hostname),
  lookalike: (u, raw, rule, brands) => isLookalike(u.hostname, brands),
  punycode: u => u.hostname.split('.').some(p => p.startsWith('xn--')),
  atSign: u => u.username !== '' || u.password !== '',
  apk: u => u.pathname.toLowerCase().endsWith('.apk'),
  shortener: (u, raw, rule) => rule.list.includes(u.hostname.replace(/^www\./, '')),
  riskyTld: (u, raw, rule) => rule.list.includes(u.hostname.split('.').at(-1)),
  plainHttp: (u, raw, rule) => u.protocol === 'http:' && rule.words.some(w => (u.hostname + u.pathname).toLowerCase().includes(w)),
  longHost: (u, raw) => u.hostname.split('.').length > 5 || raw.length > 75,
};

const hit = (r, points, match) => ({ id: r.id, category: r.category, points, reason: r.reason, advice: r.advice, match });

/** Hits from URL rules for one link. */
export function checkUrl(raw, rules, brands) {
  const u = toUrl(raw);
  if (!u) return [];
  return rules.filter(r => r.check && CHECKS[r.check](u, raw, r, brands)).map(r => hit(r, r.points, [raw]));
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const edge = /[\p{L}\p{N}]/u;
const reCache = new WeakMap(); // term list -> compiled regex, built once per list

// Whole-word match, longest term first, so "kyc expired" is not also counted as "kyc".
function find(text, terms) {
  let re = reCache.get(terms);
  if (!re) {
    const alt = [...terms].sort((a, b) => b.length - a.length).map(t =>
      (edge.test(t.at(0)) ? '(?<![\\p{L}\\p{N}])' : '') + esc(t) + (edge.test(t.at(-1)) ? '(?![\\p{L}\\p{N}])' : ''));
    re = new RegExp(alt.join('|'), 'gu');
    reCache.set(terms, re);
  }
  return [...new Set(text.match(re) ?? [])];
}

/** Hits from pattern and keyword rules. `text` must already be lower-cased. */
// shortcut: no negation handling ("never share your UPI PIN" still fires); tune if genuine alerts score too high.
export function checkText(text, rules) {
  const hits = [];
  for (const r of rules) {
    if (r.anyOf) {
      const m = find(text, r.anyOf);
      if (m.length) hits.push(hit(r, r.points, m));
    } else if (r.allOf) {
      const groups = r.allOf.map(g => find(text, g));
      if (groups.every(m => m.length)) hits.push(hit(r, r.points, groups.flat()));
    } else if (r.each) {
      const m = find(text, r.each);
      if (m.length) hits.push(hit(r, Math.min(r.max, r.pointsEach * m.length), m));
    }
  }
  return hits;
}

/** Full analysis: each rule counts once, score capped at 100. */
export function analyze(text, rules, brands) {
  text = text.slice(0, MAX_LENGTH);
  const urls = extractUrls(text);
  const byId = new Map();
  for (const h of [...checkText(text.toLowerCase(), rules), ...urls.flatMap(u => checkUrl(u, rules, brands))]) {
    const prev = byId.get(h.id);
    if (prev) prev.match = [...new Set([...prev.match, ...h.match])];
    else byId.set(h.id, h);
  }
  const hits = [...byId.values()].sort((a, b) => b.points - a.points);
  const score = Math.min(100, hits.reduce((s, h) => s + h.points, 0));
  const level = score >= 60 ? 'Dangerous' : score >= 30 ? 'Suspicious' : 'Safe';
  const advice = [...new Set(hits.map(h => h.advice).filter(Boolean))];
  return { score, level, hits, urls, advice };
}
