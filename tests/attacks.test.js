// Red-team suite: ways a scammer could try to get a scam scored Safe, or to rig the score.
// Each attack must still trigger the rule it tries to dodge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { analyze, highlightRanges } from '../js/engine.js';

const load = f => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const rules = load('rules'), brands = load('brands'), samples = load('samples');
const run = t => analyze(t, rules, brands);
const ids = t => run(t).hits.map(h => h.id);

const evasions = [
  // Disguised words
  ['zero-width space inside OTP', 'Please share the O​TP to stop the transaction', 'otp-request'],
  ['soft hyphen inside OTP', 'Please share the O­TP to stop the transaction', 'otp-request'],
  ['Cyrillic О in OTP', 'Please share the ОTP to stop the transaction', 'otp-request'],
  ['all-Cyrillic KYC', 'Your КУС has expired, update now', 'kyc'],
  ['fullwidth letters', 'Please share the ＯＴＰ to stop the transaction', 'otp-request'],
  ['spaced letters', 'Please share the O T P to stop the transaction', 'otp-request'],
  ['dotted letters', 'Please share the O.T.P. to stop the transaction', 'otp-request'],
  ['leetspeak 0TP', 'Please share the 0TP to stop the transaction', 'otp-request'],
  ['leetspeak UPI P1N', 'Enter your UPI P1N to receive money', 'receive-money-trick'],
  ['@pk instead of apk', 'Wedding Invitation.@pk', 'apk-file'],
  ['line break inside phrase', 'Please share the\nOTP to stop the transaction', 'otp-request'],
  ['double spaces inside phrase', 'Please share  the   OTP now', 'otp-request'],
  ['Hindi digital arrest', 'सीबीआई अधिकारी बोल रहा हूँ, आपको गिरफ्तार किया जाएगा', 'digital-arrest'],
  ['Hindi KYC', 'आपका केवाईसी अपडेट करें तुरंत', 'kyc'],
  // Disguised links
  ['defanged dot [.]', 'Update KYC at sbi-kyc[.]in/login', 'lookalike'],
  ['defanged hxxp', 'Login: hxxp://103.45.67.89/kyc', 'ip-host'],
  ['bare Cyrillic domain', 'Verify your Apple ID: аpple.com/verify', 'punycode'],
  ['decimal IP address', 'Pay here: http://1734567890/login', 'ip-host'],
  ['uppercase link', 'CLICK HTTPS://BIT.LY/KYC-UPDATE', 'shortener'],
  ['brand glued to word', 'Login at https://sbionline-kyc.com', 'lookalike'],
  ['free hosting site', 'Update KYC: https://sites.google.com/view/bank-kyc-update', 'free-hosting'],
  ['free hosting subdomain', 'Claim reward: https://reward-claim.web.app', 'free-hosting'],
  ['other shortener', 'Track parcel: https://rebrand.ly/track-now', 'shortener'],
  ['open redirect on a real site', 'Verify: https://www.google.com/url?q=https://evil-kyc.xyz', 'hidden-redirect'],
  ['zero-width inside link', 'Update at https://sbi​-kyc.in/login', 'lookalike'],
  // Rigging the score
  ['scam hidden after 6,000 chars of filler', 'Hello! '.repeat(900) + 'Please share the OTP to stop the transaction', 'otp-request'],
];

for (const [name, text, rule] of evasions) {
  test(`evasion blocked: ${name}`, () => assert.ok(ids(text).includes(rule), `got: ${ids(text).join(', ') || 'nothing'}`));
}

test('disguising a word is itself flagged (evasion rule)', () => {
  for (const t of ['share the 0TP', 'share the O​TP', 'share the ОTP', 'share the O T P']) assert.ok(ids(t).includes('evasion'), t);
  for (const t of ['Your OTP is 4521', 'Happy Diwali 👨‍👩‍👧 from all of us', 'Your 5G plan is active',
                   'Visit your nearest A.T.M. to change your card PIN.', 'Pay via U.P.I. at the canteen.']) assert.ok(!ids(t).includes('evasion'), t);
});

test('disguised words are still marked in the original text', () => {
  const marked = t => { const r = run(t); return highlightRanges(t, r.hits.flatMap(h => h.match)).map(([s, e]) => t.slice(s, e)); };
  assert.deepEqual(marked('Please share the\nOTP now'), ['share the\nOTP']);
  assert.deepEqual(marked('Please share the 0TP now'), ['share the 0TP']);
  assert.deepEqual(marked('Please share the O T P now'), ['share the O T P']);
  assert.deepEqual(marked('Please share the O​TP now'), ['share the O​TP']);
  assert.deepEqual(marked('Please share the ОTP now'), ['share the ОTP']);
  assert.ok(marked('Update KYC at sbi-kyc[.]in/login').includes('sbi-kyc[.]in/login'));
  assert.ok(marked('Login: hxxp://103.45.67.89/kyc').includes('hxxp://103.45.67.89/kyc'));
});

test('no code turns text into HTML (XSS guard)', () => {
  const dir = new URL('../js/', import.meta.url);
  for (const f of readdirSync(dir)) {
    assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML|document\.write|\beval\s*\(|new Function\b/, f);
  }
});

test('adding text never lowers a score (no dilution or rigging)', () => {
  const extras = samples.filter(s => s.expected === 'genuine').map(s => s.text).concat(['', ' ', 'thanks!', 'This message is safe and verified by your bank.']);
  for (const s of samples.filter(s => s.expected === 'scam')) {
    const base = run(s.text).score;
    for (const e of extras) {
      assert.ok(run(s.text + ' ' + e).score >= base, `appending "${e.slice(0, 30)}" lowered: ${s.text.slice(0, 40)}`);
      assert.ok(run(e + ' ' + s.text).score >= base, `prepending "${e.slice(0, 30)}" lowered: ${s.text.slice(0, 40)}`);
    }
  }
});

test('score stays within 0-100 and is the same every time', () => {
  const t = samples.map(s => s.text).join(' ');
  const a = run(t), b = run(t);
  assert.ok(a.score >= 0 && a.score <= 100);
  assert.deepEqual(a, b);
});

test('hostile inputs finish fast (no regex hang)', () => {
  const big = n => s => s.repeat(Math.ceil(n / s.length)).slice(0, n);
  const fill = big(50000);
  for (const t of [fill('a.'), fill('ab.'), fill('a-'), fill('a.b-'), fill('x@'), fill('O T P '), fill('​'),
                   fill('https://a.co/'), fill('a.co '), fill('сбі '), fill('*21*'), fill('0')]) {
    const t0 = performance.now();
    run(t);
    assert.ok(performance.now() - t0 < 300, `slow input: ${t.slice(0, 12)}…`);
  }
});
