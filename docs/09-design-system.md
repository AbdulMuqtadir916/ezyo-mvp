# 09. Design system and screens

Source: studio step 8 and [design-system.md](source/design-system.md). Token values for code are in `src/app/globals.css`, and a test checks them against the tables on this page. [ezyo-variables.json](source/ezyo-variables.json) describes an older light theme; do not copy colours from it.

abdul approved the colour fixes under "Accessibility and open design issues" on 22 Dec 2026. Where they differ from the source files, this page wins.

## Design principles and brand

From the Ezyo Design System: WhatsApp-level simplicity, ordering in under 30 seconds. Test for every decision: does this help users order faster and easier?
Font: Plus Jakarta Sans (400, 500, 600, 700). Primary green #19E085 for actions; navy #06054B for text and for the bars. Pages are light, with white cards: see "Light theme" below.

## Layout, spacing, radius and elevation

Base screen 390px wide, 16px side padding, 8px grid (4px steps).
Spacing: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
Bars: top 56px with at least 12px free above it, bottom nav 64px plus 34px iPhone safe area.
Radius: chips 8, inputs 12, buttons and cards 16, large cards 20, bottom sheets 28, search bar and status pills full.
Elevation: shadow.sm, md, lg, xl in navy tints; cards on navy use a 1px border instead of a shadow.
Icons: 16, 20, 24 (navigation), 32px.

## Colour tokens

| Token | Value | Usage |
| --- | --- | --- |
| color.primary.500 | #19E085 | Brand green: main buttons, active icons, links |
| color.primary.600 | #12C470 | Pressed green button |
| color.primary.700 | #0DA058 | Success text on light backgrounds |
| color.primary.100 | #C3F9E0 | Open badge background |
| color.primary.50 | #E8FDF3 | Free delivery badge background |
| color.bg.app | #06054B | App background; also text on green |
| color.bg.app.alt | #0A0960 | Alternate sections and tabs |
| color.bg.surface.1 | rgba(255,255,255,0.06) | Default cards and list items |
| color.bg.surface.2 | rgba(255,255,255,0.10) | Elevated cards, inputs, search |
| color.bg.surface.3 | rgba(255,255,255,0.16) | Pressed surface |
| color.bg.surface.solid | #0E0D6B | Bottom sheets, modals, bottom nav |
| color.border.surface | rgba(255,255,255,0.10) | Card and input border |
| color.border.primary | rgba(25,224,133,0.50) | Focused input border |
| text.primary | #FFFFFF | Main text on navy |
| text.secondary | rgba(255,255,255,0.65) | Descriptions |
| text.tertiary | rgba(255,255,255,0.40) | Timestamps |
| color.error.base | #F04438 | Errors and destructive actions |
| color.warning.base | #F79009 | Out of stock, caution |
| color.info.base | #2E90FA | Information |
| color.neutral.200 | #E4E4E4 | Closed badge background |
| color.primary.800 | #087A43 | Open badge text |
| color.neutral.600 | #525252 | Closed badge text |
| color.google-maps | #5E5E5E | Only for the words "Google Maps" under the results of the search. Google sets the words, the colour and the size (12 to 16px, not bold) |
| text.placeholder | rgba(255,255,255,0.55) | Placeholder text in inputs and search |

## Light theme

From the customer mock-ups of 24 Dec 2026 (Home, Shop, Cart, Checkout), which abdul approved on 24 Dec 2026 for the customer screens. The seller and admin screens, the login and the error pages use the same design, so every page of the app is light.

