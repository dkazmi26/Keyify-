# Keyify research notes (December 2026)

Short notes that the plan in `docs/plan.md` is built from. Prices are what other sites publish, not quotes. Most US sources are in USD, so the starting numbers in `data/pricing.json` are rounded up for Canada and marked as estimates.

## 1. What car key and locksmith sites do

What the usual locksmith site looks like (from the "best locksmith websites" round-ups and local Mississauga sites):
- A phone number is the only call to action, repeated everywhere. Plenty of stock photos of house locks, "24/7", and badges anyone can claim.
- Prices are almost never shown. Ones that are come as a blog post ("how much does a car key cost") with wide ranges.
- No site lets you enter your car and see the actual key. Customers have to call and describe it.
- Local Mississauga sites publish locksmith vs dealer tables (transponder, smart, laser cut, lockout) as marketing posts. That shows people search for prices, but nobody puts the price next to the person's own car.

What converts, from the design guides (WebFX, CyberOptik, ServGrow, Colorlib examples):
- A click-to-call button that is always visible on phones.
- A short form above the fold. Fewer fields means more leads.
- Prices or price ranges up front, written as "from $X". Hiding prices reads as a bait-and-switch, and guides warn that "$29 lockout" style quotes are a scam signal.
- Trust: a real name and face, a real service area, and no stock photos.
- Speed on mobile, because most lock and key searches are urgent and made on a phone.

What is missing everywhere, and is Keyify's opening:
1. An instant answer about the exact car (which key, chip, FCC ID, photo).
2. A price estimate for that car and situation before calling.
3. One page per car model (the people searching "honda civic key fob replacement" land on generic pages).

## 2. Lead-gen patterns from other trades

- **Instant quote calculators** (movers, roofers, solar): a few taps, a price range, then "get the exact price" asks for a phone number. The range is the hook and the form is the reward.
- **Eligibility checks** ("see if you qualify"): the answer is personal (your car, your situation), which makes giving a phone number feel like the next step instead of a cost.
- **Booking pages** (Jobber, Housecall Pro): the service is already chosen, the form asks only name, phone, address and time, and the confirmation shows a job summary.
- **Insurance funnels** (Lemonade, Root): one question per screen, a big friendly answer, a progress feeling. The estimate counts up as a small reward.

Keyify's version: car -> key -> "what happened?" -> price range and dealer comparison -> name, phone, where, when -> job summary.

## 3. What people search and ask

Search terms with clear intent (local and urgent):
- "lost car key Mississauga", "car key replacement Mississauga / Brampton / Toronto"
- "car key replacement cost", "how much is a key fob", "smart key replacement cost"
- "[make model] key fob replacement", "[model] spare key", "[model] key programming"
- "all keys lost", "lost my only car key", "locked keys in car"

Questions that come up again and again (forums, Reddit, guide FAQs):
- Can a locksmith make a key with no key at all? (Yes for most cars, at the car, with ownership and ID.)
- Is the dealer the only option for a push-to-start key? (Usually not. Some very new models need dealer programming for the first year or two.)
- I bought a fob online. Will it work? (Only if the FCC ID, part number and frequency match. Cheap fobs can fail to program.)
- My fob stopped working. Do I need a new one? (Try a new coin-cell battery first. Many "dead" fobs are a battery or a cracked shell.)
- Does insurance cover lost keys? (Usually not with standard policies. Check roadside assistance and warranty.)
- Why is it so expensive? (The key holds a chip the car must learn, so it has to be programmed, not just cut.)
- How long does it take? (Usually 30 to 90 minutes at the car for a mobile locksmith. Dealers can take 1 to 3 days if they order the key.)
- Free tip from Canada: the War Amps key tag service returns lost keys.

## 4. Price ranges found

| Job | Locksmith | Dealer | Source and notes |
|---|---|---|---|
| Basic metal key, no chip | $10 to $30 | $25 to $50 | AZ Big Media 2026, USD |
| Transponder key | $80 to $250 (US); $150 to $300 (Mississauga) | $150 to $400; $220 to $400 (Mississauga) | AZ Big Media 2026 USD; Mississauga locksmith blog 2025 |
| Remote head key or fob | $125 to $280 | $250 to $400 | AZ Big Media 2026, USD |
| Smart / proximity key | $175 to $450 (US); $300 to $800 (Mississauga) | $300 to $800+; $500 to $1,000 (Mississauga) | AZ Big Media 2026 USD; Mississauga locksmith blog 2025 |
| Transponder cut and programmed | $50 to $150 | | HomeStars, Canada |
| Smart key or fob | $180 to $400 | | HomeStars, Canada |
| Programming only | $20 to $130 (US); $50 to $100 with a working key | $100 to $200/hour shop labour | CTV / Consumer Reports; AZ Big Media |
| All keys lost | about $150 to $300 more than a spare | plus a tow, often $100+ | AZ Big Media 2026, USD |
| Lockout | $60 to $90 (Mississauga); $75 to $200 day (US) | $100+ | Mississauga locksmith blog; US referral site |
| Key copy at a hardware store | $3 to $15 | | HomeStars |

Real dealer example: a 2022 Toyota Highlander fob was $250 for the fob, $44 to cut, $160 to program, over $500 with tax (Money.com, 2026, USD).

Takeaways for Keyify's starting numbers (CAD, rounded, all marked as estimates until Danish confirms):
- A spare with a working key is the cheapest job. Lost all keys adds roughly $100 to $200.
- Dealer prices run about 1.5 to 2 times a mobile locksmith, plus a tow when no key works.
- Smart keys have the widest range. Show ranges, never one number.

## Sources

- https://ezcarlocksmith.com/the-cost-of-car-key-replacement-in-mississauga-explained/
- https://azbigmedia.com/lifestyle/automobiles/car-key-replacement-cost-2026-dealership-vs-locksmith-prices/
- https://money.com/car-key-fob-replacement-cost/
- https://toronto.ctvnews.ca/money-saving-tips-before-you-replace-an-expensive-key-fob-1.5625544
- https://www.homestars.com/windows-doors/price-guides/key-cutting-cost
- https://superlockandkey.com/locksmith/guides/car-key-replacement-cost/
- https://www.cyberoptik.net/blog/best-locksmith-websites
- https://www.webfx.com/blog/home-services/locksmith-website-design-guide/
- https://colorlib.com/wp/locksmith-website-examples/
- https://www.servgrow.com/pro-websites/locksmithing
