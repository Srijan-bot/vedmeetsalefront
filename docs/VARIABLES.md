# Variables and settings

## Environment variables

Read only in [env.js](../src/config/env.js). They are built into the public files, so **every visitor can read them**.
Set them in `.env` on your computer and in the host's settings for the live site.

| Name | Required | Used for |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | Address of the Supabase project |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase public key. What it can reach depends on the database policies |
| `VITE_GEMINI_API_KEY` | No | "AI Fill" on the product form |
| `VITE_MAPTILER_KEY` | No | Map and address search. It was written into the original's code; here it is a variable |
| `VITE_WHATSAPP_NUMBER` | No | WhatsApp order number, with country code. Default `919335067519` |

The secrets of the WhatsApp server (`WHATSAPP_TOKEN` and others) are **not** set here. They belong in Supabase, under Edge Functions → Secrets, and never in
`.env`: see [WHATSAPP.md](WHATSAPP.md).

Found in the original project but not used here:

| Name | Why |
| --- | --- |
| `DATABASE_URL` | Full database access. The website never needs it, and it must never reach a host's `VITE_` settings |
| `VITE_MAPPLS_KEY` | No code uses it |

The `.env.txt` file belongs to a different Supabase project that has none of these tables, so it is not used.

## Settings saved in the database (`site_settings`)

| Key | Format | Edited in | Used by |
| --- | --- | --- | --- |
| `hero_title`, `hero_subtitle` | Text | Admin → Settings | Home page |
| `admin_features` | JSON | Admin → Settings → Extra screens | Which extra screens are on |
| `company_name`, `company_address_line1`, `company_address_line2`, `company_gstin`, `company_contact` | Text | Admin → Settings | New invoices |
| `company_upi_id`, `company_bank`, `invoice_terms` | Text | Admin → Settings | New bills. Every visitor can read them |
| `maintenance_mode` | `true` / `false` | Admin → Settings → Close the website | Every public page, **on both sites** |
| `shipping_rates`, `packaging_boxes` | JSON | Extra screen "Courier costs" | Courier estimate |
| `hero_image`, `general_config`, `tax_config`, `alert_config` | - | Only the original site | Nothing here |

The table also holds `enable_doctor_consultation`, `bogo_products`, `flash_sale_config`, `flash_sale_products` and `coupons`.
They belong to switched-off features and this site leaves them alone.

Everything about orders on WhatsApp is in a table of its own, `whatsapp_settings`, which visitors cannot read.

## Kept in the visitor's browser

| Key | Holds |
| --- | --- |
| `vedmeet-language-1` | The chosen language, and when it was chosen |
| `vedmeet-theme-1` | `light` or `dark`. Missing means the same as the device |

The language is also kept with a customer's login, as `language` and `language_chosen_at` in the user data of Supabase's login. No table is changed for it.

## Fixed values

| Value | Where | Meaning |
| --- | --- | --- |
| Roles: `admin`, `seo_writer`, `doctor`, `agent`, `user` | `src/config/roles.js` | Stored in `profiles.role` |
| `CLOSE_CODE` | `admin/settings/OpenClosedCard.jsx` | Code asked for before closing the website. Readable in the public files, so it only prevents accidents |
| `DEFAULT_MIN_STOCK` = 10 | `src/lib/inventory.js` | Low-stock level for variants without their own |
| `EXPIRY_WARNING_DAYS` = 90 | `src/lib/inventory.js` | "Expiring" on the stock and home pages |
| `AGING_DAYS` = 90 | `inventory/reports/reports.js` | No movement for this long counts as slow stock |
| `DEFAULT_GST_RATE` = 18 | Product form, reports | Used when no GST rate is stored |
| `DELIVERY_CHARGE` = 15 | `src/lib/orders.js` | Rupees added once per order, in the cart and in the WhatsApp message |
| `ZONES`, `VOLUMETRIC_DIVISOR`, `DEFAULT_ITEM` | `src/lib/shipping.js` | Distance bands and assumptions of the shipping estimate |
| `MODEL` | `src/lib/gemini.js` | Gemini model for AI Fill |
| `PAGE_SIZE` | Pages with long lists | Rows shown at a time |

## Status values

| Column | Values used by the screens |
| --- | --- |
| `orders.status` | `Pending` (New), `Confirmed`, `Processing`, `Shipped` (Sent), `Out for Delivery`, `Delivered`, `Cancelled`, `Returned` |
| `whatsapp_requests.status` | `collecting` (questions still being asked), `new` (To check), `recorded` (is an order now), `closed` |
| `appointments.status` | `completed`, `cancelled`; anything else counts as open |
| `prescriptions.status` | `pending`, `referred` |
| `inventory_transactions.transaction_type` | `purchase`, `sale`, `return`, `audit` (counted), `adjustment`, `damaged`, `expired`, `transfer_in`, `transfer_out` |
