# AskKisan

A live 3D map, marketplace and price record for farm supply chains across India, starting with Darjeeling, Kalimpong, Siliguri and Sikkim.
The project keeps its first name, `farm-to-fork-map`, as its folder name.
The site starts empty: a district lights up when its first profile is published.

## Run it on this computer

Commands are for PowerShell, in the project folder: the one you downloaded or cloned from GitHub. Skip step 1 if `backend\.venv` and `frontend\dist` already exist.

1. Install and build (Python 3.13, and Node 22.12 or newer):

   ```powershell
   cd backend; python -m venv .venv; .venv\Scripts\pip install -r requirements.txt
   cd ..\frontend; npm install; npm run build
   ```

   If PowerShell says that running scripts is disabled, type `npm.cmd` in place of `npm`.

2. Create your administrator. Signing in goes through Supabase Auth, so first copy `backend/.env.example` to `backend/.env` and fill in `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. In Supabase, open Authentication > Users, add your email with a password, and give it the app metadata `{"role": "admin"}`. Then run this with the same email. It goes on from step 1, which ends in `frontend`:

   ```powershell
   cd ..\backend; .venv\Scripts\python -m app.seed admin
   ```

3. Start the site: double-click `Start AskKisan.cmd` in the project folder, then open http://localhost:8000. Keep its window open while you use the site.

4. Open http://localhost:8000/admin and sign in with that email and password.

**After the site's files change, run `npm run build` in `frontend`, then close that window and start the site again.** An older copy keeps running until then, and the pages can no longer save some things. The start file closes an older copy by itself and leaves other programs alone.
Starting by hand works too: `.venv\Scripts\python -m uvicorn app.main:app --port 8000` in `backend`. "Error 10048" means an older copy still has port 8000.

When changing the pages, also run `npm run dev` in `frontend` and open http://localhost:5173.

## See it with made-up records

The demonstration copy is a separate database. Your real one is never touched, and every page shows a "Demonstration data" banner.
In `backend`:

```powershell
$env:DATABASE_URL = "sqlite:///demo.db"; .venv\Scripts\python -m app.demo; .venv\Scripts\python -m uvicorn app.main:app --port 8001
```

Open http://localhost:8001. To sign in, add `admin@demo.test`, `farmer@demo.test`, `buyer@demo.test` or `consumer@demo.test` as a user in Supabase Auth, with a password you choose.
Close that window afterwards, so the next command uses your real database again.

## Change the design, light and dark

The site holds two complete designs, **Green** (in use) and **Paper**. Changing between them does not touch records, prices, accounts or words.

1. Sign in and open Admin > Settings. **Design** is the first box.
2. Click **Preview** to see a design in your own tab. Nobody else sees it. **Stop the preview** at the top of the page ends it.
3. Click **Use this design** to change it for everyone. Other open tabs in your browser change at once. Other people see it when they next open, refresh or come back to the site, and a page with unsaved words in it waits. Click the other one to change back.

If the box says an older copy is running, start the site again with `Start AskKisan.cmd`, then refresh the page.

Each design has a light and a dark version. Visitors choose with the sun and moon switch at the top. The site starts light and remembers their choice in that browser.

With `npm run dev`, pages use the same chosen design, as long as the server is running too. Add `?look=paper` or `?look=green` to the address to see the other one, and `?look=off` to stop.
The pencil drawings in Paper are made by scripts in `frontend/drawings`. After changing one, run `npm run draw -- orange` (with its name) and then `npm run build` in `frontend`. It needs Google Chrome and a graphics card.

## Cookies and signing in

On a first visit the site asks which cookies are allowed. **Your cookie choices** at the foot of every page, and under the list on the map, opens the same box again.

| Cookie | Kind | What it does | Kept for |
| --- | --- | --- | --- |
| The two sign-in cookies | Functional, always on | Keep a person signed in | Until they log out, or 14 days after the last visit |
| `f2f_cookies` | Functional, always on | Remembers the choice itself | 180 days |
| `f2f_return` | Functional, always on | The page to go back to after signing in | 24 hours |
| `f2f_draft` | Functional, always on | What was typed in a form before signing in. Text too long for a cookie stays in the browser tab instead | 1 hour |
| The assistant's visitor cookie | Statistics, off until allowed | Lets Admin > Assistant count people who are not signed in | 90 days |
| `_GRECAPTCHA`, from Google | Functional, only on the sign-up page and only when `VITE_RECAPTCHA_SITE_KEY` is set | Checks that a person is creating an account | 180 days |

Without the statistics cookie, all those visitors count as one in Admin. Logging out removes the kept page and text, and another person who signs in never sees them. Forms in Admin are not kept.

## Add your data

- **By hand:** Admin > Profiles > Add a profile. Only a type, name, district and position are required.
- **From a spreadsheet:** Admin > Import. Rows always arrive as hidden drafts.
- **Products for sale:** Admin > Marketplace > Add a listing. It goes live at once if the producer's profile is published.
- **By producers:** they register and submit; the profile stays hidden until you approve it.

### Suggested records (not added to the site)

Both files are in the import format. Delete the rows you don't want, then import. Pins are approximate until you move them.
Phone each organisation, and get written consent, before you publish.

`data/suggestions.csv`: 11 producer companies in the official SFAC register of 24 February 2025.
The register gives name, block and registration only, and does not say whether a company is active today.

`data/suggestions-check-first.csv`: 7 records with a known doubt.

| Record | What to check |
| --- | --- |
| DJHimali Agro; DOFPO Organic | Whether they are active |
| Siliguri Regulated Market | Exact position |
| Hindustan Eggs cold storage | The record is from 2004-06 |
| Himul dairy, Matigara | Sources disagree on its capacity and on whether it runs |
| Sikkim Milk Union, two plants | Published capacity figures are old |

SIMFED and Zoom OPCS (Sikkim) are left out because their location was not confirmed.
Source: [SELCO study](https://selcofoundation.org/wp-content/uploads/2026/07/Sikkim-Final-Report-IDEANE.pdf).

### Dairy, animals, trees and shared stores

A profile also holds **animals** (number, breed, last vaccination, milk a day), **trees** (what, how many, first harvest, the crop underneath) and **facilities**: godown, cold store, milk chilling, processing, drying, grading, machines for hire.
Owners say how full a facility is under Dashboard > My profiles, and that goes live at once. A PACS with a dryer then counts as a processor in the supply chain of its crops.

### Clusters

Admin > Clusters finds groups of producers of one product, and of PACS, co-operatives and processors, that lie close together. Check, name and publish them: they then show as shaded areas on the Map and on the crop's page. Profiles with an approximate pin are left out.

### Shared transport

Producers and businesses post free space in a vehicle, or a load, under Dashboard > Transport. An empty way back is posted with one tick. The site finds what fits on the way, on the same days, and asks both sides. When both say yes, it is in your Work queue with their contacts; they never see each other's.
Admin > Transport also shows which loads could share one vehicle, in the shortest order, and saves that as a route.

### Analysis

Admin > Analysis reads all records and lists facts: free space in vehicles, storage against the coming harvest, gaps in each area, half-empty facilities, price steps, and what to collect next. With an OpenAI key it also ranks them and suggests what to do. The site does the sums; a point that its facts do not support is left out.
Only the team sees this. **Write it up** turns a point into a draft in Admin > Opportunities, where you edit and publish it. No names of buyers, phone numbers or emails are sent to OpenAI. At most 30 runs a day.
Its tables, also one that joins everything by district, crop and month, can be downloaded there and under Admin > Reports.

### The assistant's farming notes

The assistant answers farming questions only from notes in the database. Admin > Assistant loads the 160 notes copied from the ASK KISAN chatbot.
Nobody has checked them for this site yet: until you mark a note as checked, its answers carry a warning. Hide a note to stop its use.

## Outside services (optional, except sign-in)

Copy `backend/.env.example` to `backend/.env`, fill in what you have, and restart. Admin > Settings shows what is connected.

| Service | What you need |
| --- | --- |
| Sign-in | A Supabase project: its address and publishable key. Without them, visitors can look around but nobody can sign in |
| Road routing | Free openrouteservice key. Without it, routes are dashed straight lines, and distances are shorter than the real hill roads |
| Mandi prices | Free data.gov.in key, then switch it on in Admin > Settings |
| Email alerts | An email (SMTP) account |
| Ask Kisan AI, the assistant, and the advice in Admin > Analysis | An OpenAI key, as `OPENAI_API_KEY`. Without it, the assistant finds listings, people and prices but does not answer farming questions, and Analysis shows its facts without advice |
| SMS alerts | Not built in. Needs DLT registration and a chosen provider |

## Use Supabase for the database

Set `DATABASE_URL` in `backend/.env` to your Supabase PostgreSQL connection string. To set up Supabase:

1. Make a new, empty project on supabase.com. It cannot be the one ASK_KISAN uses: both have tables named `districts` and `vector_embeddings`.
2. Close the site, then write everything it holds into one file. In `backend`:

   ```powershell
   .venv\Scripts\pip install -r requirements.txt; .venv\Scripts\python -m app.supabase_sql
   ```

   This makes `backend/supabase.private.sql`. It holds accounts, so never share it; Git ignores it. To start without your records, use `backend/supabase.sql` instead (districts and crop names; the assistant's notes are loaded in Admin > Assistant).
3. In Supabase, open SQL Editor, paste the whole file and run it once. If anything fails, nothing is changed.
4. In Supabase, click **Connect** and copy the **Session pooler** address into `DATABASE_URL` in `backend/.env`, as the example there shows. Start the site.
5. If you used `supabase.sql`, create your administrator now (step 2 at the top).

Every table is closed to Supabase's public web address, so only this site's server can read them. Uploaded photos are compressed to WebP and stored in a Supabase Storage bucket (`S3_*` settings in `backend/.env`).

After adding a migration, make `supabase.sql` again. In `backend`, with no `fresh.db` left from before:

```powershell
$env:DATABASE_URL = "sqlite:///fresh.db"; .venv\Scripts\python -m app.supabase_sql supabase.sql; Remove-Item Env:DATABASE_URL
```

## Put it online

- Use HTTPS and set `SITE_URL` to the public address. Phones share GPS with HTTPS sites only.
- **Search engines:** `/sitemap.xml` is made from the published pages and uses `SITE_URL`. Give its address to Google Search Console.
- Write the texts for `/terms`, `/privacy` and `/data-retention` in `frontend/src/pages/LegalPage.jsx`. They are placeholders.
- Database: use Supabase, as described above.
- Run **one** worker. Alerts, mandi prices and GPS clean-up run inside it.
- Behind a proxy, let it send `X-Forwarded-For`, or every visitor shares one rate limit. If it runs on another machine, also start the site with `--host 0.0.0.0 --forwarded-allow-ips=ITS-ADDRESS` and let the firewall accept only that machine.
- Back up the Supabase database every day (its free plan makes no backups for you to restore).
- **Map:** streets come from OpenFreeMap and hills from Mapterhorn. Both are free, also for commercial use, but promise no uptime. If they are down, lists and profiles still work.
- Hill pictures are shrunk and kept in `backend/cache`. It can grow to about 2 GB; it is safe to delete.
- **Weather:** Open-Meteo is free for non-commercial use only. Buy its plan or change `backend/app/jobs/weather.py` before you earn from the site.
- **Assistant:** `ASSISTANT_DAILY_LIMIT` in `backend/.env` caps written answers per day (300 unless you change it). Set a spending limit in your OpenAI account too.
- The database updates itself on start. A SQLite file is copied first (for example `data.before-0005.db`). Back up Supabase yourself before an update.

## Check a change

```powershell
cd backend; .venv\Scripts\python -m pytest -q
cd ..\frontend; npm run build
```

The tests use a SQLite file. To run them on Postgres too, set `$env:TEST_DATABASE_URL` to any Postgres server, for example `postgresql://postgres:PASSWORD@localhost:5432/postgres`. They make databases of their own there and remove them.

The build fails if a public phrase lacks a Nepali, Hindi or Bengali translation (`frontend/src/locales`).

## What stays off GitHub

`.gitignore` leaves out your keys (`backend/.env`), every database, uploaded photos, the hill pictures, installed packages, the built pages and the notes of the design tools.
A fresh copy therefore starts without secrets: follow the steps at the top, and copy `backend/.env` over yourself, never through GitHub.

## Later

- **Online payment:** the team records deals by hand for now.

District boundaries: Local Government Directory / NIC Bharatmaps through bharatlas.com, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), simplified. Streets: OpenStreetMap contributors, through OpenFreeMap. Hills: Mapterhorn. Map component: based on mapcn, MIT licence. Fonts: Montserrat, Poppins and Hind Siliguri (`frontend/public/licences`).
