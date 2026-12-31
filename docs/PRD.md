# Product requirements

## Purpose

Vedmeet sells Ayurvedic products. Customers fill a cart on the website and send it as one order in a WhatsApp chat,
or order in the chat itself. Staff run the catalogue, orders, stock and content from the same site.

The original site had grown to include features that are now switched off. This project is a clean rewrite with only
what is in use, on the same database.

## Who uses it

| Person | Role in the database | Needs |
| --- | --- | --- |
| Visitor | none | Find a product, see its price and details, order on WhatsApp, in Hindi or English |
| Customer | `user` | Keep a profile and addresses, follow an order, print an invoice |
| Admin | `admin` | Everything, including stock, the team and settings |
| SEO writer | `seo_writer` | Work on product texts and photos |
| Doctor | `doctor` | Review prescriptions and appointments, while those screens are switched on |
| Agent | `agent` | Record sales, handle orders, work on products; completes a short profile on first sign-in |

## Included

**Storefront:** home page, shop with search, filters and sorting, product page, cart with delivery details, ordering from a prescription, WhatsApp buttons, about, contact,
sign-up and sign-in, profile and addresses, order tracking, invoices, maintenance page. All of it in Hindi or English, except invoices, and in a light or dark theme.

**Admin:** a home page with what needs doing, orders and new sales, stock (arrivals, counts, history), products with AI drafting,
call requests, offers, categories, health concerns and brands, a sales report, the team, settings, notifications.

**Orders on WhatsApp, off until it is set up and switched on:** orders and prescriptions sent on WhatsApp appear in the order list, staff record them with
New sale, and the customer confirms or cancels with a button. See [WHATSAPP.md](WHATSAPP.md).

**Extra screens, off until an admin turns them on in Settings:** doctors; appointments; prescriptions; blog articles; bundle
offers; delivery partners; team chat; more than one storeroom; courier costs; purchase reports; accounting entries.

## Left out

These are switched off on the original site and are not in this project. Their old links go to the home page.

- Online payment
- Public offers page
- Public blog (the admin can still write articles; the original site shows none of them either)
- Doctor consultation booking, and uploading a prescription to the website. Customers send the photo in the WhatsApp chat
- Social media links

Admin screens for blogs, doctors, appointments and prescriptions are kept as extra screens, because no customer can reach them now.

## Rules that must hold

1. The order button opens WhatsApp with every product, its quantity and price, the GST, delivery charge and total, and the full name, phone number
   and address already typed. It does not open while one of these details is missing. Delivery is charged once per order.
2. No existing table is changed, and what is saved must stay readable for the original site, because both sites share the database. Orders on WhatsApp
   use five tables of their own.
3. Only the roles listed in the [sitemap](SITEMAP.md) can open a staff screen.
4. An invoice never changes after it is first opened, even when prices or company details do.
5. Pausing the website never locks staff out of `/admin`.
6. No secret other than the public keys in [VARIABLES.md](VARIABLES.md) may be put in the code or in a `VITE_` variable.
7. An order from WhatsApp is never confirmed by itself. Staff record it first, and stock moves only then. The customer sees one order number from start to end.
8. The website works as before when WhatsApp is not set up, switched off or not reachable.
9. The shop's phone number is not shown on the website or on new invoices. Customers reach the shop on WhatsApp or by email.

## What the site does not do

Phone orders do not appear by themselves, and WhatsApp orders only once [WHATSAPP.md](WHATSAPP.md) is set up. Sales figures and stock only change when
staff record the sale under **New sale**. See [KNOWN_ISSUES.md](KNOWN_ISSUES.md).
