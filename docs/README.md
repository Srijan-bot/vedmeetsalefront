# Project documents

| Document | What it answers |
| --- | --- |
| [PRD.md](PRD.md) | What the product does, for whom, and what is left out |
| [SITEMAP.md](SITEMAP.md) | Every page, who can open it, what it shows and what it saves |
| [WORKFLOWS.md](WORKFLOWS.md) | How ordering, products, stock, offers, prescriptions and staff access work, step by step |
| [WHATSAPP.md](WHATSAPP.md) | Orders on WhatsApp: how they run, setting it up, costs and rules |
| [ARCHITECTURE.md](ARCHITECTURE.md) | How the code is organised and where to change things |
| [VARIABLES.md](VARIABLES.md) | Environment variables, saved settings, roles, statuses and important constants |

| [FUNCTION_MAP.md](FUNCTION_MAP.md) | Every function, its file and purpose (generated) |
| [CROSS_FILE_MAP.md](CROSS_FILE_MAP.md) | Which files depend on which, and who uses each table (generated) |
| [HOSTING.md](HOSTING.md) | Hosting this site separately, going live, going back |
| [CHANGES_FROM_ORIGINAL.md](CHANGES_FROM_ORIGINAL.md) | What differs from the original site, and how it was compared |

`DATABASE.md`, `ACCESS_RULES.md`, `KNOWN_ISSUES.md` and `supabase/access-rules` are on the owner's computer only.

## Glossary

| Term | Meaning |
| --- | --- |
| Storefront | The public shop pages |
| Product | What customers see. It has one or more variants |
| Variant | One sellable size or pack, with its own SKU, price and stock |
| Concern | A health need, such as Immunity, used to filter products |
| Offer | A discount percentage on variants, shown on their products |
| Bundle | A set of variants sold at one price. Created in admin; not shown on the storefront |
| Stock arrived | Receiving purchased stock, as a batch |
| Batch | One purchase of a variant, with its cost and expiry date |
| Movement | One change in stock: a delivery, sale, return, count or correction |
| Lead | "Call request" on screen: a visitor's name and phone number, followed up by an admin |
| Request | An order or question that arrived on WhatsApp and is not recorded as a sale yet. "To check" on screen |
| Referral | The medicines staff choose in answer to a customer's prescription |
| Snapshot | The company and item details stored with an invoice when it is first opened |
| Maintenance mode | "Close the website" on screen: public pages show a notice, the admin stays open |
| Extra screens | Admin screens that are off until an admin turns them on in Settings |
