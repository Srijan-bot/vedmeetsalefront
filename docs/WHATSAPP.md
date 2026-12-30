# Orders on WhatsApp

Customers order in a WhatsApp chat, with or without the website. The order appears in the admin under **Orders**, staff record it with
**New sale**, and the customer confirms or cancels with a button.

Until it is set up and switched on, nothing changes: the site and the admin work as before.

## How an order runs

```mermaid
flowchart LR
  A[Website cart, sent on WhatsApp] --> S[WhatsApp server]
  B[Chat: the shop asks the questions] --> S
  S --> C[Orders: To check]
  C -->|New sale| D[Order, status New]
  D -->|Send the order summary| E[Customer: Confirm Order or Cancel Order]
  E -->|Confirm| F[Status Confirmed]
  E -->|Cancel| G[Status Cancelled, stock goes back]
```

1. **The order arrives.** A cart sent from the website is read by itself: products, quantities, name, phone and address. A customer who writes a start
   word such as "order" is asked your questions one after the other. JPG, PNG and PDF files up to 10 MB are kept with the order.
2. **Staff check it.** It stands on top of **Orders** with the mark **To check** and where it came from: Website, WhatsApp or Phone. Open it to see the
   customer, products, prescription and chat. No order exists yet and no stock has moved.
3. **Record the sale** opens **New sale** with everything filled in. Change products, prices, discount or delivery there. Choose
   **Ask the customer to confirm** to save it as New. Stock goes out as with every sale.
4. **Send the order summary** on the order page sends the final products, prices, delivery charge and total with the two buttons.
5. **The customer answers.** Confirm sets the order to Confirmed. Cancel sets it to Cancelled and puts the stock back. The bell tells the staff, and the
   customer gets a message. If the order was changed after the summary went out, the old buttons no longer work and the customer is told so.

After that, **Mark as sent**, **Mark as delivered**, **Cancel order** and payments send their message by themselves when you switch that on.
**Tell the customer** sends one by hand. It opens WhatsApp as before when the customer never wrote to the number, or while this is switched off.

A chat that needs a person appears as **Question**. While someone from the team answers, the automatic questions wait for 12 hours. An order that a
customer leaves unfinished for three days is closed, and they are told how to start again.

When two people record the same WhatsApp order, the first sale is kept and the second person is shown it. If the customer cancels while you are typing the
sale, you are asked before it is saved.

## What you can change yourself

Admin → **Settings → Open WhatsApp settings**. Only admins can open it.

| Part | What it does |
| --- | --- |
| Connection | On or off, and a check of what is still missing |
| Answering customers | Who gets the automatic questions: everyone, or only people who write a start word. Start words, greeting |
| Questions | Add, change, remove, reorder, switch on or off. Each has a name, a question, an example, a type, and required or optional |
| Messages | The text of each message, and which ones go out by themselves |
| Approval by Meta | Sends your texts to Meta and shows which are approved |

## Set it up

Steps 1 to 6 need your own accounts. Never put a key or token in the code, in `.env`, in a `VITE_` variable or in a chat.

### 1. Choose the number

| | Same number as now | A second number |
| --- | --- | --- |
| Your team keeps using it in the WhatsApp Business app | Yes | No, only through the admin |
| How to connect | Through a Meta partner. Meta calls this "coexistence" | Directly with Meta |
| Fixed cost | The partner's fee. 360dialog: €49 a month | None |
| Good to know | Open the app on the phone at least every 13 days, or it disconnects | The number must not be active in any WhatsApp app |

360dialog passes on Meta's own format, so this server works with it as it is. Partners with their own format, such as Gupshup or MSG91, need extra code.
With a second number, also change `VITE_WHATSAPP_NUMBER` to it (see [VARIABLES.md](VARIABLES.md)) and build the site again.

### 2. Add the tables

1. Follow `ACCESS_RULES.md` first, if that is not done. The owner keeps it: it is not in the repository. The new tables rely on the staff roles, and
   prescriptions are medical data.
2. In Supabase open **SQL Editor**, paste all of [1-tables.sql](../supabase/whatsapp/1-tables.sql) and run it. It adds five tables and one private
   folder. It changes no existing table. If a step fails, nothing is kept.

[2-undo.sql](../supabase/whatsapp/2-undo.sql) removes them again, with all chats. Orders stay.

### 3. Put the server online

1. In Supabase open **Edge Functions → Deploy a new function → Via Editor**. Name it `whatsapp`.
2. Replace the text of `index.ts` with the whole of [supabase/functions/whatsapp/index.ts](../supabase/functions/whatsapp/index.ts). Press **Deploy function**.
3. Open the function's details and switch **off** "Verify JWT with legacy secret", then save. WhatsApp has no Supabase login; the function checks every
   caller itself.

Its address is `https://<project>.supabase.co/functions/v1/whatsapp`, with your project's own name.

### 4. Get the values

