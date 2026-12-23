export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col">{children}</div>
  );
}
