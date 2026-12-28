# Vedmeet storefront

The Vedmeet website where customers order on WhatsApp or by phone, together with the staff admin panel (`/admin`)
and the inventory portal (`/inventory`). It is a standalone project: it needs nothing from the original site's folder
and can be hosted on its own. It uses the **same live Supabase database** as the original site.

> **Everything you save is live.** There is no test database. A product edited here also changes on the original site.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.19 or newer.

```powershell
npm install
npm run dev
```

Then open <http://localhost:5173>. The settings are read from `.env`; `.env.example` lists what goes in it.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the site for development |
| `npm run build` | Builds the site into `dist/` |
| `npm run preview` | Serves the built site locally |
| `npm run lint` | Checks the code |
| `npm run docs:maps` | Regenerates the function map and the cross-file map |

## Host it

It is a static site: build command `npm run build`, output folder `dist`, no server. Set the variables from
`.env.example` on the host, because `.env` is not uploaded with the code. Steps, checks and how to go back:
[docs/HOSTING.md](docs/HOSTING.md).

## Documents

Start with [docs/README.md](docs/README.md). Read `docs/KNOWN_ISSUES.md` before going live. The owner keeps it: it is not in the repository.
