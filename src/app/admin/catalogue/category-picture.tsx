import { Store } from "lucide-react";
import Image from "next/image";
import type { ShopCategory } from "@/lib/admin/categories";
import { categoryImage } from "@/lib/customer/category-image";

/** The picture of a kind of shop, at the start of a card. */
export function CategoryPicture({ category }: { category: ShopCategory }) {
  const image = categoryImage(category.name, category.image_url);
  return (
    <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-2">
      {image ? (
        <Image
          src={image}
          alt=""
          width={56}
          height={56}
          unoptimized
          className="size-full object-cover"
        />
      ) : (
        <Store aria-hidden className="size-6" />
      )}
    </span>
  );
}
