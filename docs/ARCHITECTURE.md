# Architecture

React 19 single-page app built with Vite, styled with Tailwind CSS. There is no server of our own: the browser talks to
Supabase (login, database, file storage, live updates).

```mermaid
flowchart LR
  P[Pages in features/] --> S[services/] --> C[lib/supabase.js] --> DB[(Supabase)]
  P --> L[lib/ and hooks/]
  P --> UI[components/]
  S --> L
  L --> CFG[config/]
```

## Folders

| Folder | Holds | Rule |
| --- | --- | --- |
| `src/app` | Routes, maintenance gate, error screen | No page content |
| `src/config` | Environment values, contact links, roles | `env.js` is the only file that reads `import.meta.env` |
| `src/services` | Every database, login, storage and map-search call, one file per subject | No React, no screen text |
| `src/lib` | Plain functions: prices, stock rules, shipping, CSV, dates | No database calls (except creating the client) |
| `src/hooks` | Loading data, form state, paging | |
| `src/components` | Building blocks used by more than one area | |
| `src/features/storefront` | Home, shop, product, cart, about, contact, header and footer | |
| `src/features/auth`, `account`, `orders` | Sign-in, profile, customer order and invoice | |
| `src/features/admin` | One folder per admin screen | Loaded only when `/admin` is opened |
| `src/features/inventory` | The stock screens of the admin | Loaded with the admin |
| `docs`, `scripts` | These documents and the generator for the two maps | |

`@/` in an import means `src/`.

## Patterns

- **Loading:** `useAsyncData(loader)` returns `{ data, loading, error, reload }`. The loader must be a stable function (declared
  outside the component or in `useCallback`), because a new function means a new load.
- **Errors:** in [query.js](../src/services/query.js), `unwrap` throws, for saves and data a page cannot do without. `unwrapOr` logs
  the problem and returns a fallback, for optional data. Admin screens report through `useFeedback()`: `notify`, `notifyError` and `ask`. The extra screens still use browser pop-ups.
- **Shared catalogue:** public pages load products, categories, concerns, brands and store details through
  [catalog.js](../src/features/storefront/catalog.js), which keeps them for a minute so moving between pages is instant.
- **Fast first page:** each page is its own download through `lazyPage`, and the likely next ones load when the browser is idle. The last catalogue
  is kept in the browser, shown at once and then refreshed. While a page loads, `Loading` shows its shape in grey. Photos load when they come near the screen.
- **Drafts:** `makeDraftStorage` keeps a half-typed sale or purchase in the browser. The draft carries the ids of what it will save, so saving twice makes one record.
- **Forms:** `useForm` holds the values. Large forms keep conversion between form and database shape in their own file, such as
  [productForm.js](../src/features/admin/products/productForm.js).
- **Live updates:** `openChannel` in [realtime.js](../src/services/realtime.js) is used for chat and notifications.
- **Access:** routes in `AdminRoutes.jsx` are grouped by the roles that may open them, and by the extra screen they belong to.
- **Stock:** only [stock.js](../src/services/stock.js) changes a count, and only by adding a movement. The comment at its top says why.

## Where to change things

| To change | Go to |
| --- | --- |
| WhatsApp or phone number | `VITE_WHATSAPP_NUMBER`, `VITE_PHONE_NUMBER` |
| WhatsApp message text | `src/config/contact.js` |
| What the cart asks for before an order | `src/features/storefront/cart/deliveryDetails.js` and `DeliveryForm.jsx` |
| Delivery charge | `DELIVERY_CHARGE` in `src/lib/orders.js` |
| Header and footer links | `storefront/layout/CategoryNav.jsx`, `MobileMenu.jsx`, `Footer.jsx` |
| Colours and fonts | `tailwind.config.js`; the font files are linked in `index.html` |
| Page width, section titles, form fields | `src/index.css` |
| Buttons | `src/components/buttonStyles.js` |
| Which products lead the home page | `storefront/home/homeSections.js` |
| Shop filters and sorting | `storefront/shop/shopFilters.js` |
| How prices and discounts are worked out | `src/lib/products.js` |
| Low-stock and expiry rules | `src/lib/inventory.js` |
| Shipping estimate | `src/lib/shipping.js` |
| Who sees an admin link | `admin/layout/adminNav.js` |
| Who may open an admin page | `admin/AdminRoutes.jsx` |
| Which extra screens exist | `src/config/features.js` |
| Order statuses, payment methods | `src/lib/orders.js` |
| Sums of a bill, a return and a purchase | `src/lib/bill.js`, `returns.js`, `purchase.js` |
| What a supplier is owed | `src/lib/suppliers.js` |
| Profit, expenses and GST | `src/features/admin/accounts/accounts.js` |
| AI prompt and model | `src/lib/gemini.js` |

**Adding an admin page:** add database calls to `src/services`, create the page in `src/features/admin/<name>/`, add the route in
`AdminRoutes.jsx`, add the link in `adminNav.js`, then add a row to [SITEMAP.md](SITEMAP.md).
