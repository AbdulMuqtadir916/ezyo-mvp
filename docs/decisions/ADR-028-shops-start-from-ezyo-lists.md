# ADR-028: Shops start from Ezyo's ready-made lists

- **Status:** Proposed
- **Date:** 2026-12-31
- **Decider:** abdul

## Context

Every shop types in every product today ([ADR-014](ADR-014-no-csv-import.md)). Adding a shop has to be quick, and most meat shops sell the same things ([issue 95](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/95)). Prices differ per shop, and the database refuses a product without one.

## Decision

Ezyo keeps one list of categories and items for each kind of shop. Super Admins run it in the Catalogue tab of `/admin`. A new shop starts with the whole list selected and takes out what it does not sell.

1. **The lists have their own tables**, not rows without a shop in `catalog_node`.
2. **A shop gets a copy.** It remembers which Ezyo item each product came from, and later changes to the list do not reach it.
3. **An item without a price waits outside the catalogue**, in `waiting_item`. It becomes a normal product when its price is filled in.
4. **Shops still get no file import of their own.** That part of ADR-014 stays.

The tables, functions and access rules are in [10-catalogue-portal.md](../10-catalogue-portal.md).

## Alternatives

- **Lists inside `catalog_node`, with an empty `shop_id`.** One table less, but every policy, search and customer screen would have to leave those rows out, and one that forgets shows them to customers.
- **Shops point to Ezyo's item instead of copying it.** A change by Ezyo would then change what a shop sells, and a shop could not rename or move anything.
- **Products without a price in `catalog_node`.** The seller would see them in the tree at once. But the price would have to become optional in three tables, and the shop page, search, cart and order functions would each have to check for it.

## Consequences

- Customers cannot see or order an item without a price, because it is not in the tables they read. The rules for prices stay as strict as they are.
- The seller finds waiting items on their own screen, not in the product tree, until they have a price.
- The list has its own functions for adding and moving. They share the check of R1 to R3 with the shop's functions, so the two cannot disagree.
- A mistake in a list, such as a wrong name, has to be corrected in each shop that copied it.
