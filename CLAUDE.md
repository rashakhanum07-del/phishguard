# PhishGuard — project rules

College project: Cyber Security Awareness Platform for Phishing, Digital Arrest Scams and Malicious Applications.
Guide: Dr. Arjun U. Team: Zainab Rasha Khanum, Zooni Seher, Sidra M S.

The approved plan is in @docs/PLAN.md and how to build it is in @docs/BLUEPRINT.md
(full doc: https://claude.ai/artifact/C56JbKBWR3xvRUa6GZso22). Work through the blueprint's build steps in order.
That plan is the contract. Build what it says, nothing more.

## Hard rules

1. **Stay in scope.** Only build features listed under "In scope" in docs/PLAN.md. If a request or idea is not
   in the plan, do not build it. Say it is out of scope, and ask whether to add it to the plan first.
2. **Stack is fixed:** plain HTML5, CSS3, vanilla JavaScript (ES modules), JSON data files.
   No React, Vue, Tailwind, jQuery, TypeScript, bundlers, npm packages in the app, backend, database or server.
   Tests use Node's built-in runner (`node --test`); Playwright only for optional end-to-end tests.
3. **No network calls from the app.** Pasted text never leaves the browser: no fetch to APIs, no analytics,
   no cookies, no accounts. No Google Safe Browsing, VirusTotal or ML model (phase 2, not this semester).
4. **Rule-based scoring only.** Score = sum of fired rule points, capped at 100.
   Levels: Safe 0–29, Suspicious 30–59, Dangerous 60–100. Every point shown to the user with its reason.
5. **Rules and points live in `data/rules.json`**, never hard-coded in JS. Brand domains in `data/brands.json`.
6. **Security:** show user input with `textContent`, never `innerHTML`. Links in results are never clickable.
7. **Every scoring rule has a unit test:** one input that fires it and one that does not.
8. **Follow the phase order** in docs/PLAN.md. Do not start a later phase's work before the current
   phase's checklist is done, unless the user says so.
9. **Changing the plan:** if the user asks for something outside the plan, first update docs/PLAN.md
   (and say what changed), then build it. Never quietly drift.

## File layout

```
index.html        Analyzer page
learn.html        Awareness pages (phishing, digital arrest, malicious apps, reporting)
quiz.html         10-question quiz
css/style.css     Design tokens + styles (palette, fonts, icons: docs/DESIGN.md)
fonts/            Self-hosted Lexend + Source Sans 3 (OFL licences inside)
js/engine.js      Pure scoring functions: extractUrls, checkUrl, checkText, analyze
js/app.js         Analyzer UI wiring
js/quiz.js
data/rules.json  data/brands.json  data/samples.json  data/quiz.json
tests/engine.test.js
sw.js             Service worker (offline)
package.json      Only `"type": "module"` + `npm test`; no dependencies
docs/PLAN.md
```

Keep `js/engine.js` free of DOM code so it can be tested in Node.

## Style

- Smallest code that meets the requirement (ponytail skill). No abstractions nobody asked for.
- Mobile first (360 px wide), WCAG AA contrast, level shown in words as well as colour.
- Plain-language reasons and advice, written for non-technical users.
