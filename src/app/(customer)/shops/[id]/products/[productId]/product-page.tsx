"use client";

import { Package } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { BAR, BarText, BottomBar } from "@/components/bottom-bar";
import { EmptyState } from "@/components/empty-state";
import { LoadFailed, LoadingCards } from "@/components/signed-in";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WithAddress } from "@/components/with-address";
import { canGoBack } from "@/lib/can-go-back";
import type { Address } from "@/lib/customer/addresses";
import {
  isId,
  loadMoreLike,
  loadProduct,
  loadShop,
  type ShopItem,
} from "@/lib/customer/browse";
import { linesOf, useCart } from "@/lib/customer/cart";
import type { NearbyShop } from "@/lib/customer/nearby-shops";
import { cardPrice, countText } from "@/lib/customer/price";
import { formatPaise } from "@/lib/money";
import {
  isOutOfStock,
  photosOf,
  type ProductDetails,
} from "@/lib/shop/catalogue";
import { useLoad } from "@/lib/use-load";
import { usePageUrl } from "@/lib/use-page-url";
import { cn } from "@/lib/utils";
import { CartBar } from "../../cart-bar";
import { ProductCard } from "../../catalogue";
import {
  ChoiceChips,
  ChoiceStepper,
  useChoice,
  WeightNote,
  type Choice,
} from "../../choice";
import { ClosedNotice, Frame, NoPage, NoShop } from "../../frame";
import { Photos, showPhoto } from "./photos";

export function ProductPage() {
  const { params } = usePageUrl<{ id: string; productId: string }>();
  const { id, productId } = params;
  if (!isId(id) || !isId(productId)) return <NoPage />;
  return (
    <WithAddress frame={ProductFrame}>
      {(address) => (
        <Product shopId={id} productId={productId} address={address} />
      )}
    </WithAddress>
  );
}

type ProductFrameProps = { title?: string; children: ReactNode };

/** Goes back to the list at the same place, or to the shop for someone who opened a link. */
function ProductFrame({ title, children }: ProductFrameProps) {
  const { id } = usePageUrl<{ id: string }>().params;
  const router = useRouter();
  const shop = `/shops/${id}`;
  return (
    <Frame
      title={title}
      backHref={shop}
      onBack={() => (canGoBack() ? router.back() : router.push(shop))}
    >
      {children}
    </Frame>
  );
}

type ProductProps = { shopId: string; productId: string; address: Address };

function Product({ shopId, productId, address }: ProductProps) {
  const shop = useLoad(`${shopId} ${address.id}`, () =>
    loadShop(shopId, address),
  );
  const item = useLoad(`${shopId} ${productId}`, () =>
    loadProduct(shopId, productId),
  );

  if (!shop.data) {
    return <NoShop shop={shop} address={address} frame={ProductFrame} />;
  }
  return (
    <ProductFrame title={shop.data.name}>
      {item.status === "loading" ? (
        <LoadingCards />
      ) : item.status === "error" ? (
        <LoadFailed title="We could not load this item" retry={item.reload} />
      ) : item.data?.product_details ? (
        <Details
          shop={shop.data}
          address={address}
          item={item.data}
          product={item.data.product_details}
        />
      ) : (
        <EmptyState
          icon={Package}
          title="This item is not available"
          subtitle="The shop may have removed or hidden it."
          action={
            <Button asChild>
              <Link href={`/shops/${shopId}`}>See all items</Link>
            </Button>
          }
        />
      )}
    </ProductFrame>
  );
}

type DetailsProps = {
  shop: NearbyShop;
  address: Address;
  item: ShopItem;
  product: ProductDetails;
};

