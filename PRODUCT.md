# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Buyers (the homepage speaks to them first):** wholesalers, retailers, hotels, restaurants, processors, exporters, institutions and MSMEs looking for produce in bulk, and consumers buying from local farmers.
- **Producers:** farmers, FPOs/FPCs, SHGs, PACS, co-operatives and dairies, growing crops, keeping animals or planting trees, in the hills and plains of North Bengal and Sikkim. Many use a phone, in Nepali, Hindi or Bengali, with varying digital skills.
- **The AskKisan team:** enters and approves records, checks listings, stands between buyer and producer on every enquiry, arranges shared transport, and decides which findings of the analysis are published.
- **Researchers and development organisations:** study clusters, chains, infrastructure and gaps.

## Product Purpose

AskKisan is three systems in one: supply chain intelligence, a marketplace, and an AI knowledge assistant. It lets producers be found and sell without depending on aggregators and regulated mandis, and lets buyers see who grows what, how much, when and at what price.

It starts with Darjeeling, Kalimpong, Siliguri and North Bengal, and Sikkim, and is built to cover all of India.

## Positioning

Every producer, facility, buyer, route and price sits on one map of the real supply chain. The same record a buyer finds in the marketplace is the one the map, the price charts and the assistant use.

## Operating Context

- Buyers and producers never see each other's phone or email. Enquiries, quotes and counter-offers pass through the AskKisan team.
- The team types in most records at first. Producers can register, and everything they submit waits for approval.
- Crops that lead: large cardamom, ginger, tea, orange, turmeric, vegetables. Beside them: dairy, animal husbandry and agroforestry.
- PACS and co-operatives matter as producers and for what they run: godowns, cold rooms, dryers and machines that others may share.
- Used on phones on slow hill connections, and on desktops in offices.

## Capabilities and Constraints

- Works today: 3D map from country to street level, sentence search in four languages, weather and mandi price by district, profiles, routes, drivers, live trip tracking, enquiries and deals, prices at seven levels, soil tests, photos, CSV import, four languages, listings, buyer requirements, quotes, orders, reviews, directory, role dashboards, commodity intelligence, opportunities, AI assistant, herds, tree stands, facilities and how full they are, crop and processing clusters on the map, shared loads and return trips, and an analysis of all records for the team.
- In the analysis, the site works out every figure and the AI only ranks and explains. A point without a fact behind it is dropped, and the team sees it before anyone else.
- No online payment. An enquiry is never described as a sale.
- Zooming in must reveal street-level detail anywhere in India. India's official outline is always shown.
- Unmapped districts are dark silhouettes, "like a game map"; a district lights up when its first profile is published.
- React, Vite, Tailwind and MapLibre through mapcn in front; FastAPI with Supabase Postgres behind, or a SQLite file on one computer.

## Brand Commitments

- Name: **AskKisan**, written as in the owner's logo, which arrived on 26 December 2026. It was ASK-KISAN before. The assistant is called Ask Kisan AI.
- Headline: "Connecting Farmers to Markets. Making Agricultural Supply Chains Smarter."
- Subheading: "Discover agricultural products, connect directly with farmers and businesses, access market intelligence, and make smarter agricultural decisions through AI."
- Colours the owner asked for: deep forest green, agricultural green, white; warm earthy tones and subtle brown as accents. Colours as smooth gradients, with textures.
- Look the owner chose (24 December 2026): **the Living map**. A real 3D map the visitor can turn is the page's one big moment, and it shows example supply chains on itself. Montserrat, smooth green-to-gold gradients, hyper-minimal.
- Second look the owner approved (25 December 2026): **Paper**, a field notebook in ink on warm paper with crops drawn in coloured pencil. Both looks are complete and stay on the site; an administrator switches them in Admin > Settings. The Living map look, called **Green**, is the one in use. See `DESIGN.md` and `DESIGN.paper.md`.
- Character the owner asked for: hyper-minimal yet playful; premium, modern, professional.
- Pictures: drawn crops, hills and textures. No generic stock photography. Real photos come from listings.

## Evidence on Hand

- `frontend/public/map/`: India districts and outline (LGD, CC BY 4.0).
- `data/suggestions.csv`: 11 producer companies from a public register, not approved for use yet.
- No real producers, prices, buyers, reviews or photographs exist yet. Never invent them. Demonstration records live in a separate database and are always labelled.

## Product Principles

1. Show only real figures, with their source and date. Mark estimates and user-submitted data.
2. An empty place is honest and still useful: say what will be there and who can add it.
3. One record, used everywhere: map, marketplace, prices, assistant.
4. The next step is always obvious, in the visitor's own language.
5. Private details stay private.

## Accessibility & Inclusion

- English, Nepali, Hindi and Bengali throughout the public site.
- Large touch targets, plain words, icons always paired with text.
- Keyboard use, readable contrast, reduced motion, and a list beside every map.
