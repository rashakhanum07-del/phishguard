import { analyze, MAX_LENGTH } from './engine.js';

const $ = id => document.getElementById(id);

// Buttons only work once the data is here, so say so instead of leaving a page that silently does nothing.
let rules, brands, samples;
try {
  [rules, brands, samples] = await Promise.all(['rules', 'brands', 'samples'].map(f =>
    fetch(`data/${f}.json`).then(r => { if (!r.ok) throw new Error(`${f}.json: ${r.status}`); return r.json(); })));
  $('status').remove();
} catch (e) {
  $('status').textContent = `Could not load the app's data (${e.message}). Reload the page; if it still fails, open it through Live Server.`;
  throw e;
}

const input = $('input'), result = $('result');

const li = (text, pts) => {
  const el = document.createElement('li');
  if (pts) el.append(Object.assign(document.createElement('span'), { className: 'pts', textContent: `+${pts}` }));
  el.append(text);
  return el;
};

// Marks matched words and links. Built from text nodes only: pasted text is never parsed as HTML.
function markText(text, terms) {
  const out = $('marked');
  out.replaceChildren();
  if (!terms.length) return out.append(text);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(${[...terms].sort((a, b) => b.length - a.length).map(esc).join('|')})`, 'gi');
  text.split(re).forEach((part, i) => out.append(i % 2 ? Object.assign(document.createElement('mark'), { textContent: part }) : part));
}

// A score under 30 with warning signs is shown as "Low risk", never with a green "Safe" tick (see PLAN.md change log).
const VERDICT = {
  Safe: ['Safe', () => 'No common scam signs found. Still check who sent it.'],
  LowRisk: ['Low risk', n => `Low score, but ${n} warning sign${n > 1 ? 's' : ''} found. Read why before you trust it.`],
  Suspicious: ['Suspicious', () => 'This message shows warning signs. Do not click links or share details.'],
  Dangerous: ['Dangerous', () => 'This looks like a scam. Do not reply, click, pay or share anything.'],
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function run() {
  const text = input.value.trim();
  if (!text) { $('error').hidden = false; return input.focus(); }
  const r = analyze(text, rules, brands);
  const shown = r.level === 'Safe' && r.hits.length ? 'LowRisk' : r.level;
  result.className = `card ${shown}`;
  $('level').textContent = VERDICT[shown][0];
  $('summary').textContent = VERDICT[shown][1](r.hits.length);
  $('score').textContent = r.score;
  $('marker').style.left = `${r.score}%`;
  $('why').replaceChildren(...(r.hits.length ? r.hits.map(h => li(h.reason, h.points)) : [li('No common scam signs found.')]));
  markText(text, [...new Set(r.hits.flatMap(h => h.match))]);
  $('advice').replaceChildren(...(r.advice.length ? r.advice : ['Still be careful: never share an OTP, PIN or password, and check who sent the message.']).map(a => li(a)));
  result.hidden = false;
  $('level').focus({ preventScroll: true }); // screen readers read the verdict first
  result.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
}

const count = () => { $('count').textContent = `${input.value.length} / ${MAX_LENGTH}`; };
// Editing the text makes the old verdict wrong, so hide it until the user checks again.
input.addEventListener('input', () => { count(); $('error').hidden = true; result.hidden = true; });
$('analyze').addEventListener('click', run);
$('clear').addEventListener('click', () => { input.value = ''; count(); result.hidden = true; $('error').hidden = true; input.focus(); });
$('sample').addEventListener('click', () => {
  input.value = samples[Math.floor(Math.random() * samples.length)].text;
  count();
  run();
});
