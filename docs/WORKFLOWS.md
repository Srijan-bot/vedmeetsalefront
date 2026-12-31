# Workflows

## 1. A customer orders

```mermaid
flowchart LR
  A[Home, shop or product page] -->|Add to cart| B[Cart]
  B --> C[Name, phone and address]
  C -->|Order on WhatsApp| D[wa.me chat with the whole order typed in]
  D --> F[Staff agree payment and delivery in the chat]
```

1. [cart.js](../src/features/storefront/cart/cart.js) keeps the cart in the shopper's browser: only which products and how many. Names and prices
   are read from the catalogue each time, so the cart never shows an old price. A product that is no longer on sale is named as such and left out.
2. The shopper gives a name, mobile number and address. The form starts with what this browser remembers from the last order, or with the profile and
   first saved address of a signed-in customer. The state follows from the PIN code.
3. **Order on WhatsApp** checks the details, then opens the chat with the text from `getOrderMessage` in [contact.js](../src/config/contact.js):
   every product with its quantity, price and link, then the amounts, then the delivery details. GST is shown as part of the price, not added to it.
4. The order reaches the shop only when the shopper presses send in WhatsApp. The website cannot see that, so the cart stays until they press
   **I have sent it**. Once [WHATSAPP.md](WHATSAPP.md) is set up, the order then appears in the admin by itself.
5. **With a prescription:** the page `/prescription` asks for the same details and an optional note, and opens the chat with `getPrescriptionMessage`.
   A website cannot attach a file to a WhatsApp chat, so the page tells the shopper to add the photo there. In the cart, a tick adds the same line to
   an order. The photo and the note are never stored by the website. The photo is kept with the order once WhatsApp is set up. These
   prescriptions do not appear under **Prescriptions** in the admin.
6. The website saves nothing in the database. Staff record the sale under **New sale** (section 6).
7. **Without the website:** a customer writes a start word such as "order" to the shop's number and is asked the questions set under Settings. See
   [WHATSAPP.md](WHATSAPP.md).

**Language:** the first visit asks for Hindi or English. The answer is kept in the browser and, for someone who is signed in, with their login. When the two differ,
the latest choice wins, so a new phone opens in the right language after signing in. The button in the header changes it at any time. The message a shopper
sends on WhatsApp stays in English, because the server reads it.

**Hindi for a new or changed medicine:** it shows in English until its texts are added to [hiCatalog.js](../src/i18n/hiCatalog.js), written exactly as they are saved.

## 2. Sign-in and roles

1. Customers use `/login`; staff use `/admin/login`. Both check the same Supabase login.
2. The admin reads `profiles.role`. Not signed in goes to `/admin/login`; a screen that is not for that role says so.
3. An agent must give a name and contact number before using the panel.
4. This only hides screens. The database's own policies are what protect the data.

**Adding staff:** Team → Add someone. The login is created through a separate connection so the admin stays signed in, the
database creates the profile, and then the role is set. If email confirmation is on, the person confirms their email first.

## 3. Adding or editing a product

1. **Products → Add a product.** Everything is on one page. Name and price are required.
2. **Write a draft for me** (AI) fills in empty texts from the name. It leaves out ingredients, use and features on purpose, because a wrong one could harm
   someone. Always read the draft before saving.
3. After saving a new product, the page asks for its stock (section 5).
4. **Hide** takes a product out of the shop and keeps its orders, reviews and stock history. There is no delete.

[saveProduct.js](../src/features/admin/products/saveProduct.js) uploads photos, saves the product, then its sizes.

## 4. Offers

1. **Offers** → tick products → type the percentage → **Start the offer**. The question that follows shows the new prices.
2. **End the offer** brings back the normal price. An offer always covers every size of a product.

## 5. Stock

```mermaid
flowchart LR
  A[Stock arrived] --> M[inventory_transactions]
  B[Sale recorded] --> M
  C[Order cancelled or returned] --> M
  D[Count fixed] --> M
  M -->|database trigger| S[Count in the shop]
```

| When | Do this |
| --- | --- |
| A delivery comes in with a bill | **Suppliers → New purchase** (section 7). It counts the goods too |
| Goods come without a bill | **Stock → Stock without a bill**: product, units, and if known cost, expiry and batch number |
| A product is sold | Nothing. Recording the sale takes it out of stock |
| The number is wrong | **Fix the count**: type how many are on the shelf, and why |
| Checking everything | **Count the shelf**: type the numbers in one list; empty lines are left alone |
| Someone asks what happened | **Stock → See every change**, with who did it and when |

