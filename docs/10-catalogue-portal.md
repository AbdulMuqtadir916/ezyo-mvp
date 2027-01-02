# 10. Catalogue portal (design)

The design for [issue 95](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/95), approved by abdul on 31 Dec 2026. **All three parts are built: the kinds of shops, Ezyo's lists with the meat list as drafts, and choosing items with "Needs a price".** The reasons are in [ADR-028](decisions/ADR-028-shops-start-from-ezyo-lists.md). Each pull request that builds a part moves it into documents 02, 04, 05, 06 and 09.

## In short

```mermaid
flowchart LR
  A["Super Admin builds the list<br/>list_node, list_item"] -->|publish| B["Shop chooses items<br/>all selected at the start"]
  B -->|"has an MRP"| D["Shop's catalogue<br/>catalog_node, product_details"]
  B -->|no price yet| C["Needs a price<br/>waiting_item"]
  C -->|price filled in| D
  D --> E[Customers]
```

## Decided with the approval

Each is a choice that the issue leaves open.

| # | Choice | Decision |
|---|---|---|
| 1 | Where an item without a price is | In its own table, outside the shop's catalogue, so customers can never get it |
| 2 | An item with sizes has one price box | The price counts for all its sizes. The seller changes single sizes afterwards in Edit item |
| 3 | Coming back to the list later | What the shop has is marked "In your shop". The rest starts **not** selected, or items that were taken out before would come in by accident |
| 4 | Picture of an item without a photo | The nearest category above it that has a photo, then the picture of the kind of shop |
| 5 | The meat list | It is loaded as drafts. A Super Admin publishes it after it was checked with a real shop |
| 6 | Turning an item into a category in Ezyo's list (R5, R6) | Left out: remove it and add a category. Shops keep "Mark as category" |
| 7 | Beef (buffalo) | It stays a draft until it was checked with the shops, so no shop gets it selected. Publishing works per category, so this needs nothing extra |
| 8 | Tiles on Home | All kinds of shops that are shown, in the order of the portal. Fruits, Dairy, Food and General become kinds of shops too, so that Home does not lose them |
| 9 | How migrations reach the database with real customers | See [Migrations](#migrations) |

## Tables

### Changed

| Table | New columns | Notes |
|---|---|---|
| shop_category | image_url?, sort_order, is_hidden, find_words[] | `image_url` is a path in `ezyo/`, see [Photos](#photos). `find_words` are explained in [Kinds of shops](#kinds-of-shops). The unused `icon` stays |
| catalog_node | from_list_node_id? | The Ezyo category or item this was copied from. Empty for what sellers add. Unique per shop. No foreign key, so it outlives the list item, and a second copy is still recognised |

### New

| Table | Key columns | Notes |
|---|---|---|
| list_node | id, shop_category_id, parent_id?, node_type (category/product), name, image_urls[], sort_order, depth, published_at? | Ezyo's tree for one kind of shop, shaped like `catalog_node`. A parent is always in the same list. `published_at` is only for items, and empty means draft |
| list_item | node_id, shop_category_id, brand?, unit, variant_mode (none/size/weight), mrp?, barcode?, size_template_id?, sizes[], min_qty?, max_qty?, step? | 1:1 with an item in `list_node`. Holds no selling price. Sizes come from one of Ezyo's own size lists. For weight, `unit` is kg or litre |
| waiting_item | id, shop_id, from_list_node_id, path (JSON), name, image_urls[], brand?, unit, variant_mode, size_template_id?, sizes[], min_qty?, max_qty?, step?, sort_order, created_at | An item that a shop chose and that needs a price. A full copy, so changing Ezyo's list does not change it. `path` holds the id, name and photo of each category above it |

Money is in paise, as everywhere. The database also checks:

- `list_item`: weight has smallest, largest and step, and nothing else has them. Sizes has a size list and at least one size from it. `mrp` and `barcode` are only for items sold as a single piece or pack.
- `barcode` is 8, 12, 13 or 14 digits, and unique within a kind of shop.
- `waiting_item`: one row per shop and Ezyo item.
- A kind of shop with shops or list items cannot be deleted, only hidden.
- **Ezyo's size lists:** a size cannot be removed while `size_variant`, `list_item` or `waiting_item` uses it, or saving a price would fail later. The trigger `keep_used_sizes` on `size_template` checks this. Deleting a size list that one of them uses is refused by the foreign keys.

| Access pattern | Index |
|---|---|
| Children in a list, ordered | list_node(shop_category_id, parent_id, sort_order) |
| Is this Ezyo item in the shop already | catalog_node(shop_id, from_list_node_id), waiting_item(shop_id, from_list_node_id), both unique |
| Items of a shop that need a price | waiting_item(shop_id, sort_order) |

## Rules R1 to R9 in the lists

| Rule | In Ezyo's list |
|---|---|
| R1, R2, R3, R4 | The same, with the same messages. The check in `private.why_not_here` is split, so that lists and shops use one function |
| R5, R6 | Not needed: a list has no "Mark as category". Remove the item and add a category |
| R7 | The same: a category with something in it cannot be removed |
| R8 | Draft and published take the place of hiding |
| R9 | The same: Move offers only valid places |

## Kinds of shops

- **Hidden** means that it is not offered for a new shop, and customers do not see it among the categories. `save_shop` refuses it for a new shop, or for a shop that changes to it. Shops already in it keep working, and customers still find them under "All" and in the search.
- **Customers get the pictures from the database.** `nearby_shops` also returns the id, picture and order of the kind of shop, and whether it is shown.
- **Home before it knows a place** shows every kind of shop that is shown. A new function `shown_shop_categories()` returns their id, name, picture, order and words. It works without a login and is added to the list in [06-security.md](06-security.md#without-signing-in). With a place, Home shows the kinds of the shops nearby, as it does today.

**What replaces the words in `category-image.ts`.** Today they do two jobs: they choose the picture, and they find what a customer taps on Home. The second job moves to `find_words`, which the Super Admin can change in the portal:

1. A tap on a kind of shop shows the shops of that kind nearby, by id.
2. When there are none, it shows shops that have a category with one of its words in the name, as `findShopsWith` does today. So "Dairy", with the words "dairy" and "milk", still finds a grocery shop with a Dairy category.
3. A kind of shop without words uses its own name.

| Kind of shop | Words that the migration fills in, the same as today's |
|---|---|
| Meat and fish | meat, chicken, fish, mutton |
| Bakery | bak, cake, sweet |
| Food | restaurant, food, tiffin |
| Dairy | dairy, milk |
| Fruits | fruit, vegetable |
| Grocery | grocer, kirana |
| General | general |

The migration adds the ones that are missing. Others, such as Clothing, start without words. A migration cannot upload files, so a Super Admin uploads the pictures once. Until a kind of shop has one, the old picture is used. `category-image.ts` with the old pictures goes away once every kind of shop has an uploaded one. Without it, Home would lose its pictures until then.

## Choosing items

1. The Super Admin gets to the screen after adding a shop, and the owner from My shop. While the shop has no products, a card there leads to it. Afterwards, "Add from Ezyo's list" stays on the Products screen while the list has something to add, for everyone with `catalogue.edit`. While every item still needs a price, that screen says so and leads to the prices.
2. Each category shows how many of its items are selected, such as "6 of 8". Categories open one at a time. A new shop is told at the top that everything is selected. What the shop has already shows a tick and "Already added" instead of a box.
3. The phone remembers only the ticks that were changed, not every item. For each item the nearest changed tick above it counts, or its own.
4. The first answer of `list_for_shop` has the time of the database, `as_of`. The phone sends it along when it opens more categories and when it saves. Items published after that time are neither shown nor added. The clock of the phone is never used.
5. In one transaction, with the shop's catalogue locked:
   - An item that the shop already has, in the catalogue or waiting, is skipped. So saving twice changes nothing.
   - An item with an MRP goes into the catalogue, with the MRP as its price.
   - Any other item becomes a `waiting_item`.

### Filling in a price

- "Needs a price" lists the waiting items by category, with a price box on each row and a button for each main category at the top. A row saves by itself, so nothing is lost when the seller stops halfway. Switching to another app does not save a half-typed price. The row shows the price that is saved, and it can be corrected there. My shop shows how many are left.
- Saving a price makes the product through the same code as `add_product`, and removes the waiting row. A second tap returns the product of the first.
- Its categories are found through `from_list_node_id`, also when the seller renamed or moved them. Missing ones are made then, so customers never see an empty category.
- If the seller changed a category so that a product no longer fits there (R1, R2 or R3), the product goes to the top level, which always takes one (R4), and the seller is told.
- "Don't sell" removes the waiting row, and "Don't sell any" those of a whole main category, after a question. The items can be chosen again later.

## Functions

As in [ADR-019](decisions/ADR-019-rules-in-database-functions.md), the app cannot write to these tables directly. Every function checks the permission first and answers 403.

| Function | Who |
|---|---|
| `add_list_category(shop_category_id, parent_id, name, image_url?, new_id?)` | Super Admin |
| `add_list_item(shop_category_id, parent_id, name, details, image_urls?, new_id?)` | Super Admin |
| `edit_list_node(node_id, name, image_urls?, details?)`: what is left out stays as it is | Super Admin |
| `move_list_node(node_id, new_parent_id)`, `list_move_targets(node_id)` | Super Admin |
| `reorder_list_level(shop_category_id, parent_id, node_ids)` | Super Admin |
| `delete_list_node(node_id)` | Super Admin |
| `publish_list(node_id, published)`: one item, or everything in a category | Super Admin |
| `list_categories(shop_category_id)`, `list_sizes()`: the categories of a list, and how long each list is, with the number of published items | Super Admin. Anyone else gets no rows |
| `list_for_shop(shop_id, parent_id, as_of?)`: published items only, with the number of items in each category, what the shop has, and `as_of` | `catalogue.edit` in that shop; Super Admin |
| `fill_shop(shop_id, start_with_all, changed_ticks, as_of)` | `catalogue.edit` in that shop; Super Admin |
| `price_waiting_item(id, price, replaces?)`: returns the saved price. To correct a price, send the one it replaces; `drop_waiting_items(shop_id, ids)` | `catalogue.edit` in that shop; Super Admin |

- `new_id` is the client key, as in `add_product`: pressing Enter twice adds one item.
- Super Admins do not have `catalogue.edit` in every shop today, and this does not change. Only the last four functions let them in.

**Shared code behind the permission check.** `private.add_node` and `private.lock_catalogue` both ask for `catalogue.edit`, so they would refuse a Super Admin. They are split:

| Private function | What it does | Used by |
|---|---|---|
| `lock_shop(shop_id)` | Locks the shop's catalogue, without asking who is calling | `lock_catalogue`, `fill_shop`, `price_waiting_item`, `drop_waiting_items` |
| `insert_node(...)` | Checks R1 to R3 and adds the row, without asking who is calling | `add_node`, `fill_shop`, `price_waiting_item` |
| `save_details(...)` | Saves unit, price, sizes and weight. Exists, and does not ask either | The same |
| `require_fill_permission(shop_id)` | Lets in `catalogue.edit` and Super Admins | `list_for_shop`, `fill_shop`, `price_waiting_item`, `drop_waiting_items` |

- Each public function checks the permission before the lock and again after it, as today, because it may be taken away while waiting.
- `add_product` and `add_category` still ask for `catalogue.edit`. Nobody but the database's own functions can call the private ones.
- `shop_category` keeps its policies: everyone logged in reads it, and the Super Admin changes it.

## Who can read and change what

| Table | Read | Change |
|---|---|---|
| list_node, list_item | Super Admin. Shops get published items through `list_for_shop` | Database functions only, Super Admin |
| waiting_item | `catalogue.edit` in that shop; Super Admin | Database functions only |

- Each table gets row-level security in the migration that creates it. Without a login nothing here can be read, except `shown_shop_categories()`.
- Drafts never leave the database for a shop: `list_for_shop` and `fill_shop` both leave them out.
- All three tables get the activity log trigger. Changes to Ezyo's lists have no shop, so only Super Admins see them.

## Photos

Ezyo's photos go to `ezyo/<file name>` in the `catalogue-images` bucket. The size and type limits stay the same.

- Anyone can view them. Only Super Admins can add or delete them.
- A shop's product may use a path in its own folder **or** in `ezyo/`. `private.are_photos_of` gets this second case.
- Shops that copied an item share its file. So a new photo gets a new name, and the old file is deleted only when no list, shop or waiting item uses it.
- A seller who replaces the photo in their shop leaves Ezyo's file alone.
- Sellers still need a photo for what they add themselves. That check is in the form today, and stays there. It is skipped for a product with `from_list_node_id`.
- Use only photos that we have the right to use.

## Screens

All are built from components that exist, in the light theme, with loading, empty and error states.

| Who | Screen | What |
|---|---|---|
| Super Admin | Catalogue, a new tab | Categories and Items. "Shop categories" moves here from Manage |
| Super Admin | Categories | Rows with picture, name, order, and shown or hidden |
| Super Admin | Items, on a computer | The tree with an editable table. Type a name and press Enter: the next row opens with the same unit and way of selling |
| Super Admin | Items, on a phone | The tree as list rows, and a short form with "Save and add another" |
| Super Admin, seller | Choose items | Categories with ticks and counts |
| Super Admin, seller | Needs a price | Rows with a price box |

## The meat list

A suggestion, to be checked with a real shop before it is published. There are 60 items. In brackets: smallest to largest and step, in kg.

**Every name is complete by itself.** An order saves only the name of the item, not its category. "Curry cut, 1 kg" would not tell the butcher which meat. The portal warns when two items of a list have the same name.

| Category | Items |
|---|---|
| Mutton › With bones | Mutton curry cut (0.5 to 5, 0.25), Mutton biryani cut (0.5 to 10, 0.5), Mutton chops (0.5 to 5, 0.25), Mutton leg/raan (1 to 5, 0.5), Mutton soup bones (0.5 to 3, 0.5) |
| Mutton › Boneless | Boneless mutton (0.25 to 5, 0.25), Mutton keema (0.25 to 5, 0.25) |
| Mutton › Body parts | Mutton liver/kaleji (0.25 to 2, 0.25), Mutton kidney/gurda (0.25 to 2, 0.25)\*, Mutton boti/tripe (0.5 to 3, 0.25)\*. Single: Mutton paya, set of 4; Mutton brain/bheja, 1 piece\*; Mutton head, 1 piece\* |
| Chicken › With bones | Chicken curry cut with skin (0.5 to 5, 0.25), Chicken curry cut without skin (0.5 to 5, 0.25), Chicken biryani cut (0.5 to 10, 0.5), Chicken drumsticks (0.5 to 3, 0.25), Chicken wings (0.5 to 3, 0.25), Whole chicken (1 to 5, 0.5)\*, Country chicken/natu kodi (1 to 5, 0.5)\* |
| Chicken › Boneless | Boneless chicken (0.25 to 5, 0.25), Chicken keema (0.25 to 3, 0.25) |
| Chicken › Body parts | Chicken liver (0.25 to 2, 0.25), Chicken gizzard (0.25 to 2, 0.25) |
| Beef (buffalo) › With bones | Buffalo curry cut (0.5 to 5, 0.25)\*, Buffalo ribs (0.5 to 5, 0.25)\*, Buffalo soup bones (0.5 to 3, 0.5)\* |
| Beef (buffalo) › Boneless | Boneless buffalo (0.25 to 5, 0.25)\*, Buffalo keema (0.25 to 5, 0.25)\* |
| Beef (buffalo) › Body parts | Buffalo liver (0.25 to 2, 0.25)\*. Single: Buffalo paya, set of 4\*; Buffalo tongue, 1 piece\* |
| Fish › River fish | Rohu, Catla/bocha, Murrel/korameenu, Tilapia, Grass carp/gaddi chepa (each 0.5 to 5, 0.25)\* |
| Fish › Sea fish | Black pomfret, White pomfret, Seer fish/vanjaram, Tuna, Mackerel, Sardine (each 0.5 to 5, 0.25)\* |
| Fish › Boneless fish | Boneless murrel, Boneless basa, Boneless seer fish (each 0.25 to 3, 0.25)\* |
| Fish › Prawns and lobster › With shell | Tiger prawns with shell, White prawns with shell, Small prawns with shell, Lobster with shell (each 0.25 to 3, 0.25)\* |
| Fish › Prawns and lobster › Without shell | Tiger prawns without shell, White prawns without shell, Small prawns without shell (each 0.25 to 3, 0.25)\* |
| Fish › Crabs | Blue sea crab, Three-spot crab, Mud crab (each 0.5 to 3, 0.25)\* |
| Eggs | Single: Eggs, 6; Eggs, 12; Eggs, 30\*; Country eggs, 6\* |

\* Not in the issue's table, so the item, its weights or both are our suggestion. The issue has "Liver and gizzard" of chicken as one item; here they are two.

**To check with a shop:** which sea fish are sold here, whether curry cut and biryani cut have different prices, the Telugu names, and whether the shops sell buffalo at all. That part stays a draft until then.

## The lists of Fruits, Dairy and Bakery

A suggestion as well: drafts until someone checked them with a real shop. In brackets: how it is sold, for weights the smallest to the largest and the step. They are in `20261231210000_fruit_dairy_bakery_lists.sql`.

Nothing here is sold in sizes. "Needs a price" asks for one price, so half a kilo of cake would cost as much as a kilo. Cakes go by weight, and each pack of milk is an item of its own.

### Fruits

| Category | Items |
|---|---|
| Everyday fruits | Yellow banana; Chakkerakeli banana (by the dozen). Apple; Orange; Mosambi/sweet lime; Pomegranate; Guava; Muskmelon; Sapota/chikoo (0.5 to 5 kg, 0.5). Papaya (1 to 5 kg, 0.5). Pineapple (by the piece). Watermelon (2 to 10 kg, 0.5) |
| Seasonal fruits › Mangoes | Banganapalli mango; Himayat mango; Dasheri mango; Kesar mango; Totapuri mango (1 to 10 kg, 0.5). Raw mango (0.5 to 5 kg, 0.5) |
| Seasonal fruits › Grapes | Green seedless grapes; Black seedless grapes (0.25 to 5 kg, 0.25) |
| Seasonal fruits › Other seasonal fruits | Custard apple/sitaphal; Pear (0.5 to 5 kg, 0.5). Jamun/neredu; Jackfruit pieces; Lychee; Plum; Ber/regi pandu (0.25 to 3 kg, 0.25). Strawberry box (by the box). Ice apple/munjalu, 6 (by the pack) |
| Imported fruits | Kiwi, 3 (by the pack). Dragon fruit; Avocado (by the piece). Blueberry box (by the box). Red globe grapes (0.25 to 5 kg, 0.25). Imported apple; Imported orange (0.5 to 5 kg, 0.5) |
| Coconut | Tender coconut; Coconut (by the piece) |
| Cut fruits and juice | Mixed fruit bowl; Cut watermelon; Cut papaya; Cut pineapple (by the bowl). Fresh orange juice; Fresh mosambi juice; Sugarcane juice (by the glass) |
| Dates and dry fruits | Dates; Almonds; Cashews; Raisins; Pistachios; Dried figs/anjeer; Walnuts (0.25 to 3 kg, 0.25) |
| Fruit baskets | Small fruit basket; Large fruit basket (by the basket). Pooja fruits set (by the set) |

### Dairy

| Category | Items |
|---|---|
| Milk | Toned milk, 500 ml; Toned milk, 1 litre; Full cream milk, 500 ml; Full cream milk, 1 litre; Double toned milk, 500 ml (by the packet). Loose cow milk; Loose buffalo milk (0.5 to 5 litre, 0.5). Flavoured milk, 200 ml (by the bottle) |
| Curd and buttermilk | Curd, 500 g; Curd, 1 kg; Buttermilk, 200 ml; Sweet lassi, 200 ml (by the packet). Loose curd (0.5 to 5 kg, 0.5). Yogurt cup, 100 g (by the cup) |
| Paneer and cheese | Loose paneer (0.25 to 3 kg, 0.25). Paneer, 200 g; Malai paneer, 200 g; Cheese slices, 200 g; Cheese cubes, 200 g; Cheese block, 200 g; Mozzarella cheese, 200 g (by the packet) |
| Butter, ghee and cream | Salted butter, 100 g; Salted butter, 500 g; Fresh cream, 200 ml (by the packet). White butter (0.25 to 2 kg, 0.25). Cow ghee, 500 ml; Cow ghee, 1 litre; Buffalo ghee, 500 ml; Buffalo ghee, 1 litre (by the jar) |
| Khoya and sweets › Khoya and milk products | Khoya/kova (0.25 to 3 kg, 0.25). Condensed milk, 400 g (by the tin). Milk powder, 500 g (by the packet) |
| Khoya and sweets › Milk sweets | Doodh peda; Kalakand; Rasgulla; Basundi; Shrikhand (0.25 to 3 kg, 0.25). Rasmalai, 2 (by the pack) |
| Ice cream and kulfi | Vanilla ice cream, 500 ml; Chocolate ice cream, 500 ml; Butterscotch ice cream, 500 ml; Mango ice cream, 500 ml (by the tub). Malai kulfi (by the piece) |
| Bread and eggs | White bread; Brown bread (by the packet). Eggs, 6; Eggs, 12; Eggs, 30 (by the pack) |

### Bakery

| Category | Items |
|---|---|
| Cakes › Birthday cakes | Chocolate truffle cake; Black forest cake; Butterscotch cake; Pineapple cake; Vanilla cake; Red velvet cake; Fresh fruit cake (0.5 to 5 kg, 0.5). Photo cake (1 to 5 kg, 0.5) |
| Cakes › Pastries | Chocolate pastry; Black forest pastry; Pineapple pastry; Butterscotch pastry (by the piece) |
| Cakes › Tea cakes | Plum cake; Sponge cake (0.25 to 3 kg, 0.25). Fruit cake slice; Chocolate muffin; Vanilla cupcake; Chocolate brownie (by the piece) |
| Bread and buns | White bread; Brown bread; Milk bread (by the packet). Pav, 6; Burger bun, 4 (by the pack). Sweet bun; Cream bun; Dil pasand; Dil khush (by the piece) |
| Biscuits and rusk | Osmania biscuits; Fruit biscuits; Salt biscuits; Butter biscuits; Coconut biscuits; Cashew biscuits; Chocolate cookies (0.25 to 3 kg, 0.25). Rusk; Khara (by the packet) |
| Puffs and savouries | Vegetable puff; Egg puff; Chicken puff; Paneer puff; Chicken roll; Vegetable samosa; Onion samosa; Vegetable sandwich; Chicken sandwich; Chicken burger; Vegetable pizza (by the piece) |
| Party needs | Birthday candles; Party caps, 10; Balloons, 25 (by the pack). Number candle; Cake knife; Party popper (by the piece) |

**To check with a shop:** what is sold by the kilo, the piece or the dozen; the pack sizes of milk and curd; whether loose milk is sold; whether ice cream can be delivered without melting; and which cakes need a day's notice or come without egg.

## Room for the next issues

- **Item fields ([#108](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/108)):** the values are copied with the item. `list_item` and `waiting_item` each get one column for them. The design is in [11-item-fields.md](11-item-fields.md).
- **Grocery ([#109](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/109)):** the import finds an item by `barcode`. Lists load category by category, and saving sends only changed ticks. Still to measure there: copying 25,000 items in one go, because each new row also writes a line in the activity log.

## Migrations

New files only, and nothing that exists is removed or renamed. The live app keeps working between the migration and the merge:

- New columns are optional or have a default.
- `nearby_shops` gets more columns in its answer, so it is dropped and made again in one transaction. The current app ignores them.

**Suggestion for the database with real customers:** after abdul approves a pull request, the migration goes to development and is tried there. Then abdul, or someone abdul names, applies it to production just before the merge. This fits the two environments of [pull request 94](https://github.com/AbdulMuqtadir916/ezyo-mvp/pull/94).

## Pull requests

| # | What | Done when |
|---|---|---|
| 1 | Kinds of shops: picture, order, hidden; the Catalogue tab; pictures for customers | A Super Admin adds and hides one without code |
| 2 | Ezyo's lists: tables, functions, the Items screens, and the meat list as drafts | Many items can be added in a row, and drafts stay hidden |
| 3 | Choosing items and "Needs a price" | A new meat shop is filled, and saving twice makes no duplicates |

Each has database tests for who may do what, and is tried at 390px and at computer width. Together the tests cover R1 to R4, R7 and R9 in the lists, drafts, copying, saving twice, items without a price, a Super Admin who fills a shop, a size that is still used, and a shop that stays the same when the list changes.
