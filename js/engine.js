// PhishGuard scoring engine: pure functions, no DOM, so it runs in the browser and under `node --test`.

// Long enough that a scam cannot hide behind filler text; matching is linear, so 50,000 chars still takes milliseconds.
export const MAX_LENGTH = 50000;

// Endings that make a bare "word.word" a website, not a file name like report.pdf. Links with http(s):// skip this check.
const TLDS = new Set(('com net org in co io info biz xyz top click zip online site live app me ly gl ru cn tk ml ga cf gq ' +
  'shop store link sbi bank gov edu ac uk us ai dev cc tv ws pw icu buzz cam rest win loan work club vip mobi pro').split(' '));
const URL_RE = /https?:\/\/[^\s<>"']+|(?<![\p{L}\p{N}_@.-])(?:www\.)?(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?![\p{L}\p{N}_@-])(?::\d+)?(?:\/[^\s<>"']*)?/giu;
const IP_RE = /^\d{1,3}(\.\d{1,3}){3}$/;

// --- Anti-evasion clean-up -------------------------------------------------------------
// Invisible characters scammers put inside words so "O​TP" no longer looks like "OTP" to a filter.
const INV = '\\u00AD\\u034F\\u061C\\u115F\\u1160\\u17B4\\u17B5\\u180B-\\u180F\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u2064\\u206A-\\u206F\\u3164\\uFE00-\\uFE0F\\uFEFF';
const INVISIBLE = new RegExp(`[${INV}]`, 'gu');
const HIDDEN_IN_WORD = new RegExp(`\\p{Script=Latin}[${INV}]+\\p{Script=Latin}`, 'u'); // emoji joiners sit between emoji, not letters
const DEFANG = /\[\s*(?:\.|dot)\s*\]|\(\s*(?:\.|dot)\s*\)|\{\s*(?:\.|dot)\s*\}/gi; // sbi-kyc[.]in
const HXXP = /\bhxxp(s?):\/\//gi;
// Cyrillic / Greek letters that look like Latin ones (lower case, applied after toLowerCase).
const HOMO = { 'а': 'a', 'в': 'b', 'е': 'e', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x',
  'і': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'ԛ': 'q', 'ԝ': 'w', 'ү': 'y', 'һ': 'h', 'α': 'a', 'β': 'b', 'ε': 'e', 'η': 'n', 'ι': 'i',
  'κ': 'k', 'μ': 'u', 'ν': 'v', 'ο': 'o', 'ρ': 'p', 'τ': 't', 'υ': 'u', 'χ': 'x', 'ω': 'w', 'ɑ': 'a', 'ɡ': 'g', 'ı': 'i' };
const HOMO_RE = new RegExp(`[${Object.keys(HOMO).join('')}]`, 'gu');
const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' };
const SPACED = /(?<![\p{L}\p{N}])(?:\p{L}[ .\-_*·•]){2,}\p{L}(?![\p{L}\p{N}])/gu; // "o t p", "o.t.p", "k-y-c"

const norm = s => s.normalize('NFKC').toLowerCase();
const wordsCache = new WeakMap();
// Every word used in a text rule ("otp", "kyc", "pin", ...): a disguised token that turns into one of these is an evasion.
function ruleWords(rules) {
  let w = wordsCache.get(rules);
  if (!w) {
    const terms = rules.flatMap(r => [r.anyOf, ...(r.allOf ?? []), r.each].filter(Boolean).flat());
    w = new Set(terms.flatMap(t => norm(t).split(/[^\p{L}\p{M}\p{N}]+/u)).filter(x => x.length >= 3));
    wordsCache.set(rules, w);
  }
  return w;
}

/** Undo look-alike letters, leetspeak and spaced-out letters. `tricks` is true if a disguise was used on a scam word. */
function deobfuscate(lower, words) {
  let tricks = false;
  const note = (from, to) => { if (to !== from && words.has(to)) tricks = true; return to; };
  // Join "o t p" and "o.t.p" so they still match, but only spaced letters count as a trick: "A.T.M." is normal writing.
  let t = lower.replace(SPACED, m => { const out = m.replace(/[^\p{L}]/gu, ''); if (/\s/.test(m)) note(m, out); return out; });
  t = t.replace(/[\p{L}\p{M}\p{N}@$]+/gu, tok => {
    if (/\p{Script=Latin}/u.test(tok) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(tok)) tricks = true; // mixed alphabets in one word
    let out = tok.replace(HOMO_RE, c => HOMO[c]);
    if (/\p{L}/u.test(out) && /[0-9@$]/.test(out)) out = out.replace(/[013457@$]/g, c => LEET[c]); // only letter+digit mixes, never plain numbers
    return note(tok, out);
  });
  return { t, tricks };
}

// --- Links -------------------------------------------------------------------------------
const toUrl = s => { try { return new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { return null; } };

/** Every link in the text, as written (no scheme added), without duplicates or e-mail addresses. */
export function extractUrls(text) {
  const found = new Set();
  for (let m of text.match(URL_RE) ?? []) {
    m = m.replace(/[.,;:!?)\]'"]+$/, '');
    const u = toUrl(m);
    if (u && (/^https?:\/\//i.test(m) || IP_RE.test(u.hostname) || TLDS.has(u.hostname.split('.').at(-1)))) found.add(m);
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

const under = (host, d) => host === d || host.endsWith('.' + d);

// shortcut: name-prefix matching can flag a real site that starts with a brand name; add it to that brand's domains in brands.json.
function isLookalike(host, { officialSuffixes, brands }) {
  if (officialSuffixes.some(d => under(host, d))) return false;
  const parts = host.split(/[.-]/);
  return brands.some(b => {
    if (b.domains.some(d => under(host, d))) return false;
    const max = b.name.length >= 8 ? 2 : 1;
    return parts.some(p => p.startsWith(b.name) ||
      (b.name.length >= 5 && Math.abs(p.length - b.name.length) <= max && lev(p, b.name) <= max)); // length test first: lev is the slow part
  });
}

const REDIRECT = /(?:^|[?&])(?:url|u|q|redirect|redirect_uri|redir|next|target|dest|destination|continue|return|returnurl|goto|link)=(?:https?(?::|%3a)|%2f%2f|\/\/)/i;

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
  freeHosting: (u, raw, rule) => rule.list.some(d => under(u.hostname, d)),
  redirect: u => REDIRECT.test(u.search),
};

const hit = (r, points, match) => ({ id: r.id, category: r.category, points, reason: r.reason, advice: r.advice, match });

/** Hits from URL rules for one link. */
export function checkUrl(raw, rules, brands) {
  const u = toUrl(raw);
  if (!u) return [];
  return rules.filter(r => r.check && CHECKS[r.check](u, raw, r, brands)).map(r => hit(r, r.points, [raw]));
}

// --- Words -------------------------------------------------------------------------------
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const edge = /[\p{L}\p{M}\p{N}]/u;
const reCache = new WeakMap(); // term list -> compiled regex, built once per list

// Whole-word match (Hindi vowel signs count as part of a word), longest term first, so "kyc expired" is not also counted as "kyc".
function find(text, terms) {
  let re = reCache.get(terms);
  if (!re) {
    // Group terms by whether they start/end with a letter, so each word-boundary guard appears once per group:
    // a guard per term made the first analysis take ~1 s just to build these patterns.
    const groups = new Map();
    for (const t of terms.map(norm).sort((a, b) => b.length - a.length)) {
      const key = `${edge.test(t.at(0))}${edge.test(t.at(-1))}`;
      groups.set(key, [...(groups.get(key) ?? []), esc(t)]);
    }
    const alt = [...groups].map(([key, list]) =>
      (key.startsWith('true') ? '(?<![\\p{L}\\p{M}\\p{N}])' : '') + `(?:${list.join('|')})` + (key.endsWith('true') ? '(?![\\p{L}\\p{M}\\p{N}])' : ''));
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

// --- Highlighting ---------------------------------------------------------------------------
// Matches are found in cleaned text ("share the otp"), but the user sees what they pasted ("share the 0TP",
// "sbi-kyc[.]in", a line break mid-phrase). Each matched term becomes a forgiving pattern that also accepts the
// disguises analyze() undoes, so the original words can be marked.
const LOOK = {};
for (const [k, v] of Object.entries({ ...HOMO, ...LEET })) (LOOK[v] ??= []).push(k);
const cls = s => s.replace(/[\]\\^-]/g, '\\$&');
const GAP = `[${INV}]*(?:[ .\\-_*·•][${INV}]*)?`; // optional separator or hidden characters between letters
const DOT = '(?:\\.|\\[\\s*(?:\\.|dot)\\s*\\]|\\(\\s*(?:\\.|dot)\\s*\\)|\\{\\s*(?:\\.|dot)\\s*\\})';
function loose(term) {
  const http = /^http/.test(term);
  const chars = [...(http ? term.slice(4) : term)];
  return (http ? 'h(?:tt|xx)p' : '') + chars.map((c, i) => {
    const p = c === ' ' ? '\\s+' : c === '.' ? DOT : LOOK[c] ? `[${cls(c + LOOK[c].join(''))}]` : esc(c);
    return p + (/\p{L}/u.test(c) && /\p{L}/u.test(chars[i + 1] ?? '') ? GAP : '');
  }).join('');
}

/** [start, end] ranges in the ORIGINAL text for the matched terms of an analysis, disguises included. */
export function highlightRanges(text, terms) {
  const lower = text.toLowerCase(), found = [], hidden = [];
  // Exact matches by plain search (fast even for thousands of links); only disguised terms need the forgiving pattern,
  // which was 4.6 s on a 4,000-link flood when used for every term.
  for (const t of new Set(terms)) {
    let i = lower.indexOf(t), any = false;
    for (; i !== -1; i = lower.indexOf(t, i + t.length)) { found.push([i, i + t.length]); any = true; }
    if (!any) hidden.push(t);
  }
  // shortcut: at most 100 disguised terms are marked (rule words first, then links); marking never changes the score.
  const isLink = t => /[./]/.test(t);
  const loosen = hidden.sort((a, b) => isLink(a) - isLink(b)).slice(0, 100);
  if (loosen.length) {
    const re = new RegExp(loosen.sort((a, b) => b.length - a.length).map(loose).join('|'), 'giu');
    for (const m of text.matchAll(re)) if (m[0]) found.push([m.index, m.index + m[0].length]);
  }
  // Keep the longest of overlapping ranges, left to right.
  found.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const out = [];
  for (const r of found) if (!out.length || r[0] >= out.at(-1)[1]) out.push(r);
  return out;
}

/** Full analysis: each rule counts once, points only ever add up (nothing subtracts), score capped at 100. */
export function analyze(text, rules, brands) {
  const clean = text.slice(0, MAX_LENGTH).normalize('NFKC').replace(DEFANG, '.').replace(HXXP, 'http$1://');
  const hidden = HIDDEN_IN_WORD.test(clean);
  const plain = clean.replace(INVISIBLE, '').replace(/\s+/g, ' ');
  const urls = extractUrls(plain);
  const { t, tricks } = deobfuscate(plain.toLowerCase(), ruleWords(rules));
  const found = [...checkText(t, rules), ...urls.flatMap(u => checkUrl(u, rules, brands))];
  const evasion = (hidden || tricks) && rules.find(r => r.id === 'evasion');
  if (evasion) found.push(hit(evasion, evasion.points, []));

  const byId = new Map(), matches = new Map(); // Sets while merging: copying arrays per link was quadratic on link floods
  for (const h of found) {
    if (!byId.has(h.id)) { byId.set(h.id, h); matches.set(h.id, new Set()); }
    for (const m of h.match) matches.get(h.id).add(m);
  }
  const hits = [...byId.values()].map(h => ({ ...h, match: [...matches.get(h.id)] })).sort((a, b) => b.points - a.points);
  const score = Math.min(100, hits.reduce((s, h) => s + h.points, 0));
  const level = score >= 60 ? 'Dangerous' : score >= 30 ? 'Suspicious' : 'Safe';
  const advice = [...new Set(hits.map(h => h.advice).filter(Boolean))];
  return { score, level, hits, urls, advice };
}
