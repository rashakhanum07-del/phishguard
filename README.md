# PhishGuard

Paste a suspicious message or link and get a 0–100 risk score, the reasons, and what to do.
Runs fully in the browser: nothing you paste is sent anywhere.

**Live site:** https://rashakhanum07-del.github.io/phishguard/ (GitHub Pages, updates a minute after each push to `main`)

## Run it locally

Open the folder in VS Code and click **Go Live** (Live Server extension).
Double-clicking `index.html` will not work: browsers block JavaScript modules opened from a file.

## Test it

```
npm test
```

Runs one firing and one non-firing test per rule, plus the accuracy test on `data/samples.json`.

## Change the rules

Edit `data/rules.json` (points, words, reasons, advice) and run `npm test`.

Plan: `docs/PLAN.md` · Blueprint: `docs/BLUEPRINT.md`
