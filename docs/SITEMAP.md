# Sitemap

Routes are declared in [App.jsx](../src/app/App.jsx) and [AdminRoutes.jsx](../src/features/admin/AdminRoutes.jsx).

```text
/                       Home
├─ /shop                Catalogue (?category=, ?concern=, ?brand=, ?dosage=, ?search=, ?sort=)
│  └─ /product/:id      Product
├─ /cart                Cart, delivery details and the order button (also /checkout)
├─ /prescription        Order from a prescription (also /prescriptions)
├─ /about  /contact
├─ /login  /signup
├─ /profile             (also /complete-profile)
├─ /order/:orderId      Order tracking
├─ /invoice/:orderId    Printable invoice
└─ /admin
   ├─ /login
   ├─ /dashboard        Home
   ├─ /orders           /new  /returns  /request/:requestId  /:orderId  /:orderId/return
   ├─ /customers
   ├─ /stock            /count  /history  /plan  /register
   ├─ /suppliers        /purchase (?supplier=)  /bills/:billId  /:supplierKey
   ├─ /products         /new  /edit/:id
   ├─ /leads  /offers  /categories
   ├─ /accounting  /sales  /users  /settings  /settings/whatsapp
   └─ Extra screens, off by default: /prescriptions  /appointments  /doctors  /blogs  /partners  /chat
                          /warehouses  /shipping  /reports
```

## Storefront

| Page | Who | What it does | Saves |
| --- | --- | --- | --- |
| `/` | Everyone | Hero (text from Settings, photos of three products), health needs, product sliders and grid, how to order, brands | - |
| `/shop` | Everyone | Search with typo tolerance, filters (category, concern, brand, dosage form), sorting | - |
| `/product/:id` | Everyone | Photos, sizes, price, details, reviews, recommendations, cart button | The cart, in the browser |
| `/cart` | Everyone | Products, quantities, totals, name and address, and a button that opens WhatsApp with the whole order | Cart and delivery details, in the browser only |
| `/prescription` | Everyone | Name, address and a note, and a button that opens WhatsApp with them typed. The photo is added in the chat | Delivery details, in the browser only |
| `/about` | Everyone | Fixed text | - |
| `/contact` | Everyone | Company details from Settings and a form that opens WhatsApp with the message typed in | - |
| `/login`, `/signup` | Everyone | Customer sign-in. Sign-up continues to `/complete-profile`, or asks to confirm the email | Supabase login |
| `/profile` | Signed in | Personal details; address book with a map picker | `profiles`, `user_addresses` |
| `/order/:orderId` | Whoever the database lets read it | Status timeline, items, address, invoice link | - |
| `/invoice/:orderId` | Whoever the database lets read it | Printable invoice. With `?type=advance` the bill for an advance, with `?type=return&id=` a return invoice | `invoices`, the first time staff open the invoice |

`/payment`, `/offers`, `/blog`, `/consultation`, `/consult`, `/book-appointment` and
`/legacy` redirect to `/`. While the website is paused, all public pages except `/order` and `/invoice` show the notice.
On `localhost` the pause is ignored.

## Admin

Each role sees and can open only its own screens. Other addresses show a short note.

| Page | Who | What it does | Saves |
| --- | --- | --- | --- |
| `/admin/dashboard` | All staff | What needs doing today, sales this month, latest orders | - |
| `/admin/orders` | Admin, agent | List by status, search, where each order came from. Orders from WhatsApp that wait for a check are on top | - |
| `/admin/orders/request/:requestId` | Admin, agent | An order or question from WhatsApp: customer, products, prescription, chat; record the sale or close it | `whatsapp_requests` |
| `/admin/orders/new` | Admin, agent | Record a sale agreed on WhatsApp, by phone or in person | `orders`, `order_items`, `order_status_history`, `inventory_transactions`, `leads`, `whatsapp_requests` |
| `/admin/orders/:orderId` | Admin, agent | Next step, payments, WhatsApp message, customer, items, bill, returns; cancel. For an order from WhatsApp also the prescription, the chat and the order summary | The same without `leads`, `accounting_ledger` (payments) |
| `/admin/orders/:orderId/return` | Admin, agent | Which products came back; makes the return invoice | `accounting_ledger`, `inventory_transactions` |
| `/admin/orders/returns` | Admin, agent | The Returns tab: every return invoice, with its GST and the money given back; CSV | - |
| `/admin/customers` | Admin, agent | Everyone with an order, search by name or number, start a sale for them | - |
| `/admin/stock` | Admin | Counts, low stock, expiry; stock arrived; fix a count; reorder level | The stock tables in [DATABASE.md](DATABASE.md) |
| `/admin/stock/count` | Admin | Type the count of every product in one list | `inventory_transactions` |
| `/admin/stock/history` | Admin | Every change, with who made it; CSV | - |
| `/admin/stock/plan` | Admin | What to order again, from how fast it sells | - |
| `/admin/stock/register` | Admin | Opening count, in, out and closing count of a period; CSV | - |
| `/admin/suppliers` | Admin | Everyone the shop buys from, what is owed and what is late | `accounting_ledger` |
| `/admin/suppliers/purchase` | Admin | Type in a supplier's bill: SKU, HSN, batch, expiry, cost, GST | `accounting_ledger`, the stock tables |
| `/admin/suppliers/bills/:billId` | Admin | The purchase invoice: print, pay, send goods back, remove | The same |
| `/admin/suppliers/:supplierKey` | Admin | Unpaid bills, statement, what they supply at which cost, details | `accounting_ledger` |
| `/admin/accounting` | Admin | Profit, expenses, money in and out, customers who owe, GST; CSV | `accounting_ledger` |
| `/admin/products`, `/new`, `/edit/:id` | Admin, writer, agent | One page per product; hide and show | `products`, `product_variants`, `products` bucket |
| `/admin/leads` | Admin | Call requests: call, WhatsApp, record a sale | `leads` |
| `/admin/offers` | Admin | Start or end a percentage off | `product_variants`, `products` |
| `/admin/categories` | Admin | Categories, health concerns and brands | `categories`, `concerns`, `brands` |
| `/admin/sales` | Admin | Sales, GST, unpaid orders, what sold; CSV | - |
| `/admin/users` | Admin | Add staff, change a role, delete an account | Supabase login, `profiles` |
| `/admin/settings` | Admin | Front page text, company details, close the website, extra screens | `site_settings` |
| `/admin/settings/whatsapp` | Admin | Connection, questions, messages and approvals for orders on WhatsApp | `whatsapp_settings` |

The bell (notifications) is on every admin page.

### Extra screens

Off until an admin turns them on in Settings → Extra screens. See [WORKFLOWS.md](WORKFLOWS.md), section 7.

| Page | Who | What it does |
| --- | --- | --- |
| `/admin/prescriptions`, `/:id`, `/admin/appointments` | Admin, doctor | Review prescriptions; mark appointments completed or cancelled |
| `/admin/doctors`, `/new`, `/edit/:id` | Admin | Doctor profiles |
| `/admin/blogs`, `/new`, `/edit/:id` | Admin, writer | Articles |
| `/admin/chat` | All staff | Team chat |
| `/admin/partners` | Admin | List of delivery agents |
| `/admin/warehouses` | Admin | Storerooms, and moving stock between them |
| `/admin/shipping` | Admin | Courier rates and boxes, with an estimate on each order |
| `/admin/reports` | Admin | Purchases, GST on purchases, stock that is not moving |

| Bundles, on `/admin/offers` | Admin | Several products under one price |

`/admin/brands` and `/admin/concerns` open the matching part of `/admin/categories`. Old `/inventory/...` addresses open the matching admin page.