- Pages are white, or `bg.app.alt` grey behind white cards. The top of Home and My shop, the tabs and the bottom bar with the next step are navy.
- The values are in `src/app/light-theme.css`: `.theme-light`, on the body, changes the tokens above for everything inside it, and `.theme-navy` changes them back for a navy part. A test checks that all text can be read (4.5:1). The greys are the navy-tinted ones of ezyo-variables.json.
- All screens use the whole width. From 768px a navy bar at the top takes the place of the tabs. The cards of shops and items go from two to three (640px) and four (1024px) in a row, the orders and products of a shop from one to two (640px) and three (1024px). From 1024px the cart, the checkout and an order of the shop show the summary beside the items. Pages are at most 1152px wide, and lists and forms 672px.
- **New screens follow this design.** A page of lists, text or a form uses `ListPage` with `CARD` and `IconCircle` (`src/components/list-page.tsx`, `card.tsx`), and `WidePage` when its cards are beside each other on a wide screen. A page with a next step ends in `BottomBar`, or in `Columns` when it has a total too. Check every screen at 390, 768 and 1280px.
- Green text is `fg.brand`: color.primary.800 on light, because color.primary.500 is too pale there, and color.primary.500 on navy.
- Shops have no picture of their own yet, so a shop card shows the picture of its category. A Super Admin uploads it. Until then the app has one of its own, found by words in the category name (`src/lib/customer/category-image.ts`).
- Left out of the mock-ups, because there is no data for them or they are out of scope: ratings, delivery minutes, Featured, saved shops (heart), delivery times, promo codes and one cart for several shops.

## Type scale

| Token | Size and line height | Weight | Usage |
| --- | --- | --- | --- |
| text.display | 32 / 40 | 700 | App name, hero screens |
| text.heading.xl | 24 / 32 | 700 | Page titles |
| text.heading.lg | 20 / 28 | 600 | Section headings |
| text.heading.md | 18 / 26 | 600 | Card titles, shop names |
| text.heading.sm | 16 / 24 | 600 | Item names, prices |
| text.body.lg | 16 / 24 | 400 | Primary body text, inputs |
| text.body.md | 14 / 22 | 400 | Secondary body |
| text.body.sm | 13 / 20 | 400 | Captions, hints |
| text.label.lg | 14 / 20 | 500 | Button text, tags |
| text.label.md | 13 / 18 | 500 | Input labels, small buttons |
| text.label.sm | 12 / 16 | 500 | Badges, chips, timestamps |
| text.overline | 11 / 16 | 600 | Uppercase category labels |

## Components

| Component | Key specs | States and variants |
| --- | --- | --- |
| Button | Heights 56, 52, 44, 36, 28; radius 16; icon gap 8 | Primary green, gradient glass (hero only), navy, secondary, tertiary, destructive. Default, pressed, focused, disabled, loading |
| Input field | Height 52, radius 12, surface.2, label above | Default, focused (green border), error (red border and message) |
| Phone field | An input field with the country code in front, +91 first | As the input field |
| Search bar | Height 48, full radius, 20px leading icon, 16px text (an iPhone zooms in on a field with smaller text) | "Search shops or items…" |
| Shop card, list | Height 80, thumbnail 56, radius 16 | Open or Closed badge |
| Shop card, grid | 2 columns, about 172 x 160, image on top | Open or Closed badge over image |
| Item card | Height 88, image 72, round 32px add button | Add button becomes minus, count, plus once quantity is above 0 |
| Chip | Heights 38, 32, 26; radius 8; horizontal scroll row | Filter (default, active), tag, removable |
| Badge | Height 22, full radius | Open, Closed, New (solid green), Free delivery, Out of stock |
| Bottom navigation | Height 64 plus safe area | Customer: Home, My orders, Profile, and My shop for the people of a shop. Shop: Shop orders, Products, Manage, Shopping, Profile. Admin: Dashboard, Shops, Activity, Manage. Active tab green with a small pill. My shop and Shop orders carry the number of new orders in amber. Not signed in: no tabs, and "Sign in" at the top |
| Footer | Height 56, line on top: "© 2026 Ezyo" and the link "Privacy and terms" | Only at the end of Home. On a phone only without a login: the tabs take this place, and Profile has the link in the card with the name |
| Top app bar | Height 56, title, back arrow, cart icon | Cart badge with count. Back goes to the page before, or to the page above it when Ezyo was opened with a link |
| Bottom sheet | Top radius 28, drag handle, 24px padding | Opens over a navy scrim. From 768px a box in the middle with a close button, and a menu opens beside its button. A question always has a Cancel |
| Cart row | Height 44: name, quantity, price |  |
| Empty state | 80px icon, title, subtitle, primary button |  |
| Notifications card | 24px bell, title, reason; Turn on | Hidden once they are on. Blocked: says where to allow them. iPhone in the browser: the three steps to put Ezyo on the home screen, because it has no notifications without that |
| New order pop-up | White box with a green border above the tabs or the bottom bar, bottom right on a wide screen: amount, items, minutes left, View order, close | On every page while Ezyo is open, with the sound picked in Profile, for the owner and staff who get order notifications. Not on the page that shows the order |
| Order update pop-up | The same box for customers: what the shop did, View order, close. News about more orders: one line for each, My orders | On every page while Ezyo is open, with a softer sound. Only the last change of an order, and nothing about what the customer did. Not on the page of that order, where the new status is enough. When both pop-ups show, this one is above the one of the shop |
| Notification sound | Card in Profile with the name of the sound; a sheet with the sounds as rows with a play icon, Save and Cancel. The people who get the new order pop-up have two of these: for the orders of the shop, which starts with the order alarm, and for their own orders | A tap plays a sound, Save keeps it on this phone. The sheet says that the phone plays its own sound while Ezyo is closed. Customers start with the sound "Ezyo", and don't see the alarm |
| Install card | 24px phone, title, reason; Add and Not now | A button on Android, three steps on iPhone. Hidden once installed, or after Not now; Profile keeps it. Not beside a notifications card that shows the same steps |
| Toast | Above bottom nav, radius 12 | Closes after 2.5 seconds |
| Skeleton loader | Matches the shape it replaces | Shimmer left to right |

