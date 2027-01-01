# ADR-029: Item fields are data, and their values are rows

- **Status:** Proposed
- **Date:** 2027-01-01
- **Decider:** abdul

## Context

The fields of an item are fixed in the code, so a new one such as GST needs a developer. Super Admins should add fields themselves ([issue 108](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/108)). Some fields are only for the shop and Ezyo, and customers may never get those, also not from the API. Customers read the product tables directly, and the access rules there work per row, not per column.

## Decision

1. **A field is a row in `item_field`.** Its type never changes after it is made.
2. **Each value of a shop's product is a row in `product_field_value`,** so an access rule can leave out the private ones.
3. **Ezyo's items and waiting items keep their values in one JSON column,** because customers can never read those tables and the values are only copied.
4. **"Details missing" is worked out when it is read,** not stored.
5. **Name, photo, price, unit, sizes and weight stay real columns,** because ordering depends on them.

The tables, functions and access rules are in [11-item-fields.md](../11-item-fields.md).

## Alternatives

- **One JSON column in `product_details`.** Fewer rows, but customers would receive private values with every product. Hiding them needs a separate read function for every customer screen, and one that forgets it leaks them.
- **A new column for each field.** The strictest types, but every field needs a migration and code, which is what the issue wants to end.
- **A column per type in the value table (text, number, date).** The database could check the type itself, but every read and write has to choose the right column. One function that checks the value is simpler.

## Consequences

- A new field needs no migration and no release.
- The database does not know the type of a value by itself. All writing goes through functions that check it, and the app cannot write to the table.
- The seller's and the customer's product pages read one more table.
- Filtering products by a field is possible but not built.
