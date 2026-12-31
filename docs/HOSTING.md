# Hosting

The site is static files that talk to Supabase from the visitor's browser. Any static host works. `vercel.json` is
included, so Vercel needs the least setup.

## Before you start

- Read `KNOWN_ISSUES.md` from the start. The owner keeps it: it is not in the repository.
- Restrict the Gemini key (Google AI Studio or Google Cloud console) and the MapTiler key (MapTiler account) to your domain.

## Vercel

1. Put this folder in its own Git repository. `.env` is ignored by Git and must stay that way.
2. In Vercel, import the repository as a **new project**. Do not reuse the original site's project.
3. Vercel reads `vercel.json`: build command `npm run build`, output folder `dist`.
4. Under **Settings → Environment Variables**, add the values from your local `.env`:

   | Name | Needed for |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Everything |
   | `VITE_SUPABASE_ANON_KEY` | Everything |
   | `VITE_GEMINI_API_KEY` | "AI Fill" on the product form |
   | `VITE_MAPTILER_KEY` | Map and address search |

5. Deploy. After changing a variable, deploy again: the values are built into the files.

Never add `DATABASE_URL` or a service-role key. Anything starting with `VITE_` can be read by every visitor.

## Orders on WhatsApp

They need a small server, which runs in Supabase and not on this host. Nothing has to be added here. Steps: [WHATSAPP.md](WHATSAPP.md). Without it the site
works as before.

## Another host

- Build command `npm run build`, output folder `dist`, Node.js 20.19 or newer, and the same variables.
- Send every unknown path to `/index.html`, otherwise refreshing `/shop` gives a 404. On Netlify or Cloudflare Pages, add a
  file `public/_redirects` containing `/* /index.html 200`.
- Serve it from the root of a domain or subdomain (`shop.example.com`), not from a subfolder.

## Supabase setting for the new address

Under **Authentication → URL Configuration**, add the new address to the redirect URLs. The sign-up confirmation email uses
the **Site URL**, which is shared by both sites. Change it only when this site replaces the original.

## Check after deploying

1. Open `/`, `/shop` and a product. Refresh the product page: it must not give a 404.
2. Add two products to the cart, fill in the delivery details and press **Order on WhatsApp**. Check the number, the products, the total and the
   address, and that the links use the new address.
3. Sign in at `/admin/login` as an admin and open Products, Orders, Inventory and Settings **without saving**.
4. Make the first save on one test product: change its SEO title, save, and check it in the original admin. Then change it back.
5. Check that a customer account gets "Access Denied" at `/admin`.

## Going live and going back

Both sites can run side by side, because they use the same tables in the same way.

1. Host this site on a temporary address and use it for a few days.
2. Move the domain to it when you are satisfied. Keep the original project deployed.
3. To go back, point the domain at the original project again. No data has to be moved back.

Closing the website (Admin, Settings) writes to the shared database, so it **closes both sites**. "Delete All Products & Inventory" exists
only in the original site's admin, and deletes for both, permanently.
