import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-lg whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-app disabled:pointer-events-none aria-disabled:pointer-events-none",
  {
    variants: {
      variant: {
        primary:
          "bg-primary-500 font-bold text-on-primary shadow-cta focus-visible:ring-primary-500/40 active:bg-primary-600 active:shadow-none disabled:bg-primary-500/20 disabled:text-on-primary/35 disabled:shadow-none",
        navy: "bg-app font-semibold text-fg shadow-md focus-visible:ring-fg/50 active:bg-app-pressed disabled:bg-app/25 disabled:text-fg/35 disabled:shadow-none",
        secondary:
          "border border-line-strong bg-surface-2 text-fg focus-visible:ring-fg/50 active:bg-surface-3 disabled:border-line disabled:bg-surface-1 disabled:text-fg-disabled",
        tertiary:
          "text-primary-500 focus-visible:ring-primary-500/40 active:bg-primary-500/8 disabled:text-fg-disabled",
        destructive:
          "border border-error/40 bg-error/15 font-semibold text-error focus-visible:ring-error/50 active:border-error/60 active:bg-error/25 disabled:border-error/12 disabled:bg-error/6 disabled:text-error/35",
      },
      size: {
        xl: "h-14 px-7 text-heading-sm [&_svg]:size-5",
        lg: "h-13 px-6 text-label-lg [&_svg]:size-5",
        md: "h-11 px-5 text-label-md [&_svg]:size-4.5",
        sm: "h-9 px-4 text-label-sm [&_svg]:size-4",
        // Only for dense admin tables: too small for touch.
        xs: "h-7 px-3 text-label-sm [&_svg]:size-3.5",
        icon: "size-11 [&_svg]:size-5",
      },
    },
    defaultVariants: { variant: "primary", size: "lg" },
  },
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> &
  (
    | { asChild?: false; loading?: boolean }
    // asChild styles its child, for example a Link. It cannot show a spinner.
    | { asChild: true; loading?: never }
  );

export function Button({
  className,
  variant,
  size,
  asChild,
  loading = false,
  disabled,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);

  if (asChild) {
    return (
      <Slot className={classes} {...props}>
        {children}
      </Slot>
    );
  }

  // Loading uses aria-disabled, so the button keeps its colour and its focus.
  return (
    <button
      type={type}
      className={cn(classes, loading && "opacity-80")}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      {...props}
      onClick={loading ? (event) => event.preventDefault() : props.onClick}
    >
      {loading ? (
        <>
          <span className="absolute inset-0 flex items-center justify-center">
            <LoaderCircle aria-hidden className="animate-spin" />
          </span>
          <span className="inline-flex items-center gap-2 opacity-0">
            {children}
          </span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