## Screens

| For | Screen | Purpose | Key components | Design |
| --- | --- | --- | --- | --- |
| Customer | Splash / onboarding | Brand intro, location permission | Logo, primary button | Specified |
| Customer | OTP login | Mobile number and code, and the name of someone new. Then on to where the person came from, or to the checkout | Phone field, input field, primary button | Light theme |
| Customer | Delivery location | Choose where shops should deliver, without signing in | Search, button for the current location, map, card with the place, primary button | Build from components |
| Customer | Address and map pin | Save an address. During an order it starts at the chosen place, so only the flat is missing | Search, button for the current location, map, input fields that the map fills in, primary button | Build from components |
| Customer | Home | Find nearby shops, search shops and items. Without a place yet: enter one, or use the current location | Navy header with address, cart and search; category pictures; shop cards; footer. Without a place: two fields on the navy part, category pictures, a card with a button | Mock-up |
| Customer | Shop detail | Browse the catalogue, search | Top bar, category chips, item cards in two columns, cart bar | Mock-up |
| Customer | Product | All photos, brand, price, sizes or weight; more from the same category | Photo row (small photos beside it on a wide screen), chips, stepper, bottom bar, item cards | Light theme |
| Customer | Size and weight pickers | Choose a size or weight step | Bottom sheet, chips, stepper | Build from components |
| Customer | Cart | Check and change the items. Not signed in: the button says "Sign in to order" | Cart rows, price summary, bottom bar | Mock-up |
| Customer | Checkout | Choose delivery or self pickup and how to pay, and order | Choice cards, address or where the shop is, payment cards, items, price summary, bottom bar | Mock-up |
| Customer | Order confirmation | Order placed | Illustration, order ID, status, notifications card | Specified |
| Customer | My orders | Active and past orders | Order cards with status badge | Light theme |
| Customer | Order tracking | Live status, pay by UPI, and "I picked it up" for a pickup | Status stepper, items, price summary and shop details in cards. For a UPI order also a card with the total, the phone number and UPI ID of the shop, each with a Copy button, and the QR code. On a phone, the number also has chips for the UPI apps and a Pay button | Light theme |
| Customer | Changed order | Confirm or cancel after items are removed | Removed-item list, new total, countdown, two buttons | Build from components |
| Customer | Profile | Name and number, the last orders, addresses, notifications and their sound, sign out; the way to My shop or Admin | White name card with "Change name", sections with cards, two columns on a wide screen | Light theme |
| Everyone | Privacy and terms | What Ezyo saves and why, who sees it, what Google gets, and whom to write to. Also without a login | Text and rows in one white card, one narrow column | Light theme |
| Owner / staff | Orders | Accept, reject, remove items, update status | Navy top with "My shop" and the shop name, order cards (new ones light green with a green frame), countdown, "Self pickup" with a shop icon on a pickup, bottom bar | Light theme |
| Owner / staff | Profile | The same page as for customers, with the tabs of My shop | As for customers | Light theme |
| Owner / staff | Manage Products | Browse and edit the tree | Breadcrumb, item rows, action sheet | Light theme |
| Owner / staff | Add item | Category or product, three variant modes | Inputs, toggle, price grid | Light theme |
| Owner | Manage | The way to the dashboard, activity log, delivery settings, staff and subscription, and how each one stands | List rows in two groups | Light theme |
| Owner | Staff | Presets and tick boxes | List rows, checkboxes | Light theme |
| Owner | Delivery settings | Hours, radius, fees, payment methods | Switches, inputs, map with the radius as a circle, map for the pin | Light theme |
| Owner | Dashboard, activity log, subscription | Numbers, history, payment status | Stat cards, list rows | Light theme |
| Super Admin | Catalogue | The kinds of shops: picture, name, order, shown or hidden, and the words that find them | Cards with a picture, bottom sheet with a photo and a switch, rows to drag | Light theme |
| Super Admin | Catalogue, Items | Ezyo's ready-made list for each kind of shop: categories and items, drafts and published | Breadcrumb, cards, bottom sheet, rows to drag. From tablet width a table with cells to type in, and a form that is ready for the next item after Enter | Light theme |
| Super Admin | Catalogue, Fields | The details of an item that sellers fill in: type, choices, kinds of shops, shown to customers or not | Cards with badges, bottom sheet with chips and switches, rows to drag | Light theme |
| Super Admin, seller | Choose items | Ezyo's list for this kind of shop, with ticks and counts | Cards that open in place, checkboxes, navy bar at the bottom | Light theme |
| Super Admin, seller | Needs a price | The chosen items without a price, by category. A row saves by itself | Cards, input | Light theme |
| Super Admin | Shops, size templates, settings | Run the platform | Cards, forms, bottom sheet | Light theme |
| Super Admin | Dashboard | Subscriptions, payments, orders waiting over 5 minutes | Stat cards, alert list | Light theme |