- Every change is one movement. Nothing else may write a count: see the comment in [stock.js](../src/services/stock.js).
- The older website lowers the count without a movement. The next change here first adds one called "Matched to the count shown in the shop".
- Units left in each batch are worked out, earliest expiry first. Pick the batch that expires first when packing.

## 6. Recording a sale and handling the order

```mermaid
stateDiagram-v2
  [*] --> New: older website, or New sale that waits for the customer
  [*] --> Confirmed: New sale
  New --> Confirmed
  Confirmed --> Sent
  Sent --> Delivered
  Confirmed --> Cancelled: stock goes back
  Sent --> Returned: stock goes back, unless damaged
  Delivered --> Returned: everything came back
```

1. **New sale**: pick the products, type the name and number, say whether it is paid, save. The page keeps what was typed if you leave it,
   for example to look something up in WhatsApp. From a call request, **Record a sale** fills in the name and number. For someone who
   ordered before, typing the name or the number finds the other one, with the last address. The list is made from the orders themselves.
   **How did they order?** stores Website, WhatsApp, Phone or In person with the order. An order from WhatsApp opens this page filled in, and can be saved as
   New until the customer presses **Confirm Order** in the chat.
2. The order page always shows the next step as its main button, and **Tell the customer** opens WhatsApp with the message typed in, or
   sends it at once when WhatsApp is set up and the customer has written there.
3. If the stock could not be changed, the order says so and offers **Take from stock**. Pressing it twice, or two people
   pressing it at the same moment, takes the units once: each movement of an order has a number of its own, and the database refuses the second.
4. Orders from the older website have lowered the stock there already. They show a note and nothing is taken again.
5. The tracking number is stored in `orders.delivery_code`. "Sent" is `Shipped` in the database, "New" is `Pending`.
6. The first time staff open the invoice, company details and items are stored with it. They change only with **Update the bill**, and not at all
   once a return invoice belongs to it.
7. **An advance or a part payment** is added under Payment on the order. **Bill for an advance** asks for the money, with a UPI code to scan
   when Settings has a UPI ID.
8. **Products came back** on the order: choose how many of each, and whether they can be sold again. The return gets an invoice of its own, numbered
   `CN/26-27/00001` and up. The invoice of the order stays as it is. All of them are in **Orders → Returns**.

## 7. Suppliers and purchases

1. **Suppliers → New purchase**. Choosing a known supplier fills in the products, costs, GST and HSN codes of their last bill. Type how many came.
   A product without a quantity is left out.
2. Saving does three things: the goods are counted into stock with batch and expiry, the bill is an expense, and what is not paid yet is owed.
3. The cost of a product becomes what one unit really cost: with a share of the delivery charge, spread over free units, and without GST when
   Settings has a GST number.
4. **Paid** writes down a payment. **Send goods back** takes them out of stock and lowers what is owed.
5. A purchase is not edited. Remove it, which takes the goods out of stock again, and type it once more. Its payments stay with the supplier.
6. In **Accounts → Profit** goods lower the profit when they are sold, not when they are bought. **Expenses** shows the bills themselves.

## 8. Extra screens

Settings → **Extra screens** turns each one on or off for all staff. Off means: not in the menu, and its address opens a note instead.
Its data stays. The choice is stored in `site_settings` under `admin_features`; the list is in [features.js](../src/config/features.js).

**Prescriptions**, once switched on: open one, answer in the discussion, or choose medicines with quantities and a note, then **Complete
Referral**. It replaces the medicine list, sets the status to `referred` and notifies the customer. Customers cannot upload new ones.

## 9. Closing the website for a while

1. Settings → **Close the website**, then type the admin code (`CLOSE_CODE` in `OpenClosedCard.jsx`). Public pages show "We'll be back soon!". Staff can still sign in.
2. **Open the website** in the same place ends it. No code is needed.
3. The setting is shared, so it closes **the original site as well**.

## 10. Changing the code

1. `npm install`, then `npm run dev`. You are working on live data: use a test product for saves.
2. Follow [ARCHITECTURE.md](ARCHITECTURE.md): database calls go in `src/services`, screens in `src/features`.
3. `npm run lint` and `npm run build` must pass.
4. Run `npm run docs:maps` if you added, renamed or moved files.
   After a change in `server/whatsapp`, or in a file of `src` that it uses, run `npm run build:whatsapp` and deploy the function again.
5. Deploy as in [HOSTING.md](HOSTING.md).
