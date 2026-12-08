# Going live

The pages are built. Before real customers can reach Danish, these five things have to happen.
Steps marked **(Danish)** need him. Claude can do every other step once it has his answer.

## 1. A phone number for texts and calls (Danish)
- Get a number that is only for Keyify. A cheap prepaid SIM or a second line (eSIM) on his phone works well. If he uses a calling app instead, check that it receives picture texts.
- It needs to receive **picture messages (MMS)**, because the "Text a photo of your key" button opens a text with a message ready to go.
- WhatsApp on the same number is optional but useful. On a computer the photo button opens WhatsApp.
- Then put it in `site-config.js`: `phone: "+1XXXXXXXXXX"` (and `whatsapp: "1XXXXXXXXXX"` if used).
  The call and text buttons appear by themselves once a number is set. Until then the photo button opens the form's photo field instead.

## 2. A Formspree form id (Danish)
- Sign up free at formspree.io with the email the leads should go to, and click "New form".
- Copy the address it shows (`https://formspree.io/f/abcdwxyz`) into `formEndpoint` in `site-config.js`.
- Send one test request from the site and confirm it arrives. The free plan covers 50 requests a month.

## 3. A domain (Danish buys it, about $15 to $25 a year)
- Suggested: a `.ca` name such as `keyify.ca`, or a backup if it is taken. A `.ca` reads as local to Canadian customers.
- In the domain's DNS settings, add:
  - four `A` records for `@`: 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153
  - one `CNAME` record for `www` pointing to `dkazmi26.github.io`
- Then in `scripts/build_pages.py`, set `SITE_URL = "https://keyify.ca/"` and run `python3 scripts/build_pages.py`.
  That rewrites every canonical link, the sitemap and robots.txt, and writes the `CNAME` file GitHub Pages needs.
- In GitHub, under Settings, then Pages, type the domain under "Custom domain" and tick "Enforce HTTPS" once it offers it (it can take up to an hour).

## 4. Google Search Console (Danish signs in; about 10 minutes)
- With a domain: add a **Domain** property at search.google.com/search-console and paste the TXT record it gives into the domain's DNS.
- Without a domain yet: add a **URL prefix** property for `https://dkazmi26.github.io/Keyify-/`, choose "HTML tag", and copy the `content="..."` code into `GSC_VERIFY` in `scripts/build_pages.py`. Then rerun the script, merge and click Verify.
- Then open Sitemaps and submit `sitemap.xml`. It lists all 1,171 pages.
- Use "URL inspection" to request indexing for the home page, `car-key-cost/`, the Mississauga page and the Honda Civic page first.
- Moving from github.io to a domain later means starting a new property, so it is better to buy the domain first.

## 5. Merge (Danish says "merge it")
GitHub Pages publishes whatever is on `main`. Merging this PR puts the lead funnel (PR 19), the per-key prices (PR 20) and the new pages live together.

## Soon after going live
- **Google Business Profile** as a service-area business (no street address shown), with the same phone number and the site link. This matters more than any page for "near me" searches.
- **Check prices.** Every price is marked as an estimate. Once Danish is happy with `data/key-prices.json` and `data/pricing.json`, set `"confirmed": true` in `pricing.json` and rerun the script to drop the "(estimate)" labels.
- **Check the on-site badges** in `data/pricing.json` (`onsite.rules`) against what the KM100E and XP005L really handle.
- **Analytics (optional):** paste a Plausible or Google Analytics tag where `index.html` and the build script say "Analytics". `analytics.js` already sends: checker_used, situation_picked, estimate_shown, form_started, form_sent, call_tapped, text_tapped, photo_tapped.
- **Reviews:** once real Google reviews come in, add them to `reviews` in `site-config.js`. Never add made-up ones.

## What is on the site now
| Pages | How many | Example |
|---|---|---|
| Home with key check and instant estimate | 1 | `/` |
| Model pages | 632 | `keys/honda/civic/` |
| Make pages | 37 | `keys/honda/` |
| City pages | 8 | `areas/brampton/` |
| Make + city pages | 48 (6 makes x 8 cities) | `areas/mississauga/honda/` |
| FCC ID pages with CAD prices | 439 | `fcc/kr5v2x/` |
| FCC ID lookup | 1 | `fcc/` |
| Guides | 3 | `car-key-cost/` |
| For locksmiths | 1 | `for-locksmiths/` |
| Not-found page | 1 | `404.html` |

All of them are rebuilt by `python3 scripts/build_pages.py`. Rerun it after changing a CSV, a price file or a setting at the top of the script.
