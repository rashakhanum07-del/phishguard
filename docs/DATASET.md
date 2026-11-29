# PhishGuard sample dataset (`data/samples.json`)

174 messages: 100 scam, 74 genuine. Each has `expected` (scam / genuine), `type`, `text`, and `source` when the
wording is quoted from a published example. Results (2026-11-29, `npm test`): 99/100 scams caught,
0/74 genuine marked Dangerous, 3/74 genuine marked Suspicious.

## How it was built

Scam types come from Indian advisories and scam guides (sources below). Five messages quote or closely follow
published wording; the rest were written by Claude in the same style. Genuine messages include deliberate
"hard negatives": real bank alerts, delivery OTPs, official e-challans, and awareness messages that mention
scam words, so the rules are tested against false alarms too.

**Limitation:** the rules and most messages were written together, so the 99% is optimistic. Before the final
report, the team should add real messages they received (with personal details removed) and re-run `npm test`.
For an independent check, two public labelled sets exist (both CC BY 4.0, mostly non-Indian English SMS):
[UCI SMS Spam Collection](https://archive.ics.uci.edu/ml/datasets/sms+spam+collection) and
[Mishra & Soni SMS Phishing Dataset](https://data.mendeley.com/datasets/f45bkkt8pr/1).

## Scam types covered

| Type | Count | Main rules that catch it |
| --- | --- | --- |
| kyc-bank | 8 | lookalike, kyc, urgency, risky-tld |
| lookalike-link | 8 | lookalike, punycode, risky-tld |
| apk | 7 | apk-file, apk-link |
| digital-arrest | 6 | digital-arrest, payment-demand |
| lottery | 6 | reward, payment-demand |
| utility | 6 | payment-demand, app-install, urgency |
| courier-parcel | 5 | delivery-bait, digital-arrest, risky-tld |
| investment | 5 | investment-bait |
| otp | 4 | otp-request |
| refund | 4 | payment-demand, otp-request, app-install |
| govt-scheme | 4 | lookalike, reward, payment-demand (free-recharge message is missed) |
| task-job / job | 7 | task-scam, reward, payment-demand |
| trai-sim | 4 | digital-arrest, otp-request, kyc |
| upi-collect | 4 | receive-money-trick, otp-request |
| challan | 3 | lookalike, app-install, shortener |
| credit-card | 3 | otp-request |
| impersonation / boss | 4 | impersonation, payment-demand, apk-file |
| reward-points | 2 | lookalike, reward, urgency |
| call-forward | 2 | call-forward |
| fake-debit | 2 | fake-debit-alert |
| sextortion | 2 | blackmail |
| loan, romance, rental, tech-support | 5 | reward, payment-demand, impersonation, app-install |

## Known weak spots

- **Negation:** awareness messages ("Never share your CVV", "Do not dial *21*", "Beware of guaranteed returns")
  fire the rule they warn about and score Suspicious.
- **Scams with no warning words:** "Free recharge … Click: bit.ly/…" scores only 15 (Safe).
- **Calibration:** 90 of 100 scams land on Suspicious, only 9 on Dangerous. Point tuning is build step 13.

## Sources

- SFLC.in, [List of Scams](https://rightsline.sflc.in/list-of-scams/) — catalogue of Indian scam types
- RBI, [BE(A)WARE booklet](https://rbidocs.rbi.org.in/rdocs/content/pdfs/BEAWARE07032022.pdf) — UPI "enter PIN to receive money"
- News18, [Fake India Post message](https://www.news18.com/explainers/how-a-fake-india-post-message-can-steal-your-data-what-is-this-scam-how-to-protect-yourself-8961753.html) — incomplete-address SMS
- Be Cyber Smart: [wedding invitation APK](https://becybersmart.in/scams/wedding-invitation-apk-scam/),
  [fake challan / mParivahan](https://becybersmart.in/scams/fake-challan-message-mparivahan-fake-app/),
  [reply-NO bank alert](https://becybersmart.in/scams/whatsapp-reply-no-bank-alert-scam/),
  [call forwarding *21* / *401*](https://becybersmart.in/scams/call-forwarding-scam-india/)
- PIB / I4C, [Boss Scam advisory](https://www.pib.gov.in/PressReleaseDetail.aspx?PRID=2295889&reg=3&lang=1) — malicious "Statement of Account" files
