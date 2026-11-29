# PhishGuard — approved plan (source of truth)

Full doc with diagrams: https://claude.ai/artifact/C56JbKBWR3xvRUa6GZso22
If the plan changes, update this file first and note the change in the Change log at the bottom.

## Goal

A web app where a user pastes a suspicious message or link and gets a 0–100 risk score, the reasons, and advice.
Covers phishing links, "digital arrest" scams, and messages pushing malicious APK apps. Runs fully in the browser.

## In scope

- Text + URL analyzer with a rule-based scoring engine
- Risk meter (Safe / Suspicious / Dangerous) with the list of triggered rules
- Highlighting of risky words and URLs in the pasted text
- Advice based on the scam type found
- Sample scam and genuine messages to try
- Awareness pages: phishing, digital arrest, malicious apps, how to report (1930 helpline, cybercrime.gov.in)
- 10-question awareness quiz
- Offline support via service worker

## Out of scope (this semester)

Machine learning, live blocklist APIs (Google Safe Browsing, VirusTotal), user accounts, backend or database,
browser extension, scanning real APK files.

## Functional requirements

| ID | Requirement |
| --- | --- |
| FR-1 | Paste text, a URL, or both (up to 5,000 characters) and press Analyze. |
| FR-2 | Extract every URL, including ones without `http://`. |
| FR-3 | Score 0–100; Safe 0–29, Suspicious 30–59, Dangerous 60–100. |
| FR-4 | List each triggered rule with its points and a one-line reason. |
| FR-5 | Highlight risky words and URLs in the pasted text. |
| FR-6 | Show advice for the scam type found. |
| FR-7 | Load sample scam and genuine messages. |
| FR-8 | Awareness pages: phishing, digital arrest, malicious apps, reporting. |
| FR-9 | 10-question quiz with score and explanations. |
| FR-10 | English and Hinglish keywords. |

## Scoring rules

Each rule adds points once per message. Score = min(100, sum of fired points).

| Category | Rule | Example | Points |
| --- | --- | --- | --- |
| URL | Raw IP address instead of a domain | `http://192.168.4.20/login` | +25 |
| URL | Look-alike of a known brand | `paypa1.com`, `sbi-kyc-update.in` | +25 |
| URL | Punycode or mixed scripts | `xn--pple-43d.com` | +20 |
| URL | `@` inside the URL | `https://sbi.co.in@evil.ru` | +20 |
| URL | APK download link | `.../rewards.apk` | +25 |
| URL | Link shortener | `bit.ly`, `tinyurl.com`, `cutt.ly` | +10 |
| URL | Risky top-level domain | `.xyz`, `.top`, `.click`, `.zip` | +10 |
| URL | Plain `http://` on login/payment page | `http://...bank/login` | +10 |
| URL | > 3 subdomains or > 75 characters | `secure.login.verify.sbi.acc-update.com` | +10 |
| Pattern | Authority impersonation + money or arrest | "CBI officer", "digital arrest" | +30 |
| Pattern | Request for OTP, PIN, CVV or password | "share the OTP to verify" | +30 |
| Pattern | Request to install an app or screen-share | "install AnyDesk", "download this APK" | +25 |
| Pattern | Payment demand or fake refund | "pay ₹5,000 to avoid arrest" | +20 |
| Keyword | Urgency or threat | "urgent", "account blocked", "turant" | +5 each, max +15 |
| Keyword | Too-good-to-be-true reward | "you have won", "lottery", "cashback" | +5 each, max +15 |
| Keyword | Account or KYC update | "KYC expired", "update PAN" | +5 each, max +15 |

## Non-functional requirements

Privacy (nothing leaves the browser), result < 1 s for 5,000 chars, load < 2 s on 4G, input rendered with
`textContent`, works at 360 px, WCAG AA contrast, rules in JSON, unit-tested engine, works offline.

## Success criteria

- ≥ 85% of 50 scam samples scored Suspicious or Dangerous
- ≤ 10% of 50 genuine messages scored Dangerous
- Result < 1 s on a mid-range phone
- Every score lists the rules that fired

## Phases (8 weeks)

1. **Week 1 — Research and design:** collect 50 scam + 50 genuine messages; finalise rules; sketch 4 pages.
2. **Weeks 2–3 — Scoring engine:** `extractUrls`, `checkUrl`, `checkText`, `analyze` + unit tests; `rules.json`, `brands.json`.
3. **Weeks 3–4 — Analyzer UI:** input, Analyze, risk meter, rule list, highlights, advice, samples. Milestone: analyzer works.
4. **Weeks 5–6 — Awareness content:** Learn pages, reporting steps, quiz.
5. **Weeks 7–8 — Testing and delivery:** 100-message accuracy test, tuning, bug fixes, GitHub Pages hosting, report, slides, demo. Milestone: guide review.

## Team

| Member | Owns | Supports |
| --- | --- | --- |
| Zainab Rasha Khanum | Scoring engine, rules.json, unit tests | Test-set tuning |
| Zooni Seher | Analyzer UI, risk meter, highlighting, mobile layout | Hosting |
| Sidra M S | Awareness pages, quiz, scam sample collection | Report and slides |

## Deliverables

- [ ] Working web app with a public link
- [ ] Source code on GitHub with README
- [ ] Test results table (detection rate, false-alarm rate)
- [ ] Project report
- [ ] Slides and 5-minute demo

## Change log

- 2026-11-29 — Plan approved (initial version).
- 2026-11-29 — Blueprint added (docs/BLUEPRINT.md). Keyword and pattern checks merged into one `checkText`; `score` renamed `analyze`.
- 2026-11-29 — Phases 1–3 built (engine, tests, analyzer page). App must be served locally (Live Server), not opened
  by double-click, because browsers block ES modules from file://. `package.json` added only to run `node --test`.
