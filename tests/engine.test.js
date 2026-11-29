import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractUrls, analyze } from '../js/engine.js';

const load = f => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const rules = load('rules'), brands = load('brands'), samples = load('samples');
const fired = text => analyze(text, rules, brands).hits.map(h => h.id);

// One message that must fire each rule, one that must not.
const cases = {
  'ip-host': ['open http://103.45.67.89/x', 'open https://example.com'],
  'lookalike': ['go to paypa1.com now', 'go to paypal.com now'],
  'punycode': ['https://xn--pple-43d.com', 'https://apple.com'],
  'at-sign': ['https://sbi.co.in@evil.ru', 'https://sbi.co.in/login'],
  'apk-link': ['get https://abc.com/app.apk', 'get https://abc.com/app.html'],
  'shortener': ['https://bit.ly/x1', 'https://example.com/x1'],
  'risky-tld': ['visit deals.xyz', 'visit deals.com'],
  'plain-http': ['http://example.com/login', 'https://example.com/login'],
  'long-host': ['secure.login.verify.sbi.acc-update.com', 'login.example.com'],
  'digital-arrest': ['This is CBI, you face arrest today', 'The police helped me find my bag'],
  'otp-request': ['please share the OTP', 'your OTP is 1234, do not tell anyone'],
  'app-install': ['install AnyDesk now', 'install updates from settings'],
  'payment-demand': ['pay ₹500 processing fee', 'payment received, thanks'],
  'urgency': ['urgent! act now', 'see you tomorrow'],
  'reward': ['you have won a lottery', 'we won the match'],
  'kyc': ['update your KYC', 'update your profile photo'],
  'apk-file': ['Wedding Invitation.apk', 'Wedding_Card.pdf'],
  'receive-money-trick': ['approve the request to receive money', 'I received the money, thanks'],
  'call-forward': ['please dial *401*98xxxxxx21#', 'call me at 9:30'],
  'fake-debit-alert': ['₹50,000 debited. Reply NO to cancel', '₹500 debited for your Swiggy order'],
  'investment-bait': ['guaranteed returns of 20% a month', 'your SIP was successful'],
  'task-scam': ['earn by liking YouTube videos', 'watch YouTube lectures for revision'],
  'delivery-bait': ['incomplete address, update your address', 'your parcel is out for delivery'],
  'blackmail': ['pay or your video goes viral', 'your video went viral on campus'],
  'impersonation': ['this is my new number, send ₹5,000 urgently', 'this is my new number, save it'],
  'free-hosting': ['https://kyc-update.web.app/login', 'https://example.com/login'],
  'hidden-redirect': ['https://www.google.com/url?q=https://evil.xyz', 'https://www.google.com/search?q=weather'],
  'evasion': ['share the 0TP', 'share the OTP'],
};

test('every rule in rules.json has a test case', () => {
  assert.deepEqual(rules.map(r => r.id).sort(), Object.keys(cases).sort());
});

for (const [id, [yes, no]] of Object.entries(cases)) {
  test(`${id} fires`, () => assert.ok(fired(yes).includes(id), fired(yes).join()));
  test(`${id} stays quiet`, () => assert.ok(!fired(no).includes(id), fired(no).join()));
}

test('extractUrls finds bare domains, skips e-mails and file names', () => {
  assert.deepEqual(extractUrls('mail a.b@gmail.com, see report.pdf or sbi-kyc.in/login.'), ['sbi-kyc.in/login']);
  assert.deepEqual(extractUrls('go https://x.com/a, then https://x.com/a'), ['https://x.com/a']);
  assert.deepEqual(extractUrls('pay at https://rb.gy/x9k2qa now'), ['https://rb.gy/x9k2qa']); // unlisted ending, but has https://
});

test('keyword points are capped and the score never passes 100', () => {
  const r = analyze('urgent immediately turant jaldi act now', rules, brands);
  assert.equal(r.hits.find(h => h.id === 'urgency').points, 15);
  assert.equal(analyze(samples[13].text + ' ' + samples[1].text + ' ' + samples[10].text, rules, brands).score, 100);
});

test('a rule counts once even when two links trigger it', () => {
  const r = analyze('https://bit.ly/a and https://bit.ly/b', rules, brands);
  assert.equal(r.hits.find(h => h.id === 'shortener').points, 10);
  assert.equal(r.hits.find(h => h.id === 'shortener').match.length, 2);
});

test('accuracy on samples.json meets the success criteria', () => {
  const scams = samples.filter(s => s.expected === 'scam'), genuine = samples.filter(s => s.expected === 'genuine');
  const level = s => analyze(s.text, rules, brands).level;
  const caught = scams.filter(s => level(s) !== 'Safe').length;
  const falseAlarms = genuine.filter(s => level(s) === 'Dangerous').length;
  const flagged = genuine.filter(s => level(s) !== 'Safe');
  const missed = scams.filter(s => level(s) === 'Safe');
  const show = list => list.map(s => `  [${s.type}] ${s.text.slice(0, 70)}`).join('\n');
  console.log(`Detection: ${caught}/${scams.length} (${(100 * caught / scams.length).toFixed(0)}%), ` +
    `false Dangerous: ${falseAlarms}/${genuine.length}, genuine flagged Suspicious or worse: ${flagged.length}` +
    (missed.length ? `\nMissed scams:\n${show(missed)}` : '') + (flagged.length ? `\nFlagged genuine:\n${show(flagged)}` : ''));
  assert.ok(caught / scams.length >= 0.85);
  assert.ok(falseAlarms / genuine.length <= 0.10);
});
