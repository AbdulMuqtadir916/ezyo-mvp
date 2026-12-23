export default function ShopLayout({ children }: LayoutProps<"/shop">) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">{children}</div>
  );
}