## Accessibility and open design issues

Contrast checked against the design system values (target 4.5:1 for normal text).
Good: white on navy 18.6, green on navy 10.7, navy on green 10.7, secondary text 8.0.

Colour fixes approved by abdul on 22 Dec 2026. They win over the original design system file:
1. Item card price: white (16.6), not navy.
2. Default icons: white. Toast: surface.solid background with a border.surface border and white text (16.3).
3. Cart badge: navy text on green (10.7), not white.
4. Open badge text: color.primary.800 (4.6). Closed badge text: color.neutral.600 (6.1). Placeholder text: 55% white (5.5).
5. Card and cart dividers: border.surface.
6. The 28px button is only for dense admin tables, because it is small for touch.

Still below target: timestamps use text.tertiary, 40% white (3.6).

Screens marked "Build from components" have no mock-up. Developers build them from the components and tokens in this step (approved by abdul on 22 Dec 2026).

## How tokens reach the code

The tokens on this page are CSS variables in the Tailwind theme, in `src/app/globals.css`. Examples: `bg-app`, `bg-surface-1`, `border-line`, `text-fg-secondary`, `text-heading-lg`, `rounded-lg`. Tailwind's own colours are switched off. To change a token, change it here and in `globals.css`; `npm test` fails if the two differ. Every component uses tokens, never raw hex values.
