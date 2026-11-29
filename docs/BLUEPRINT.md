# PhishGuard — build blueprint

How to build what docs/PLAN.md describes. Shareable copy: https://claude.ai/artifact/C56JbKBWR3xvRUa6GZso22 (section "Build blueprint").

All scoring logic is in `js/engine.js` as pure functions (no DOM), so it runs under `node --test`.

## Files

| File | Holds | Owner |
| --- | --- | --- |
| `index.html` | Analyzer page: input, buttons, result card | Zooni |
| `learn.html` | Phishing, digital arrest, malicious apps, how to report | Sidra |
| `quiz.html` | 10-question quiz | Sidra |
| `css/style.css` | Layout, colours, risk meter, mobile rules | Zooni |
| `js/engine.js` | `extractUrls`, `checkUrl`, `checkText`, `analyze` | Zainab |
| `js/app.js` | Loads JSON, wires buttons, renders the result | Zooni |
| `js/quiz.js` | Shows questions, scores answers | Sidra |
| `data/rules.json` | Every rule: id, category, match, points, reason, advice | Zainab |
| `data/brands.json` | Real domains of commonly impersonated brands | Zainab |
| `data/samples.json` | 50 scam + 50 genuine messages, each with expected level | Sidra |
| `data/quiz.json` | Questions, options, answer, explanation | Sidra |
| `tests/engine.test.js` | One firing + one non-firing test per rule, plus the 100-sample accuracy test | Zainab |
| `sw.js` | Caches all files for offline use | Zooni |

## Engine functions

| Function | Input | Returns |
| --- | --- | --- |
| `extractUrls(text)` | Pasted text | URL strings as written, without e-mails or file names |
| `checkUrl(url, rules, brands)` | One URL | Hits from URL rules |
| `checkText(text, rules)` | Pasted text, lower-cased | Hits from pattern and keyword rules |
| `analyze(text, rules, brands)` | Pasted text | `{ score, level, hits, urls, advice }` |

Hit = `{ id, category, points, reason, advice, match }` (`match` = list of the exact words or URLs that fired, used for highlighting).
`analyze` sums points, caps at 100, sets level (Safe < 30 ≤ Suspicious < 60 ≤ Dangerous), collects advice of fired rules.

## Rule format (`data/rules.json`)

Three text match types + named URL checks:

```json
[
  { "id": "otp-request", "category": "pattern", "anyOf": ["share the otp", "otp batao", "send otp", "cvv", "upi pin"],
    "points": 30, "reason": "Asks for your OTP, PIN or CVV.", "advice": "No bank or officer ever asks for your OTP. Do not share it." },
  { "id": "digital-arrest", "category": "pattern", "allOf": [["cbi", "police", "customs", "narcotics", "ed officer"], ["arrest", "pay", "fine", "case registered"]],
    "points": 30, "reason": "Claims to be police or an agency and demands money or threatens arrest.", "advice": "There is no 'digital arrest' in Indian law. Hang up and call 1930." },
  { "id": "urgency", "category": "keyword", "each": ["urgent", "immediately", "within 24 hours", "account blocked", "turant"],
    "pointsEach": 5, "max": 15, "reason": "Pushes you to act fast." },
  { "id": "ip-host", "category": "url", "check": "ipHost",
    "points": 25, "reason": "Link uses a raw IP address instead of a website name." }
]
```

URL checks: `ipHost`, `lookalike`, `punycode`, `atSign`, `apk`, `shortener`, `riskyTld`, `plainHttp`, `longHost` — each a 1–5 line function in `engine.js`.
Look-alike = a brand name inside a domain that is not the brand's real domain, or a domain within 2 letters of a real one (`paypa1.com`).

## Analyzer page layout

Style: see docs/DESIGN.md (palette, fonts, icons). Dark mode follows the phone/PC setting. All text meets WCAG AA contrast.
Below the result: "What PhishGuard checks" — three cards (Links, Words, Disguises).

1. Top bar: shield logo + PhishGuard; nav "Check a message", Learn and Quiz (marked "soon" until phase 4).
2. Hero: "Is this message a scam?", one-line explanation, privacy badges (checked on your device, nothing stored, no login).
3. Input card: text box (50,000-char limit with counter); buttons Check message, Try a sample, Clear (full width on phones).
4. Result card, hidden until checked:
   1. Verdict: SVG icon (✓ / ! / ✕), level in words, one-line summary, score "82/100". A score under 30 with any
      warning sign shows "Low risk" with a grey "!"; only a message with no signs gets the green "Safe" ✓.
   2. Meter with three zones at the real thresholds (Safe < 30 ≤ Suspicious < 60 ≤ Dangerous) and a marker at the score.
   3. "Why" list: each hit with its points and reason, biggest first.
   4. The pasted text with matched words and URLs marked.
   5. "What to do": advice lines + report box with a Call 1930 button and cybercrime.gov.in link.
   6. Note that a screenshot of a score proves nothing.
5. Footer: project line + "Your message never leaves this device."

## Build steps

Status (2026-11-29): steps 1 and 3–8 done (25 rules). Step 2: 174 labelled messages (100 scam, 74 genuine)
built from researched scam types — see docs/DATASET.md; the team should still add real received messages.
Step 9 done: layout checked at 375 px and desktop, contrast measured (AA in light and dark).

| # | Step | Done when | Phase |
| --- | --- | --- | --- |
| 1 | Create folders and empty files; set up GitHub repo | Repo shows the file tree | 1 |
| 2 | Collect 100 messages into `samples.json` with expected levels | 50 scam + 50 genuine, team-reviewed | 1 |
| 3 | Write `rules.json` (all 28 rules) and `brands.json` | Every TRD rule has an entry | 1 |
| 4 | `extractUrls` + tests | Finds URLs with/without `https://`, ignores emails | 2 |
| 5 | 9 URL checks + `checkUrl` + tests | `node --test` passes for every URL rule | 2 |
| 6 | `checkText` (anyOf, allOf, each) + tests | Every pattern and keyword rule passes | 2 |
| 7 | `analyze` + accuracy test on 100 samples | Prints detection and false-alarm rates | 2 |
| 8 | `index.html` + `app.js` + `style.css` | A sample shows score, reasons, highlights, advice | 3 |
| 9 | Mobile + accessibility pass | Works at 360 px; level in words; AA contrast | 3 |
| 10 | `learn.html` content | 4 topics + reporting steps reviewed | 4 |
| 11 | `quiz.html` + `quiz.js` + `quiz.json` | 10 questions, score + explanations | 4 |
| 12 | `sw.js` offline cache | Works with Wi-Fi off after one visit | 5 |
| 13 | Tune points against the accuracy test | ≥ 85% scams caught, ≤ 10% false Dangerous | 5 |
| 14 | Security check + audit skills (ponytail-review, security-audit, test-master) | `<script>` shows as text; findings fixed | 5 |
| 15 | Host on GitHub Pages; report and slides | Public link works; demo rehearsed | 5 |
