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

function run() {
  const text = input.value.trim();
  if (!text) return input.focus();
  const r = analyze(text, rules, brands);
  result.className = r.level;
  $('level').textContent = `${r.level} — ${r.score}/100`;
  $('bar').style.width = `${r.score}%`;
  $('why').replaceChildren(...(r.hits.length ? r.hits.map(h => li(h.reason, h.points)) : [li('No common scam signs found.')]));
  markText(text, [...new Set(r.hits.flatMap(h => h.match))]);
  $('advice').replaceChildren(...(r.advice.length ? r.advice : ['Still be careful: never share an OTP, PIN or password, and check who sent the message.']).map(a => li(a)));
  result.hidden = false;
  result.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const count = () => { $('count').textContent = `${input.value.length} / ${MAX_LENGTH}`; };
input.addEventListener('input', count);
$('analyze').addEventListener('click', run);
$('clear').addEventListener('click', () => { input.value = ''; count(); result.hidden = true; input.focus(); });
$('sample').addEventListener('click', () => {
  input.value = samples[Math.floor(Math.random() * samples.length)].text;
  count();
  run();
});