**Directly with Meta** ([developers.facebook.com](https://developers.facebook.com)):

1. Create an app of the type Business and add WhatsApp to it. Add the number, and verify it with the code Meta sends.
2. Fill in the app's icon, privacy policy address and data deletation address, then set the app to **Live**.
3. In Business Settings create a **system user**, give it the app and the WhatsApp account, and make a token with `whatsapp_business_messaging` and
   `whatsapp_business_management`. The token on the page "API Setup" stops after some hours, so do not use that one.

**Through 360dialog:** open an account, connect the number with the coexistence option, and create an API key.

### 5. Enter the secrets

In Supabase, **Edge Functions → Secrets**:

| Name | Directly with Meta | With 360dialog |
| --- | --- | --- |
| `WHATSAPP_TOKEN` | The system user's token | The API key |
| `WHATSAPP_VERIFY_TOKEN` | A long random word that you make up | The same |
| `WHATSAPP_PHONE_ID` | "Phone number ID" on the page API Setup | - |
| `WHATSAPP_BUSINESS_ID` | "WhatsApp Business Account ID" on the same page | - |
| `WHATSAPP_APP_SECRET` | App settings → Basic → App secret | - |
| `WHATSAPP_API_URL` | - | `https://waba-v2.360dialog.io` |
| `WHATSAPP_KEY_HEADER` | - | `D360-API-KEY` |

### 6. Tell WhatsApp where to deliver

- **Meta:** in the app, **WhatsApp → Configuration**, enter the function's address and the verify token, then subscribe to `messages`.
- **360dialog:** enter the function's address as webhook, with `?key=` and your verify token behind it. A new API key removes this address: enter it again.

### 7. Switch it on

1. Admin → Settings → Open WhatsApp settings → **Check the connection**. It names what is missing.
2. Press **Receive messages from this number**. A second number asks for a PIN of 6 digits here: choose one and write it down.
3. Read the questions and texts, then press **Send texts for approval**. Meta can take a day. Without approval, messages only reach customers who wrote in
   the last 24 hours.
4. Switch on **Take orders on WhatsApp**.
5. Try it from another phone with a test product: send a cart, record it, send the summary, press Confirm. Do it again and press Cancel. Check that the
   stock is back.

Switching it off again is enough to stop everything.

## Rules to know before you start

This is a summary from 29 December 2026, not legal advice.

- **Medicines.** [WhatsApp's policy](https://whatsappbusiness.com/policy/) bans the sale of medicines, with an exception for over-the-counter medicines in some
  countries, India among them. There is no exception for prescription medicines, and Ayurvedic medicines are not named. Meta can block a number for
  good. Ask Meta or the partner in writing before you connect the number your business depends on.
- **Permission.** Customers must have agreed before you write to them first. This server only writes by itself to people who wrote to you. A customer who
  sends STOP gets no more messages, until they send START.
- **Prescriptions** are medical data. The law asks for the patient's consent, a privacy policy and a contact for complaints. Some Ayurvedic
  products (Schedule E(1)) may only be sold online against a prescription. Ask your lawyer or pharmacist.

## What it costs

| | |
| --- | --- |
| Supabase | Within the free plan for a small shop |
| Messages from customers | Free |
| Your answers within 24 hours | 1,000 a month free for each number, then about ₹0.115 each, plus GST |
| Approved texts after 24 hours | About ₹0.115 each, plus GST |

Prices change: see [Meta's price page](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing). A new business can write first to
250 people a day.

## When something is wrong

| What you see | What to do |
| --- | --- |
| "This is not set up yet" | Step 2 is missing |
| The WhatsApp server cannot be reached | Step 3: the name must be `whatsapp`, and the JWT check must be off |
| Connected, but no orders arrive | Step 6. Then press **Receive messages from this number** once more |
| A message in the chat says "not delivered", with a reason | The reason comes from WhatsApp. The order itself was saved |
| "The customer last wrote more than 24 hours ago" | Send one of the approved messages, or call |
| Anything else | Supabase → Edge Functions → whatsapp → **Logs** |

## For developers

| Part | Where |
| --- | --- |
| Server | `server/whatsapp`. `index.js` receives, `inbox.js` decides, `chat.js` asks the questions, `orders.js` confirms and cancels, `staff.js` answers the admin |
| Rules used by server and admin | `src/lib/whatsapp*.js`, `src/lib/orderSource.js` |
| Admin | `src/features/admin/orders/whatsapp`, `src/features/admin/settings/whatsapp`, `src/services/whatsapp.js` |
| Tables | `supabase/whatsapp` |

- `npm run build:whatsapp` writes `supabase/functions/whatsapp/index.ts`. Never edit that file. Deploy it again after every change in `server/whatsapp`, or in
  the files of `src` that it uses: `stock.js`, `orders.js` and `contact.js` among them.
- A request is not a row of `orders`. Its id becomes the order's id, so recording it twice cannot make two orders.
- WhatsApp may deliver a message more than once. Its id is the key of `whatsapp_messages`, so it is handled once.
- When something fails half-way, the server answers with an error and WhatsApp sends the message again. Each step in `inbox.js` is safe to repeat.
- A message that could not be sent never undoes the change that caused it.
