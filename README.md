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

2. Create your administrator. The command goes on from step 1, which ends in `frontend`. It asks for your email, then for a new password twice. If you forget the password, run it again with the same email:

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

Open http://localhost:8001. Sign in as `admin@demo.test`, `farmer@demo.test`, `buyer@demo.test` or `consumer@demo.test`; the password is `demo-password`.
Close that window afterwards, so the next command uses your real database again.

## Change the design, light and dark

The site holds two complete designs, **Green** (in use) and **Paper**. Changing between them does not touch records, prices, accounts or words.

1. Sign in and open Admin > Settings. **Design** is the first box.
2. Click **Preview** to see a design in your own tab. Nobody else sees it. **Stop the preview** at the top of the page ends it.
3. Click **Use this design** to change it for everyone, the next time they open or refresh the site. A tab that is already open keeps the old design until then. Click the other one to change back.

If the box says an older copy is running, start the site again with `Start AskKisan.cmd`, then refresh the page.

Each design has a light and a dark version. Visitors choose with the sun and moon switch at the top. The site starts light and remembers their choice in that browser.

With `npm run dev`, pages always start in Green: add `?look=paper` to the address to see Paper, and `?look=off` to stop.
The pencil drawings in Paper are made by scripts in `frontend/drawings`. After changing one, run `npm run draw -- orange` (with its name) and then `npm run build` in `frontend`. It needs Google Chrome and a graphics card.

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

### The assistant's farming notes

The assistant answers farming questions only from notes in the database. Admin > Assistant loads the 160 notes copied from the ASK KISAN chatbot.
Nobody has checked them for this site yet: until you mark a note as checked, its answers carry a warning. Hide a note to stop its use.

## Outside services (all optional)

Copy `backend/.env.example` to `backend/.env`, fill in what you have, and restart. Admin > Settings shows what is connected.

| Service | What you need |
| --- | --- |
| Road routing | Free openrouteservice key. Without it, routes are dashed straight lines |
| Mandi prices | Free data.gov.in key, then switch it on in Admin > Settings |
| Email alerts | An email (SMTP) account |
| Ask Kisan AI, the assistant | An OpenAI key. Without it, the assistant finds listings, people and prices, but does not answer farming questions |
| SMS alerts | Not built in. Needs DLT registration and a chosen provider |

## Put it online

- Use HTTPS and set `SITE_URL` to the public address. Phones share GPS with HTTPS sites only.
- **Search engines:** `/sitemap.xml` is made from the published pages and uses `SITE_URL`. Give its address to Google Search Console.
- Write the texts for `/terms`, `/privacy` and `/data-retention` in `frontend/src/pages/LegalPage.jsx`. They are placeholders.
- MySQL: `DATABASE_URL=mysql+pymysql://USER:PASSWORD@HOST/farm_to_fork?charset=utf8mb4`. MySQL 8 also needs `.venv\Scripts\pip install cryptography` in `backend`. Not yet tried on a real MySQL server.
- Run **one** worker. Alerts, mandi prices and GPS clean-up run inside it.
- Behind a proxy, let it send `X-Forwarded-For`, or every visitor shares one rate limit. If it runs on another machine, also start the site with `--host 0.0.0.0 --forwarded-allow-ips=ITS-ADDRESS` and let the firewall accept only that machine.
- Back up the database (`backend/data.db` or MySQL) and `backend/uploads` every day.
- **Map:** streets come from OpenFreeMap and hills from Mapterhorn. Both are free, also for commercial use, but promise no uptime. If they are down, lists and profiles still work.
- Hill pictures are shrunk and kept in `backend/cache`. It can grow to about 2 GB; it is safe to delete.
- **Weather:** Open-Meteo is free for non-commercial use only. Buy its plan or change `backend/app/jobs/weather.py` before you earn from the site.
- **Assistant:** `ASSISTANT_DAILY_LIMIT` in `backend/.env` caps written answers per day (300 unless you change it). Set a spending limit in your OpenAI account too.
- The database updates itself on start. A SQLite file is copied first (for example `data.before-0005.db`). Back up MySQL yourself.

## Check a change

```powershell
cd backend; .venv\Scripts\python -m pytest -q
cd ..\frontend; npm run build
```

The build fails if a public phrase lacks a Nepali, Hindi or Bengali translation (`frontend/src/locales`).

## What stays off GitHub

`.gitignore` leaves out your keys (`backend/.env`), every database, uploaded photos, the hill pictures, installed packages, the built pages and the notes of the design tools.
A fresh copy therefore starts empty: follow the steps at the top, and move `backend/data.db`, `backend/uploads` and `backend/.env` over yourself, never through GitHub.

## Later

- **Online payment:** the team records deals by hand for now.

District boundaries: Local Government Directory / NIC Bharatmaps through bharatlas.com, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), simplified. Streets: OpenStreetMap contributors, through OpenFreeMap. Hills: Mapterhorn. Map component: based on mapcn, MIT licence. Fonts: Montserrat, Poppins and Hind Siliguri (`frontend/public/licences`).