function Details({ shop, address, item, product }: DetailsProps) {
  const cart = useCart(shop.id);
  const lines = linesOf(cart.lines, item);
  const choice = useChoice(product, lines, lines[0]?.sizeId);
  const row = useRef<HTMLUListElement>(null);
  const photos = photosOf(item);
  const isOut = isOutOfStock(product);
  const canOrder = shop.is_open && !isOut;
  const isInCart = choice.inCart === choice.amount;

  const putInCart = () => {
    cart.setLine({
      productId: item.id,
      sizeId: choice.size?.id ?? null,
      mode: product.variant_mode,
      amount: choice.amount,
    });
    choice.followCart();
  };

  return (
    <div className="flex flex-1 flex-col md:grid md:flex-none md:grid-cols-2 md:items-start lg:grid-cols-[minmax(0,1fr)_28rem]">
      {shop.is_open ? null : <ClosedNotice className="md:col-span-2" />}
      <Photos name={item.name} paths={photos} row={row} />
      {/* "contents" keeps the bar at the bottom of the whole page on a phone. */}
      <div className="contents md:block">
        <div className="flex flex-col gap-5 p-4">
          <Title item={item} product={product} choice={choice} isOut={isOut} />
          <ChoiceChips
            product={product}
            choice={choice}
            onSize={({ image_url }) => {
              // Also away from the photo of another size.
              if (image_url || choice.size?.image_url) {
                showPhoto(
                  row.current,
                  image_url ? photos.indexOf(image_url) : 0,
                );
              }
            }}
          />
          {canOrder && choice.isComplete ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-label-md text-fg-secondary">
                  {product.weight_config ? "Or set it exactly" : "How many"}
                </p>
                <ChoiceStepper
                  name={item.name}
                  product={product}
                  choice={choice}
                />
              </div>
              {product.weight_config ? <WeightNote /> : null}
            </>
          ) : null}
          <p role="status" className="sr-only">
            {isInCart ? "In your cart" : ""}
          </p>
        </div>
        <BottomBar className="order-last md:static md:pt-0">
          {canOrder && !isInCart ? (
            <AddBar product={product} choice={choice} onAdd={putInCart} />
          ) : (
            <CartBar shopId={shop.id} address={address} />
          )}
        </BottomBar>
      </div>
      <MoreLike shop={shop} item={item} />
    </div>
  );
}

type TitleProps = {
  item: ShopItem;
  product: ProductDetails;
  choice: Choice;
  isOut: boolean;
};

function Title({ item, product, choice, isOut }: TitleProps) {
  const { unit, price, isFrom, mrp, percentOff } = cardPrice(
    product,
    choice.size,
  );
  return (
    <div className="flex flex-col gap-1 wrap-anywhere">
      {product.brand ? (
        <p className="text-body-md text-fg-secondary">{product.brand}</p>
      ) : null}
      <h2 className="text-heading-xl">{item.name}</h2>
      {product.variant_mode === "none" ? (
        <p className="text-body-md text-fg-secondary">{unit}</p>
      ) : null}
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-md text-fg-secondary">
        <span
          className={cn(
            "text-heading-lg font-bold",
            isOut ? "text-fg-secondary" : "text-fg-brand",
          )}
        >
          {isFrom ? "from " : ""}
          {formatPaise(price)}
        </span>
        {product.weight_config ? unit : null}
        {mrp ? (
          <span>
            MRP <s>{formatPaise(mrp)}</s>
          </span>
        ) : null}
        {isOut ? (
          <Badge variant="outOfStock">Out of stock</Badge>
        ) : percentOff > 0 ? (
          <Badge variant="discount">−{percentOff}%</Badge>
        ) : null}
      </p>
    </div>
  );
}

type AddBarProps = {
  product: ProductDetails;
  choice: Choice;
  onAdd: () => void;
};

function AddBar({ product, choice, onAdd }: AddBarProps) {
  const { size, amount, inCart, total, isComplete } = choice;

  if (!isComplete) {
    const { price, isFrom } = cardPrice(product);
    return (
      // As high as with a button.
      <div className={cn(BAR, "min-h-21")}>
        <BarText
          title="Choose a size"
          note={`${isFrom ? "from " : ""}${formatPaise(price)}`}
        />
      </div>
    );
  }
  const count = product.weight_config
    ? `${amount} ${product.weight_config.unit}`
    : countText(amount, product.unit);
  return (
    <div className={BAR}>
      <BarText
        title={formatPaise(total)}
        note={size ? `${size.label}, ${count}` : count}
      />
      <Button onClick={onAdd}>
        {inCart === undefined ? "Add to cart" : "Update cart"}
      </Button>
    </div>
  );
}

type MoreLikeProps = { shop: NearbyShop; item: ShopItem };

/** An extra: without it the page is complete too, so it says nothing when it can't load. */
function MoreLike({ shop, item }: MoreLikeProps) {
  const more = useLoad(`${item.id} ${item.parent_id}`, () =>
    loadMoreLike(shop.id, item),
  );
  if (!more.data || more.data.items.length === 0) return null;
  const { category, items } = more.data;
  const title = category ? `More in ${category}` : `More from ${shop.name}`;

  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col gap-3 pt-2 pb-4 md:col-span-2 md:p-4"
    >
      <h2 className="px-4 text-heading-lg wrap-anywhere md:px-0">{title}</h2>
      <ul className="-my-1 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:grid md:grid-cols-4 md:gap-4 md:overflow-visible md:px-0">
        {items.map((one) => (
          <li key={one.id} className="w-36 shrink-0 snap-start md:w-auto">
            <ProductCard item={one} shopId={shop.id} isOpen={shop.is_open} />
          </li>
        ))}
      </ul>
    </section>
  );
}
