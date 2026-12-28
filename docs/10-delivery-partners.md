# 10. Delivery partners

Research and plan for [issue 86](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/86). The decision is in [ADR-024](decisions/ADR-024-delivery-partners-borzo-first.md), proposed and waiting for Abdul.

All facts come from public pages, read on **27 and 28 Dec 2026**. Nobody signed up, accepted terms, booked a rider or gave away data of shops or customers. *Not confirmed* marks what only the partner can answer.

Ezyo is for **every kind of shop, in and around Hyderabad**: kirana stores, meat, chicken and fish, eggs and milk, medicines, bakeries, clothes and whatever comes next. So the partners are compared for the whole city and for every kind of goods.

## In short

- **Start with Borzo.** Its order form gave a price for all 11 trips we tried, in every part of Hyderabad and on its edges, and it takes groceries, food, medicine and clothes. Only Borzo shows its prices, a price before booking and a test server in public. It asks for no minimum, names no fee for its API and needs the least customer data.
- **On two conditions, both in writing:** Borzo says which goods our shops may send, and it allows an app with many shops to use its service. With the goods, the open point is fresh ones: its pages disagree about meat, chicken, fish, milk, fruit and vegetables.
- **Write to Adloggs and Prorouting on the same day.** Each reaches several couriers through one connection. Adloggs is the second choice: it names almost every kind of shop, from kirana stores and butchers to chemists, and areas all over Hyderabad. Both give their prices only on request, and the wallet at Adloggs is filled in advance.
- **Riders are switched on per kind of shop**, once the partner has confirmed its goods. All other shops go on delivering themselves.
- **Medical shops need a decision of their own**, because the law on medicines ordered through an app is not settled.
- **The shop books the rider** with a tap, after seeing the price, and pays it. In four checks a rider cost ₹50 to ₹59 for 2 km and ₹80 to ₹94 for 5 km. It can be more at busy times. The customer pays the delivery fee from the checkout, as today.
- **Extra charges are the shop's cost too:** waiting, cancelling late and the way back. Borzo bills them to the account, so each shop should have [one of its own](#borzo-in-detail).
- **At first only for orders paid by UPI**, before the rider leaves. Cash collected by a rider comes later.
- **The launch does not wait.** Shops deliver themselves until a partner is tested.

## The six partners

A dash means that there is no way in for us yet, so the question did not come up.

