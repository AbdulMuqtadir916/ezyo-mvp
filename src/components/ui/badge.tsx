import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex h-5.5 items-center rounded-full px-2 text-label-sm whitespace-nowrap",
  {
    variants: {
      variant: {
        open: "bg-primary-100 text-primary-800",
        closed: "bg-neutral-200 text-neutral-600",
        new: "bg-app text-fg",
        freeDelivery: "bg-primary-50 text-primary-800",
        // How an order is doing.
        going: "bg-primary-100 text-primary-800",
        waiting: "bg-warning-light text-warning-dark",
        // In the shop, until someone answers it.
        newOrder: "bg-primary-500 text-on-primary",
        ended: "bg-neutral-200 text-neutral-600",
        // Its background is the darker red of the light screens.
        discount: "bg-error text-app",
        outOfStock: "bg-warning-light text-warning-dark",
      },
    },
  },
);

type BadgeProps = ComponentProps<"span"> &
  Required<Pick<VariantProps<typeof badgeVariants>, "variant">>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
