# PhishGuard security audit — 2026-11-29

**Goal:** try to make a scam score "Safe", or rig the score, then close every hole found.
**Method:** a red-team test suite (`tests/attacks.test.js`, 30 tests) run before and after fixes, plus live browser tests
for XSS (cross-site scripting: getting the page to run injected code).
**Result:** before fixes 22 of 26 evasion attacks got through; after fixes all 26 are blocked and all tests pass
(93 after round 2, below).
Accuracy on the 174-message dataset is unchanged (99/100 scams caught, 0 genuine marked Dangerous).

## Findings and fixes

| # | Attack | Before | Fix | After |
| --- | --- | --- | --- | --- |
| 1 | Invisible characters inside words ("O​TP", soft hyphen) | Bypassed | Strip invisible characters; flag them between letters | Blocked, +25 evasion |
| 2 | Look-alike letters (Cyrillic "ОТР", Greek, fullwidth "ＯＴＰ") | Bypassed | Unicode NFKC normalisation + look-alike letter map; flag mixed alphabets in one word | Blocked, +25 evasion |
| 3 | Spaced or dotted letters ("O T P", "O.T.P.") | Bypassed | Join single letters separated by spaces/dots/dashes | Blocked, +25 evasion |
| 4 | Leetspeak ("0TP", "@pk", "P1N") | Bypassed | Map 0/1/3/4/5/7/@/$ only inside words that mix letters and digits | Blocked, +25 evasion |
| 5 | Line breaks or extra spaces inside a phrase | Bypassed | Collapse all whitespace before matching | Blocked |
| 6 | Hindi (Devanagari) scam text | Not detected | Hindi terms added; word boundaries now respect Hindi vowel signs | Blocked |
| 7 | Defanged links ("sbi-kyc[.]in", "hxxp://") | Bypassed | Re-fang before link extraction | Blocked |
| 8 | Bare look-alike domain in another alphabet ("аpple.com") | Link not seen | Link pattern accepts all alphabets; browser converts it to punycode | Blocked (punycode rule) |
| 9 | Brand glued to a word ("sbionline-kyc.com") | Bypassed | Brand prefix match for all brands; real sister sites (SBI Card, JioMart…) listed as official | Blocked |
| 10 | Fake page on free hosting (web.app, sites.google.com…) | No rule | New `free-hosting` rule, +20 | Blocked |
| 11 | Shortener not on the list (rebrand.ly…) | Bypassed | Shortener list extended | Blocked (list-based, see residual risks) |
| 12 | Open redirect through a real site (google.com/url?q=…) | Bypassed | New `hidden-redirect` rule, +20 | Blocked |
| 13 | Scam hidden after 5,000+ characters of filler | Bypassed (text was cut) | Limit raised to 50,000 in engine and text box | Blocked |
| 14 | Flood of thousands of different links | 0.9 s (quadratic merge) | Merge matches with Sets | ~50 ms |
| 15 | First analysis after page load | 1.5 s to build patterns | One word-boundary guard per group of terms | ~0.14 s |

## Already safe (tested, no change needed)

- **No dilution:** points only add, nothing subtracts, so adding text can never lower a score. Tested by appending and
  prepending every genuine message to every scam (14,800 combinations).
- Score is always 0–100 and identical on every run; repeating a keyword is capped (+15 per keyword group).
- No regex hang: 12 hostile 50,000-character inputs each finish in well under 300 ms.
- XSS: 5 payloads (`<img onerror>`, `<script>`, `<svg onload>`, `javascript:` iframe, mixed) render as plain text;
  no HTML-writing APIs (`innerHTML`, `eval`…) exist in the code. Links in results are never clickable.
- Uppercase links, decimal IP addresses (`http://1734567890/`) and zero-width characters inside links are normalised by the browser's URL parser.

## Hardening added

- Content Security Policy in `index.html`: only the app's own scripts, styles and data can load; no plugins, no form posts.
- `no-referrer`, so opening the cybercrime.gov.in link does not reveal the page you came from.

## Round 2 — full audit after the UI redesign (2026-11-29)

Code, security, accessibility, performance and docs, checked in code and live in the browser.

| # | Area | Finding | Fix |
| --- | --- | --- | --- |
| 16 | Bug | Disguised scam words ("0TP", "O T P", hidden characters, a line break mid-phrase, `sbi-kyc[.]in`, `hxxp://`) were scored but not marked in "Your message" | New `highlightRanges()` in the engine marks the original text, disguises included; unit-tested |
| 17 | Speed | Marking a 4,000-link flood took 4.6 s | Exact matches use plain search (29 ms); forgiving patterns capped at 100 terms (110 ms worst case) |
| 18 | Accessibility | `aria-disabled` on the plain-text "soon" menu items is not valid there | Removed; the visible "soon" label explains it |
| 19 | Accessibility | On phones the main button moved first on screen but stayed last in Tab order | Button order is the same everywhere: Check message, Try a sample, Clear |
| 20 | Polish | No favicon (browser asks for one → 404 on every visit), no page description | Inline SVG favicon, description and theme colour |
| 21 | Repo | Git printed line-ending warnings on every commit (Windows) | `.gitattributes` keeps LF line endings |
| 22 | Docs | Plan said "< 1 s for 5,000 chars" and showed only Safe/Suspicious/Dangerous | Updated to 50,000 chars and the "Low risk" display |

Checked and fine: no HTML-writing code (test enforced), CSP still blocks outside scripts, all links `noopener` +
`no-referrer`, no dependencies to attack, 50,000-character analysis 143 ms in the browser, page weight 68 KB,
headings in order (h1 → h2 → h3), every button and link has a name, focus visible, AA contrast in both themes.

## Residual risks (cannot be fully fixed by rules)

1. **The rules are public.** Anyone can read `rules.json` and write a scam with words that are not on the lists
   (paraphrase, new slang). Disguising listed words is now penalised, but new wording is not. Keep the lists updated.
2. **Lists go out of date:** new shorteners, free hosts and brands must be added by hand.
3. **"Safe" is not a guarantee.** A scam that triggers only one small rule scores under 30. Recommendation: show the
   lowest level as "Low risk — no common scam signs found" instead of "Safe" (a plan change for the team to decide).
4. **Negation:** warnings like "Never share your CVV" still score Suspicious.
5. **Out of reach:** image-only scams, voice calls and QR codes inside pictures cannot be analysed as text.
6. **Client-side by design:** someone can edit the code in their own browser, but that only fools themselves; no server
   trusts the score. The hosted copy is only as safe as the GitHub account, so turn on two-factor login.
