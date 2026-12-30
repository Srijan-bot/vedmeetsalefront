# Changes from the original site

Every screen was rewritten. Text and saved data were kept, except for the points below. The public pages were then redesigned.

## Redesign of the public pages (28 December 2026)

The colours are the same sage green, saffron and cream. The comparison table further down was made before the redesign.

- **Look:** new fonts (Yrsa for headings, Hind for text), larger text and buttons, one page width, one style of card and form.
- **Header and footer:** search and the cart are always in view. Links for each health need come from the categories.
- **Home:** real products in the hero, shop by health need, all medicines, three steps to order, brands. The hero title and subtitle now come
  from Admin → Settings. The hero picture there is not used: the saved one is only 362 × 139 pixels.
- **Shop:** filters are part of the page address, show how many products match, and can be shared or undone with the back button.
- **Product:** details are listed one below the other instead of in tabs, and empty parts are left out.
- **Archived products** (19 of 26) no longer appear in the shop, search or recommendations. Their direct links still work.
- **Contact:** shows the company details from Settings. The form opens WhatsApp with the message typed in. It used to send nothing.
- **About:** the stock photo of a stranger shown as the founder is removed. The text is unchanged.
- **Page not found**, the pause notice, login, account and order tracking follow the same style. What they save is unchanged.

## Cart (29 December 2026)

- Shoppers put several products in a cart, give their name, phone number and address on the website, and send everything as one WhatsApp message.
  Before, each button ordered one product and the shopper had to type the address in the chat.
- **Send a prescription:** a page that opens WhatsApp with the name and address typed; the shopper adds the photo in the chat. It replaces the
  upload that was switched off.
- The cart and the delivery details stay in the shopper's browser. Nothing is saved in the database, and there is still no online payment.

## Orders on WhatsApp (29 December 2026)

Off until it is set up: see [WHATSAPP.md](WHATSAPP.md).

- Orders and prescriptions sent on WhatsApp appear in the admin's order list. Customers can also order in the chat without the website.
- Staff record them with **New sale**. The customer confirms or cancels with a button, and the order and stock follow.
- Questions, texts and which messages go out by themselves are set in the admin.
- Every order shows where it came from: Website, WhatsApp, Phone or In person.
- **Fixed:** saving the same sale twice at the same moment took its products out of stock twice.

## Hindi, dark theme and no phone number (30 December 2026)

- **Hindi or English:** the first visit asks, the browser and the customer's login remember it. The search finds medicines by their Hindi names too.
- **Light and dark:** follows the device until somebody picks one. The admin has it as well. Switching fades from one to the other.
- **Phone number:** the shop's number and the call buttons are gone from every page and from new invoices. The WhatsApp buttons stay.

## Extra screens (30 December 2026)

- **Doctors, Appointments and Prescriptions** each have their own switch under Settings → Extra screens. They used to share one, and start as that one was set.

## Redesign of the admin (28 December 2026)

A copy from before this redesign is in `backups/before-admin-redesign-2026-12-28.zip`.

- **One admin** instead of an admin and a separate inventory area, in the style of the public pages. It also works on a phone.
- **New:** recording a sale, which takes the products out of stock; Delivered, Cancelled, Returned and Paid for orders, where cancelling
  puts the stock back; WhatsApp messages for each step; a home page that lists what needs doing; counting the whole shelf in one list;
  a sales report made from real orders.
- **Stock** is changed in one way only. Deliveries are no longer counted twice, and a save that fails half way can be repeated.
- **Joined:** the six product tabs are one page; categories, concerns and brands are one page; offers are set per product.
- **Switched off, can be turned on in Settings:** see "Extra screens" in the [sitemap](SITEMAP.md).
- **Removed:** "Delete All Products & Inventory"; deleting products (hide them instead); settings that did nothing; the inventory
  dashboard; the "purchases and sales" and "low stock" reports, replaced by the sales report and the stock page.
- **AI drafts** no longer write ingredients, use or features.
- **Invoices** no longer print a sample GST number or a made-up HSN code.
- **Roles** are checked for every page, not only for the links in the menu.

## Bills, accounts, suppliers and speed (28 December 2026)

Copies from before are in `backups/before-bills-accounts-2026-12-28.zip` and `backups/before-suppliers-purchases-2026-12-28.zip`.

- **AI drafts** work again. The model they used was overloaded, so a lighter one is asked first and others follow if it fails.
- **Bills:** full GST invoice with HSN, CGST/SGST or IGST, amount in words, bank details and a UPI code; a bill for an advance; part payments.
  An invoice saved twice used to change its number. It no longer does.
- **Returns** have a tab under Orders and an invoice of their own.
- **Customers** are found by name or number in a new sale, and have a list.
- **Suppliers:** purchase invoices with SKU, batch and expiry, what is owed and by when, goods sent back, statements.
- **Accounts** are always on: profit, expenses, money in and out, customers who owe, GST.
- **Stock:** what to order again, and a register for a period.
- **Loading:** the first visit downloads about 157 KB (compressed) of code. Before, most of the site came at once.

The comparison below was made before all of this.
## How it was compared

The original and this version were built side by side and run against an offline copy of the public catalogue with made-up
customers and orders. No test ever wrote to the live database.

| Check | Result |
| --- | --- |
| 82 screens, as visitor, customer, admin, SEO writer, doctor and agent | Same text, fields and links, apart from the changes below |
| Public pages at phone width | Same, apart from the changes below |
| 71 save and action scenarios | 65 save exactly the same data. The other 6 are explained below |
| Screenshots of 37 screens | Main public pages match; the staff screens differ only in small layout details |

The 6 scenarios that differ: creating a blog, editing a blog and updating an appointment did not work in the original and now do.
Three product saves store a weight as "26 g" instead of "26  g" (one space instead of two).

**Not tested:** signing in with a real account on the live database, live chat between two people, and printing on paper.

## Fixed

**Did not work or crashed before**

- Blog **Publish** and **Update Article** buttons
- Appointment **Mark Completed** and **Cancel**
- Shop cards for products without a discounted price; the "Churna" filter
- Leads without a name or phone; prescription answers for products without a photo
- Setting the distance by hand in the shipping estimate
- **Export Ledger** in Accounting

**Showed wrong information**

- The shop hid products above ₹10,000
- "105 undefined" in sizes, "100 gg" in weights, and ids instead of category names in the stock chart
- 0% GST shown and saved as 18% in Stock List; batches without an expiry date shown as expired
- The packaging bar on orders was always 60%; it is removed
- "Wedmeet" on the maintenance page

**Failed silently**

- Failed deletes, status changes, tag saves and pausing now show a message
- "Could not load" messages on reports, prescriptions and products

## Changed on purpose

- Sidebar **Reports** opens the inventory reports. It used to lead to a page that does not exist.
- **Buy Again** on the customer's order did nothing and is removed. **View Product** stays.
- Dead controls removed: the search box on the inventory dashboard and **Reorder** in reports.
- The address list shows only the signed-in person's addresses.
- **Cancel** while editing shipping rates or boxes discards the changes.
- Receiving stock without a batch number creates one. An empty expiry date is stored as empty.
- The product form shows "Product not found." for a wrong address and gives the reason when a save fails.
- New variants start with g and cm as units.
- Fields an SEO writer may not change are also locked for the keyboard.
- Labels, keyboard use and touch targets were improved.

## Left out of the code

Online payment, public offers, public blog, consultation booking, customer prescription upload, social links, the old
`/legacy` pages, and database functions no screen used.
