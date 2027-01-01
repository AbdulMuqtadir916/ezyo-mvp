# 11. Item fields (design)

The design for [issue 108](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/108). **Proposed, nothing is built yet.** It builds on the [Catalogue portal](10-catalogue-portal.md). The reasons are in [ADR-029](decisions/ADR-029-item-fields-in-rows.md). Each pull request that builds a part also updates documents 02, 04, 05, 06 and 09.

## In short

```mermaid
flowchart LR
  A["Super Admin adds a field<br/>item_field"] --> B["Ezyo's item<br/>list_item.field_values"]
  A --> D
  B -->|"shop chooses it"| C["Needs a price<br/>waiting_item.field_values"]
  C -->|price filled in| D["Shop's product<br/>product_field_value"]
  B -->|has an MRP| D
  D -->|"only fields shown to customers"| E[Customers]
```

## To decide

Approving this design means yes to each suggestion, unless the review says otherwise.

| # | Question | Suggestion |
|---|---|---|
| 1 | Where are the values of a product? | One row per value in their own table. Customers read `product_details` directly, so a private value in there would reach them |
| 2 | An item from Ezyo's list has no value for a mandatory field. Can a shop still add it? | Yes, and it shows "Details missing". Otherwise one new mandatory field stops a new shop from filling in its prices. What a seller adds in the form is refused |
| 3 | What type is the GST rate? | Pick from a list, so nobody types 81 instead of 18. The type can never change later |
| 4 | Which GST rates are in the list? | 0%, 5%, 18% and 40%, **to be checked by someone qualified**. A Super Admin can add others |
| 5 | Can GST rate and HSN code be archived? | No. GST billing needs them, and they can stay optional |
| 6 | Do GST rate and HSN code start as mandatory, or visible to customers? | Neither. They start optional and private |
| 7 | Can the choices of a list change? | New ones can be added. One that an item uses cannot be removed |

## Tables

### New

| Table | Key columns | Notes |
|---|---|---|
| item_field | id, code?, name, help_text?, field_type (text/number/choice/yes_no/date), choices[], for_all_shops, is_mandatory, show_to_customers, sort_order, archived_at? | `code` is only for Ezyo's standard fields: `gst_rate` and `hsn_code`. `choices` is only for `choice`, and then has at least one |
| item_field_category | field_id, shop_category_id | The kinds of shops a field is for, when `for_all_shops` is off. A foreign key stops deleting a kind of shop that a field names |
| product_field_value | product_id, field_id, value (JSON) | One row per filled-in field. Primary key (product_id, field_id). Goes away with the product's details, as sizes do |

### Changed

| Table | New column | Notes |
|---|---|---|
| list_item | field_values (JSON) | `{"<field id>": value}`. Only Super Admins read this table, and `list_for_shop` leaves the column out |
| waiting_item | field_values (JSON) | The copy, until the item has a price |

Two active fields cannot have the same name, ignoring capitals, when they can appear in the same form.

### What a value looks like

| Type | Stored as | The server refuses |
|---|---|---|
| Text | `"Glass bottle"` | More than 500 characters |
| Number | `12.5` | Text, or more than 3 decimals |
| Pick from a list | `"18%"` | Anything that is not one of the choices |
| Yes/no | `true` or `false` | Anything else. Not answered is not the same as no |
| Date | `"2027-01-31"` | A date that does not exist |
| HSN code (text) | `"0207"` | Anything but 4, 6 or 8 digits. It is text, or the 0 at the start would be lost |

An empty value is no row, and no key in the JSON.

## Changing or removing a field

| Change | Allowed |
|---|---|
| Name, help text, order, optional or mandatory | Always |
| Show to customers | Yes. Turning it on asks first, because customers then see what sellers filled in so far |
| Kinds of shops | Yes. When one is taken out, its values are kept but no longer shown. GST rate and HSN code stay for all shops |
| Choices | Add and reorder. Removing one only when no item uses it |
| Type | Never |
| Archive and restore | Yes, except GST rate and HSN code. The values stay, and come back with it |
| Delete | Only a field without any value: in a product, a waiting item or Ezyo's list. Never GST rate or HSN code |

Saving an item takes a share lock on the fields it fills in, and removing a field or a choice takes the full lock. So a value cannot arrive for a field that is being deleted.

## Saving an item

`add_product` and `edit_product` get one more argument, `field_values`. They save it in the same transaction as the item, through one function, `private.save_field_values`.

1. The fields that count are the active ones for the shop's own kind. The database looks that up, and the browser cannot choose it.
2. A key that is sent replaces the value, and `null` empties it. A key that is not sent keeps what is saved.
3. Values for a field that was archived, deleted or taken away from this kind of shop in the meantime are ignored. The saved ones stay.
4. Every value is checked against its type.
5. A mandatory field that is still empty is refused with its name, such as "Fill in GST rate.". The answer also has the id of the field, so that the form can mark it.