| | Borzo | Shiprocket Quick | Porter | Rapido | Uber | Ola |
|---|---|---|---|---|---|---|
| **API for businesses** | [Yes](https://borzodelivery.com/in/business-api/doc) | [Yes](https://apidocs.shiprocket.in/), part of Shiprocket | [Yes](https://www.clickpost.ai/carrier-integration/porter), two-wheelers | None found | [Uber Direct](https://www.business-standard.com/companies/news/uber-direct-ondc-launch-logistics-delivery-bengaluru-metro-ticket-booking-125121000656_1.html), in India through ONDC | None found |
| **How we get in** | Sign up on its [test site](https://borzodelivery.com/in/business-api/doc). When our tests work, an email opens the real API | Sign up and create an [API user](https://apidocs.shiprocket.in/) | A [form](https://porter.in/api-integrations) | – | A contact person at Uber ([issue 86](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/86), 26 Dec) | – |
| **What it asks of us** | [No minimum](https://borzodelivery.com/in/faq). From a company [its papers](https://borzodelivery.com/in/terms-and-conditions) and a [contract](https://borzodelivery.com/in/business-api/doc), see [below](#borzo-in-detail) | An account with a prepaid wallet. Papers: *not confirmed* | A [business account](https://porter.in/enterprise) with a prepaid wallet, open after one working day. Papers and minimum: *not confirmed* | – | – | – |
| **Hyderabad** | [Yes](https://borzodelivery.com/in/hyderabad), prices in [every part of the city](#borzo-in-detail) | [Yes](https://www.shiprocket.in/quick/), one of 7 cities. It names no areas | [Yes](https://porter.in/two-wheelers/hyderabad), names about 30 areas, from Patancheru and Miyapur to Secunderabad and Charminar | Parcels: *not confirmed* | Uber Direct: not found, [Bengaluru](https://www.outlookbusiness.com/news/uber-launches-uber-direct-on-ondc-in-bengaluru-adds-metro-ticketing-on-its-app) since Dec 2025. [Uber Parcel](https://www.uber.com/in/en/b/courier-services/hyderabad-telangana-in/) is here, also in the suburbs, but only booked by hand | Not found, [Bengaluru](https://www.entrepreneur.com/en-in/news-and-trends/ola-introduces-all-electric-parcel-services-in-bengaluru/463303) since Oct 2023 |
| **Hours** | [Day and night](https://borzodelivery.com/in/terms-and-conditions), if a rider is free | [Day and night](https://www.shiprocket.in/quick/food-delivery-services/) | [Day and night](https://porter.in/spot-faq) | – | – | – |
| **Time** | The [order form](https://borzodelivery.com/in/order) promised a rider in 2 minutes, at the shop after 10 to 70. Delivered in [60 to 90](https://borzodelivery.com/in/hyderabad) | [10 minutes to 1 hour](https://www.shiprocket.in/quick/food-delivery-services/) | Not given | – | – | – |
| **Price up to 5 kg** | In four checks 1 to 2 km ₹50 to ₹59, 3 km ₹60 to ₹70, 5 km ₹80 to ₹94 ([price list](https://borzodelivery.com/in/tariffs), [order form](https://borzodelivery.com/in/order)). It can be more at busy times | [From ₹10 per km](https://www.shiprocket.in/quick/food-delivery-services/), the same at busy times. The real price needs an account | [From ₹48](https://porter.in/two-wheelers/hyderabad) with 1 km and 25 minutes | Only in its app | – | – |
| **Fees for the account or the API** | None named. Its [app for Shopify shops](https://apps.shopify.com/borzo-in) is free and bills only the deliveries | [Plans](https://www.shiprocket.in/pricing/): free up to 5 orders a month, then from ₹199 a month. Quick: *not confirmed* | None named | – | – | – |
| **Other fees** | Waiting, cancelling, the way back, see [below](#borzo-in-detail) | [The way back](https://apidocs.shiprocket.in/) | [₹50](https://porter.in/spot-faq) for cancelling once a rider is found. Tolls and parking | – | – | – |
| **Weight** | [Up to 20 kg](https://borzodelivery.com/in/business-api/doc) | [Usually 12 to 15 kg](https://www.shiprocket.in/quick/food-delivery-services/) | [Up to 20 kg](https://porter.in/two-wheelers/hyderabad) | – | – | – |
| **What may be sent** | See [the next table](#what-may-be-sent) | See [the next table](#what-may-be-sent) | Its [list of forbidden goods](https://porter.in/terms-of-service) names cigarettes, alcohol, flammable goods, animals and jewellery, but not food, meat, fish or medicines | [Fish and wet ice are forbidden](https://www.rapido.bike/Terms) | Its parcel service forbids [raw meat and dairy](https://help.uber.com/driving-and-delivering/article/what-items-are-prohibited-from-uber-connect-delivery?nodeId=c78692a6-e20a-4f3d-a35b-6b100cb4c01c), alcohol and [prescription drugs](https://www.uber.com/in/en/b/courier-services/hyderabad-telangana-in/). Uber Direct: *not confirmed* | – |
| **Cash at the door** | [Yes](https://borzodelivery.com/in/business-api/doc), with an extra agreement. The rider sends it to the shop [within 2 to 3 hours](https://borzodelivery.com/in/cod). Fee: *not confirmed* | Yes. [Paid to the bank of the account](https://support.shiprocket.in/support/solutions/articles/43000463560-how-soon-can-i-receive-my-cod-amount-in-my-bank-account-) up to 10 working days later (June 2024). Quick: *not confirmed* | [No, prepaid only](https://www.clickpost.ai/carrier-integration/porter) | – | – | – |
| **Price first, book, cancel** | [All three](https://borzodelivery.com/in/business-api/doc) | [All three](https://apidocs.shiprocket.in/) | [All three](https://www.clickpost.ai/carrier-integration/porter) | – | – | – |
| **Live status, rider's name and phone** | [Yes](https://borzodelivery.com/in/business-api/doc), with a link to follow the rider | [Yes](https://apidocs.shiprocket.in/) | [Live status and details of the rider](https://www.clickpost.ai/carrier-integration/porter) | – | – | – |
| **Test environment** | [Yes](https://borzodelivery.com/in/business-api/doc), open after registering | [No](https://apidocs.shiprocket.in/guides/rate-limits-and-retries/), every call is real, and a booking costs money | *Not confirmed* | – | – | – |
| **Customer data it needs** | Phone, address, what is inside | Also name, city, state, pincode, email, and every item with its price | *Not confirmed* | – | – | – |

None of the pages names a limit for the size of a parcel. The developer pages of Uber and the parcel page of Ola did not open. Porter's own page about its API showed other text on 28 Dec, so some of its cells come from ClickPost, a service that connects to Porter.

## What may be sent

| Shop | Borzo | Adloggs | Prorouting | Shiprocket Quick |
|---|---|---|---|---|
| **Kirana, groceries** | Yes, in its [order form](https://borzodelivery.com/in/order) and on [a page](https://borzodelivery.com/in/groceries-for-delivery) | [Yes](https://adloggs.com/case-studies/grocery-quickcommerce/), names kirana stores | [Yes](https://documenter.getpostman.com/view/30345080/2sA3Qv8B13), a category | [Yes](https://www.shiprocket.in/quick/grocery-delivery-services/) |
| **Milk, fruit, vegetables, frozen goods** | **Its pages disagree** | [Yes](https://adloggs.com/case-studies/grocery-quickcommerce/), on short direct trips | *Not confirmed* | [Yes](https://www.shiprocket.in/quick/grocery-delivery-services/), names dairy and fresh goods |
| **Eggs** | *Not confirmed* | *Not confirmed* | *Not confirmed* | *Not confirmed* |
| **Meat, chicken, fish** | **Its pages disagree** | [Yes](https://adloggs.com/case-studies/meat-seafood/), names butchers, poultry and fish shops | *Not confirmed* | [Names meat](https://www.shiprocket.in/quick/grocery-delivery-services/). Fish: *not confirmed* |
| **Medicines** | Yes, in its order form and on [a page](https://borzodelivery.com/in/pharma-for-business). By the [terms](https://borzodelivery.com/in/terms-and-conditions) at the shop's own risk, with licence and prescription | [Yes](https://adloggs.com/case-studies/pharmacy/), holds the order until the pharmacist approves the prescription | [Yes](https://documenter.getpostman.com/view/30345080/2sA3Qv8B13), a category | [Has a page for it](https://www.shiprocket.in/quick/medicine-delivery-services/), but its [general terms](https://www.shiprocket.in/terms-conditions/) forbid medicines |
| **Cooked food, bakeries** | Yes, "Food". Cakes only up to 1 kg | [Yes](https://adloggs.com/case-studies/bakeries-dessert-shops/) | [Yes](https://documenter.getpostman.com/view/30345080/2sA3Qv8B13), a category | [Yes](https://www.shiprocket.in/quick/food-delivery-services/) |
| **Clothes, shoes** | Yes, "Cloth" | [Retail](https://adloggs.com/case-studies/retail-enterprise/) in general | *Not confirmed* | *Not confirmed* |
| **Electronics** | [No laptops, tablets or computers](https://borzodelivery.com/in/terms-and-conditions). Phones: *not confirmed* | *Not confirmed* | *Not confirmed* | [Laptops](https://www.shiprocket.in/quick/laptop-delivery-services/) |
| **Never** | [Alcohol, tobacco, vapes, blades longer than 1.5 inches, flammable goods, living or dead creatures](https://borzodelivery.com/in/terms-and-conditions) | *Not confirmed* | *Not confirmed* | [Alcohol and tobacco](https://www.shiprocket.in/terms-conditions/) |

Adloggs and Prorouting only pass the order on, so in the end the courier they choose decides. No partner says yes to everything in writing.

**What that means for Ezyo.** A new kind of shop starts without riders. The Super Admin switches them on for it when the partner has confirmed its goods. Until then its shops deliver themselves, as today. A shop that may use riders can still sell something that a rider does not take, such as cigarettes in a kirana store. The app shows that list before the booking, and the shop confirms that nothing of it is in the bag.

**Borzo and fresh goods.** The [general terms](https://borzodelivery.com/in/terms-and-conditions) of 8 June 2026 say that dairy, fresh meat, seafood, frozen goods, fruit and vegetables shall not be sent, that a rider may refuse them, and that they travel at the sender's own risk and without cooling. That stands in the part about parcels that may take until the end of the day. The [terms for neighbourhood deliveries](https://borzodelivery.com/in/terms-and-conditions-hyperlocal) do not have it, and only refuse to pay for goods that spoil within 2 to 3 hours. There is also a page for [milk](https://borzodelivery.com/in/cities/milk-delivery-india), and the one for meat is gone. So it is not clear what applies to a quick delivery through the API, or whether a whole fish or chicken counts as a dead creature. That is why we need the answer in writing.

**Medical shops.** An [order of the health ministry](https://www.scconline.com/blog/post/2020/03/27/covid-19-doorstep-delivery-of-drugs-allowed-only-on-receipt-of-prescription-physically-or-through-e-mail/) from March 2020 lets a chemist with a retail licence deliver medicines to the door:

- only inside the district of the shop, and [Greater Hyderabad](https://en.wikipedia.org/wiki/Greater_Hyderabad_Municipal_Corporation) lies in several districts;
- medicines of Schedule H only with a prescription;
- never narcotics or medicines of Schedule H1 and X.

It was written for licensed shops, not for apps. Rules for [selling medicines online](https://www.trumachealthcare.net/online-pharmacy-licence-india/) are still a draft, and a request to withdraw the order is being studied (as of 26 Dec 2026). So someone who knows this law has to answer first whether Ezyo may take such orders, and how the chemist sees the prescription. The app has no place for one today.

## Borzo in detail

**How we get in.**

1. Abdul agrees, and we send Borzo the questions [below](#questions-for-the-partners).
2. We sign up on its [test site](https://borzodelivery.com/in/business-api/doc) and get the test API. That can be the same day.
3. When Borzo has agreed, we build, and test with practice bookings.
4. We email Borzo that it works, and it opens the real API for us. *Not confirmed*: how long that takes.

**An app with many shops.** Every booking has its own pick-up address, and Borzo offers a [main account with several store accounts](https://borzodelivery.com/in/ecommerce-delivery). [Xirify](https://www.prnewswire.com/in/news-releases/xirify-is-on-a-massive-integration-spree-to-bring-a-sustainable-cost-effective-online-shopping-solution-855125003.html), an app for local shops in Pune, announced in April 2022 that it was adding Borzo. But by the [general terms](https://borzodelivery.com/in/terms-and-conditions) and the [terms for neighbourhood deliveries](https://borzodelivery.com/in/terms-and-conditions-hyperlocal) we need Borzo's written permission before we build its service into our software or let others use it. So we ask for that first.

**Area.** The order form gave a price for all 11 trips, on Monday 28 Dec between 1:27 and 1:32 pm. In the same minute a kilometre cost the same everywhere:

| Part of the city | From, to | Price |
|---|---|---|
| Centre | Banjara Hills (GVK One) to Jubilee Hills check post, 6 km | ₹107 |
| Old City | Charminar to Nampally station, 5.9 km | ₹106 |
| North | Secunderabad station to Begumpet metro, 6.6 km | ₹114 |
| North, edge | Kompally to Suchitra, 8.2 km | ₹135 |
| North-west | KPHB metro to Miyapur metro, 4.2 km | ₹86 |
| North-west, edge | Patancheru bus station to Ramachandrapuram station, 7 km | ₹120 |
| West | HITEC City metro to Gachibowli stadium, 7.2 km | ₹122 |
| South, edge | Umdanagar station in Shamshabad to the airport, 9 km | ₹143 |
| South-east | LB Nagar metro to Dilsukhnagar metro, 4 km | ₹84 |
| East | Uppal metro to Tarnaka metro, 5.3 km | ₹99 |
| East, edge | Ghatkesar station to Pocharam, 7 km | ₹120 |

This shows that Borzo takes orders there, not how many riders are around. Only trial orders show that.

**Price.** Up to 5 kg a rider costs ₹50 for the first 2 km and ₹10 for each further km, times a factor that changes during the day. Worked out from the prices in the form:

| | Factor | 2 km | 3 km | 5 km | 8 km |
|---|---|---|---|---|---|
| Sunday 27 Dec, 10:50 pm | 1.00 | ₹50 | ₹60 | ₹80 | ₹110 |
| Monday 28 Dec, 12:35 pm | 1.12 | ₹56 | ₹67 | ₹90 | ₹123 |
| Monday 28 Dec, 1:31 pm | 1.17 | ₹59 | ₹70 | ₹94 | ₹129 |
| Monday 28 Dec, 7:18 pm | 1.00 | ₹50 | ₹60 | ₹80 | ₹110 |

The terms name the time, demand, traffic and weather as reasons for a change. On Monday evening it was at its lowest in all four parts of the city that we tried, but that is only one evening. *Not confirmed*: how high the price can go at busy times. The form adds ₹3 for a text message to the customer, which is in the prices of the 11 trips and which the API can leave out. Above 5 kg the price list adds ₹100, above 10 kg ₹150, above 15 kg ₹200. A delivery within 4 hours, ordered before 4 pm, starts at ₹41.

**Fees.** Borzo bills each delivery. None of its pages names a fee for the account, the test site or the API, but none says that they are free either, so we ask. It also sells [cashback plans](https://borzodelivery.com/in/plans), such as ₹49 for ₹300 back after 25 deliveries in 30 days. *Not confirmed*: whether bookings through the API count.

**A second product for neighbourhood shops.** Borzo also offers businesses [deliveries up to 4 km](https://borzodelivery.com/in/hyperlocal), picked up within 20 minutes, from about ₹45 and without extra fees at busy times. It only comes through its sales team. *Not confirmed*: whether it exists in Hyderabad.

**Papers and tax.** From a person Borzo can ask for an ID and a proof of address. A company gives its registration certificate, PAN, GST certificate if it has one, and a written authorisation for the person who signs. By the terms, companies, partnerships and everyone registered for GST pay the 5% GST on a rider themselves, and other people pay none. An accountant should confirm this.

**No promise of a rider.** The terms leave it open whether a rider is found. On busy days it can take [up to an hour](https://borzodelivery.com/in/faq).

**Waiting, cancelling, the way back.** The first 15 minutes of waiting at the shop are free, every further 15 minutes cost ₹50. Cancelling is free until a rider accepts. After that it can cost up to the full price by the terms; the [cancellation page](https://borzodelivery.com/in/refund-and-cancellation) charges the pick-up fee once the rider is at the shop. When the customer refuses, the way back is charged like another stop. When nobody can be reached, the terms allow up to the full price on top.

**Paying the rider.** An order can say that the rider is paid in cash at the pick-up. So the shop can pay at its counter, and no money goes through Ezyo. The API guide also names a limit above which an order is paid from a balance at Borzo. *Not confirmed*: how high it is.

**Who pays the extra charges.** The cash at the counter covers the price from the booking. Waiting, cancelling after a rider accepted and the way back come on top or later, and Borzo bills them to the account. By its [terms](https://borzodelivery.com/in/terms-and-conditions), an account that owes money cannot book again until it has paid. So with one account for Ezyo, one unpaid charge could stop the riders of all shops. Proposed:

1. **A store account for each shop** under Ezyo's main account, so that Borzo bills the shop itself. *Not confirmed*: whether Borzo bills each store account separately, so that one shop's debt does not stop the others, which papers it needs, and whether it works through the API with one key.
2. **If Borzo does not offer that:** one account for Ezyo. Ezyo pays the extra charges at once and settles them with the shop outside the app, together with the monthly subscription. The [API](https://borzodelivery.com/in/business-api/doc) names the charges for waiting and for the way back of each booking, so Ezyo knows what each shop owes.

**Cash from the customer.** There are two ways, and each needs an agreement with Borzo:

- The rider collects the money and [sends it to the shop](https://borzodelivery.com/in/cod) by bank transfer or wallet, or brings it, within 2 to 3 hours.
- The rider [pays the shop at the pick-up](https://borzodelivery.com/in/different_types_of_orders) and gets the money back at the door.

*Not confirmed*: the fee, the highest amount, and who pays when a rider keeps the money.

**Loss and damage.** The order form protects the goods for ₹4 plus 1.2% of their value, up to ₹50,000. Spoiled food is not covered. *Not confirmed*: what is paid without it, because its pages disagree.

## Services that reach several couriers

| Service | Reaches | What we know | *Not confirmed* |
|---|---|---|---|
| [Adloggs](https://adloggs.com/) | [Shadowfax, Porter, Borzo, Rapido, Ola, Shiprocket, LoadShare, Delhivery](https://adloggs.com/resources/help-center/) and others, depending on the city | Works in [Hyderabad](https://adloggs.com/hyperlocal-delivery-services-in/hyderabad): names HITEC City, Gachibowli, Madhapur, Banjara Hills, Kukatpally, Secunderabad and the Old City. Has pages for every kind of shop [above](#what-may-be-sent) except eggs and electronics. [API](https://adloggs.com/resources/api-documentation/), also meant for ordering apps and marketplaces, with test keys from its dashboard, booking, cancelling, live status, rider's name and phone, cash. The price [depends on the number of orders](https://adloggs.com/resources/help-center/). Paid from a wallet, and money in it is [not paid back](https://adloggs.com/terms-and-conditions/) | How high its price is, a price before booking, minimum, which couriers the API books, how the shop gets cash, which courier takes which goods in which part of the city |
| [Prorouting](https://prorouting.in/) | Uber, Ola, Rapido, Porter, Borzo, Shiprocket Quick, Shadowfax, LoadShare, Delhivery and others | [API](https://documenter.getpostman.com/view/30345080/2sA3Qv8B13) with a price that holds for 15 minutes, a test environment on request, food, grocery and pharmacy as categories, cash if it is switched on. Tries the next courier when one cancels. Bills a platform fee plus the courier's price, or exactly the price it quoted | Hyderabad ([select cities](https://prorouting.in/shipping-delivery) only), how high the fee and the prices are, minimum, papers, fresh goods |
| Shiprocket Quick | [Ola, Borzo, LoadShare and others](https://www.shiprocket.in/blog/hyperlocal-delivery-hyderabad/) | See the tables above | See the tables above |
| [uEngage Flash](https://www.uengage.io/flash) | Rapido, Shadowfax, Porter, LoadShare | Names [meat](https://www.uengage.io/solutions/meat-chicken), grocery shops and pharmacies. ₹3 to ₹5 per delivery on top of the rider, but only [inside a plan for restaurants](https://www.uengage.io/pricing) from ₹21,999 a year | Hyderabad. Its API guide is behind a login |
| [ONDC](https://www.ondc.org/pages/hyperlocal-logistics.html) | More than 75 providers in more than 150 cities | An open network, not a service. Ezyo would connect to it itself, which is more work than using one of the services above | Hyderabad, effort, papers |
| [Pidge](https://pidge.in/) | More than 1,000 delivery partners, by its own words | Handles cash. Shows its product only in a demo | Hyderabad, prices, test environment |

[Shadowfax](https://shadowfax.in/hyperlocal) delivers in more than 60 cities, but shows neither prices nor its API. Adloggs and Prorouting reach it.

**One service for several, or one connection per partner?** In the long run one service is better: when one courier has no rider, the next one may, and there is only one connection to look after. For the start a direct connection is faster, because Borzo's prices, guide and test server are open to everyone. So Borzo first, then one service for the others, and no third connection of our own.

**If Borzo says no** to fresh goods or to an app with many shops, or does not answer within a week (proposed), we start with Adloggs for all shops. It names almost every kind of shop, and one connection is less work than two. If Adloggs cannot show the price before booking, we take Prorouting, as long as it works in Hyderabad. If Borzo only refuses something rarer, such as laptops, those shops go on delivering themselves.

**Paying in advance.** Adloggs, Shiprocket and Porter take the price from a wallet that has to be filled first. Ezyo handles no payments ([ADR-008](decisions/ADR-008-offline-payment-only.md)), so each shop would need its own wallet. The [API of Adloggs](https://adloggs.com/resources/api-documentation/) tells merchants apart, so that may work. *Not confirmed*. With Borzo the shop can pay the rider at its counter.

**Why not the others first?** Shiprocket Quick has no test environment, needs money in a wallet and wants the most customer data. Its pages and its terms disagree about medicines. It is the last fallback. Porter cannot collect cash and only opens its API after a form. Rapido, Uber and Ola offer no way in for Hyderabad today, except perhaps through Adloggs or Prorouting. Uber said in [June 2026](https://india.entrepreneur.com/business-news/uber-invests-in-ondc-to-expand-mobility-and-logistics-access) that it wants to grow its deliveries on ONDC, without naming cities.

## How it works in Ezyo

### Who books the rider

The shop, on the order, while it is Accepted or Preparing. Ezyo never books by itself: the shop pays the rider and knows when the goods are ready. The best moment is when the order is nearly packed, because waiting costs money.

1. The shop taps "Book a rider" and picks the weight: up to 5, 10, 15 or 20 kg.
2. It sees the price of this moment, what the customer pays for the delivery, when the rider can be there, and what a rider does not take.
3. It confirms that the UPI payment has arrived, and books.
4. The server asks for the price once more. If it went up, the shop sees the new price first.

Booking needs `orders.update`, a kind of shop and a shop that Ezyo has switched on, and an order that is delivered, not picked up.

### No rider, or the rider cancels

- **The order stays as it is.** Only the booking changes.
- **No rider after 15 minutes** (a setting, like the other time limits): Ezyo cancels the booking, which is free until a rider accepts. The shop gets a notification and chooses: try again, deliver it itself, or cancel the order with a reason.
- **The rider cancels before the pick-up:** the partner looks for another one, and the 15 minutes start again.
- **The shop cancels the order:** the rider is cancelled too. The shop sees first that this can cost something.
- **The customer is not there or refuses:** the goods come back, and the shop pays the way back, [as proposed above](#borzo-in-detail). Then it cancels the order with a reason. This step, from Out for delivery to Cancelled, does not exist today. The shop pays the customer back by UPI itself, because Ezyo handles no payments ([ADR-008](decisions/ADR-008-offline-payment-only.md)).

### Who pays

The customer pays the delivery fee that was fixed at checkout, and the shop pays the rider. The difference is the shop's cost. Three examples, with the prices from our four checks:

| Distance | The rider costs | The customer pays | The shop adds |
|---|---|---|---|
| 2 km | ₹50 to ₹59 | ₹20 | ₹30 to ₹39 |
| 5 km | ₹80 to ₹94 | ₹20 | ₹60 to ₹74 |
| 5 km, free delivery | ₹80 to ₹94 | ₹0 | ₹80 to ₹94 |

At busy times it can be more, and waiting, cancelling late or the way back come on top. That is a lot for a small order, so the shop decides each time, with both amounts in front of it. It can raise its delivery fee in its settings. Charging the customer the real price would need the partner's price at checkout, and that price can change until the order is packed. So it is not part of the first version.

### Cash or UPI

- **First version: UPI only.** The customer's order page already shows the UPI ID and the QR code of the shop until the order is finished. The shop looks into its UPI app and confirms with a tap that the money is there. Then the rider can go.
- **Orders with cash** are delivered by the shop itself, as today.
- **Later:** the rider sends the cash straight to the shop, or pays the shop at the pick-up. It must not pass through Ezyo.

### Order steps

No new status is needed. The messages of the partner move the order, and the shop can still take each step itself when a message does not arrive.

| At the partner | The order in Ezyo |
|---|---|
| Booked, rider found, rider at the shop | Stays Accepted or Preparing |
| The rider has the goods | Out for delivery |
| Delivered | Delivered, paid by UPI |
| No rider, or cancelled before the pick-up | Stays Accepted or Preparing |
| The goods come back | Stays Out for delivery. When they are in the shop again: Cancelled with a reason (**new step**) |

An order for self pickup ([issue 85](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/85)) never gets a rider. That change touches the same database functions, so it has to be merged before this one is built.

### Tables

- **`rider_booking`** (new): `id, order_id, shop_id, partner, partner_ref?, status, max_weight_kg, quoted_fee, final_fee?, rider_name?, rider_phone?, tracking_url?, booked_by, created_at, search_deadline, picked_up_at?, finished_at?`. An order has at most one open booking. Fees are in paise, and `final_fee` includes waiting, cancelling and the way back.
- **Its status:** `requested, searching, rider_found, at_shop, picked_up, delivered, returning, returned, no_rider, cancelled`.
- **`shop_category`:** `rider_goods?`, the word that the partner uses for these goods, such as "Groceries" or "Medicine". Empty at first, and then no shop of this kind can book a rider.
- **`shop`:** `can_book_riders`, off at first, switched on by the Super Admin. With store accounts, the number of the shop's account at the partner is saved here too.
- **`app_setting`:** `rider_search_timeout_min` = 15.
- **`order_event`:** no actor means the timeout job today. A step that the partner made needs its own mark.
- **Access:** people with `orders.view` read the bookings of their shop, the Super Admin reads all. Customers get the name and phone of the rider and the link for their own order, through a function, while it is on the way. Every change goes through a database function.

### The connection to the partner

- **One small part of the server** talks to the partner: price, book, cancel, look up, read a message. Orders and screens do not know which partner it is, so a second one fits in without changing them.
- **No double bookings.** Borzo does not recognise the same booking sent twice. So Ezyo saves the booking first and sends its own number with it. If the answer gets lost, the server looks for that number before it tries again.
- **Messages from the partner are signed**, see [Borzo's guide](https://borzodelivery.com/in/business-api/doc#order-callback). The server refuses one without the right signature. The same message twice changes nothing, and an old one never overwrites a newer one.
- **A check every minute** asks for the open bookings, in case a message got lost.
- **The keys** (`BORZO_API_KEY`, `BORZO_CALLBACK_SECRET`) live only in Vercel. Previews use Borzo's test server.

### Screens

No mock-ups yet, so they are built from the components in [docs/09](09-design-system.md).

| Screen | What changes |
|---|---|
| Shop: order | "Deliver it yourself" or "Book a rider", the sheet with weight, price and what a rider does not take, then a card with the rider: name, call, status, cancel |
| Shop: list of orders | One line, such as "Rider on the way to you" or "No rider found" |
| Customer: order | Name of the rider, call, and the link to follow, while the order is on the way |
| Super Admin: shop category, shop, settings | The goods per kind of shop, the switch per shop, and the minutes to look for a rider |

### Notifications

| When | Who gets it |
|---|---|
| Rider found, rider at the shop | The people of the shop with order alerts |
| No rider found, rider cancelled, goods come back | The same people, with the sound |
| Out for delivery, Delivered | The customer, as today |

### Customer data

- **What Borzo gets:** the phone number, the address with its place on the map, the landmark as a note, and what is inside in a word, such as "Groceries". The name can stay out. Borzo gets this only when a shop books a rider, and only for that order.
- **With a medical shop, the word "Medicine" says something about a person's health.** `/privacy` has to name that before the first one uses riders.
- **Adloggs and Prorouting need more:** also the name and the pincode, and Adloggs every item with its price. Ezyo does not ask for a pincode today.
- **[docs/06](06-security.md) and `/privacy` have to say so** before the first real booking. The page names no company except Google, so it says "a delivery company".
- **The rider's name and phone are personal data too.** They stay out of the activity log, and a job deletes them 30 days after the delivery (proposed).

## Build issues

They are created after Abdul says yes. **S**: a few files. **M**: one area with its own server rules and tests. **L**: several areas or an outside service.

| # | Issue | Who | Size | Needs |
|---|---|---|---|---|
| 1 | The answers of the three partners in writing, and access to Borzo | Abdul | S | – |
| 2 | Table for bookings, its functions and access rules, the time limit, the new step to Cancelled | Arbaz | M | Self pickup merged |
| 3 | Connection to Borzo: price, booking, cancelling, signed messages, the check every minute | Arbaz | L | 1, 2 |
| 4 | Shop screens: book a rider, the rider card, what to do without a rider | Arbaz | M | 2 |
| 5 | The rider on the customer's order page, and the notifications for the shop | Abdus Samad | M | 2 |
| 6 | Goods per kind of shop, switch per shop and the time limit in Admin | Abdus Samad | S | 2 |
| 7 | Privacy page and docs/06 | Abdus Samad | S | 1 |
| 8 | Trial: one shop, five real orders | Abdul, Arbaz | S | 3 to 7 |
| Later | Cash collected by the rider | Arbaz | M | 8, a written agreement |
| Later | Adloggs or Prorouting as the second partner | Arbaz | M | 8, their answers |
| Later | Medical shops: the prescription in the app | To decide | M | The answer about the law |

If the first partner is not Borzo, issue 3 changes, the address form has to ask for the pincode, and each shop needs its own wallet.

## Open questions for Abdul

1. **May we write to Borzo, Adloggs and Prorouting now**, with the questions below?
2. **May we register on Borzo's test server?** It needs an account and its terms, with a phone number and an email address.
3. **In whose name does the account run, a person or a company?** That decides which papers are needed and who pays the 5% GST. With one company account for all shops, Ezyo pays it.
4. **One account for Ezyo or one per shop, and who pays the extra charges?** The shop pays the rider in cash at its counter. But waiting, cancelling late and the way back are billed to the account. Proposed: a store account for each shop under Ezyo's main account, so that Borzo bills the shop. If Borzo does not offer that, Ezyo pays them and settles with the shop once a month, outside the app. With Adloggs it would be one wallet per shop.
5. **Is it right that the shop pays the difference** between its delivery fee and the price of the rider, and the extra charges?
6. **Is UPI only fine for the first version?**
7. **May a shop cancel an order that is out for delivery** when the goods came back? Today it cannot.
8. **Which shop tries it first?** Proposed: a kirana or grocery shop with packed goods.
9. **Who checks the law on medicines** before the first medical shop sells in Ezyo, with or without riders?

## Questions for the partners

To send once Abdul agrees: [Borzo](https://borzodelivery.com/in/contacts), [Adloggs](https://adloggs.com/company/contact-us/), [Prorouting](https://prorouting.in/contact-us).

**All three**

1. Which of these may our shops send, if they are packed properly: groceries and eggs; milk, fruit, vegetables and frozen goods; raw meat, chicken and fish, also whole; cooked food and cakes; medicines with and without a prescription; clothes and shoes; phones and other electronics? What may never be sent? Please answer in writing, and tell us which terms apply to orders through the API.
2. In which parts of Hyderabad and its suburbs do you have riders all day, and in which not? How long does a pick-up take there?
3. Which papers and which contract do you need from us, and is there a minimum number of orders?
4. Ezyo is an app in which many independent shops sell. May we build your service into it and let these shops use it, and do we get that permission in writing? Can one account book riders for several shops, and can each shop pay for its own riders?
5. What does a delivery of 1, 3 and 5 km cost in Hyderabad, with tax, waiting time and the way back? How high can the price go at busy times, and is there a fixed price for businesses? Does the account, the test access or the API cost anything on top?
6. Can the rider collect cash from the customer? How and when does the shop get it, what does it cost, and who pays when a rider keeps it?
7. How long do you keep the phone number and address of a customer?

**Only Borzo**

8. Can the shop pay the rider in cash at the pick-up when the order comes through the API, and up to which amount? Who gets the bill for waiting, cancelling and the way back then, and when?
9. Can each shop have a store account under our main account, so that you bill the shop itself? Can the others go on booking when one shop owes you something? Which papers does each one need, and does it work through the API with one key?
10. Do you offer your deliveries up to 4 km for businesses in Hyderabad, and through the API?

**Only Adloggs and Prorouting**

11. Which couriers does your API book in which parts of Hyderabad, and which goods does each of them take?
12. What is your own fee per delivery, and can we see the full price before we book?