| What happens | Mandatory fields are checked |
|---|---|
| Add item, Edit item, a category that becomes a product | Yes |
| Choosing items from Ezyo's list, filling in a price | No: the item shows "Details missing" |
| Stock, hiding, moving, reordering, correcting a price | No |

**"Details missing" is worked out, not stored,** like `child_kind`. So it is right at once when a field becomes mandatory, is archived, or the shop changes its kind. It never takes an item off sale.

## Who can read and change what

| | Fields | Values of products | Values in Ezyo's list |
|---|---|---|---|
| Super Admin | Read and change all | Read | Read and change |
| People with `catalogue.edit` | Read all | Read and change in their shop | Through the copy only |
| People with only `stock.edit` | Read all | Read in their shop | No |
| Customers, also without signing in | Only active fields that are shown to customers | Only of those fields, for products they can see and the shop's own kind | No |

- The access rules of `product_field_value` and `item_field` enforce this row by row, so the API cannot return a private value or the name of a private field.
- As in [ADR-019](decisions/ADR-019-rules-in-database-functions.md), the app cannot write to these tables directly.
- Changes to fields and values are written to the activity log, with the name of the field.

## Functions

| Function | Who |
|---|---|
| `add_item_field(field, new_id?)`, `edit_item_field(field_id, field)` | Super Admin |
| `reorder_item_fields(field_ids)` | Super Admin |
| `archive_item_field(field_id, archived)`, `delete_item_field(field_id)` | Super Admin |
| `add_product`, `edit_product`: with `field_values` | `catalogue.edit`, as today |
| `add_list_item`, `edit_list_node`: `field_values` inside `details`. What is left out stays | Super Admin, as today |
| `fill_shop`, `price_waiting_item`: copy the values, same arguments as today | As today |
| `list_for_shop`: leaves out `field_values`. Today it sends every column of `list_item`, so the migration that adds the column also changes this function | As today |
| `details_missing(catalog_node)`: read like a column | Only for people of the shop and Super Admins. Empty for anyone else |

## Screens

All are built from the components in [09-design-system.md](09-design-system.md), for 390px first, with loading, empty and error states.

| Screen | What is new |
|---|---|
| Admin, Catalogue › **Fields** | Next to Shop categories and Items. The list with type, kinds of shops, "Mandatory" and "Shown to customers", drag to reorder, and the archived ones below. GST rate and HSN code are marked "Standard" |
| Admin, add or edit a field | Name, type, choices, help text, kinds of shops, and the two switches. The type is locked after saving |
| Admin, an item of Ezyo's list | The fields for that kind of shop, all optional here |
| Seller, Add item and Edit item | A "More details" part with the fields in their order and the help text below each. Mandatory ones are marked. A category has none. "Make a copy" copies the values too |
| Seller, Products | "Details missing" on the item, and a line at the top with how many there are, which opens them |
| Customer, product page | A "Details" list with the filled-in fields that are shown to customers. Nothing when there are none |

## GST rate and HSN code

- The migration adds both, without a value for any item. It changes no price, fee, total or order.
- Ezyo does not guess values. Someone qualified checks the rates and codes before a Super Admin fills them into Ezyo's items.
- Later GST billing finds them by `code`, so renaming them is safe. Each choice of the GST rate has to be a number followed by %.
- An order line does not keep a copy of these values yet. GST billing has to add that, because a rate can change after an order.

## Migrations

New files only, and no data is removed. `add_product` and `edit_product` are dropped and made again in one transaction, because a second version beside the old one would confuse the API. The live app does not send `field_values`, and keeps working as long as no field is mandatory. **So no field is made mandatory before the seller's forms are live.** An app that is still open from before then gets the message with the name of the field, and needs a reload.

They reach the database as abdul decides for each pull request: after the approval and before the merge.

## Pull requests

| # | What | Done when |
|---|---|---|
| 1 | The fields: tables, access rules, GST rate and HSN code, and the Fields screen. The switch "Mandatory" comes in part 2 | A Super Admin adds a field of each type without code |
| 2 | Values of products: saving, the seller's forms, "Details missing", and what customers see | The server refuses a missing mandatory field or a wrong type, and a private field never reaches a customer |
| 3 | Values in Ezyo's list, and copying them to shops | A value of a ready-made item arrives in the shop, with and without an MRP |

The database tests cover who may change fields, each type, mandatory fields on a new and an old item, archive and restore, a field of another kind of shop, a deleted field or choice that is used, what customers can read with and without signing in, that `list_for_shop` does not return the values, and copying.
