import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main
      aria-busy
      className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4"
    >
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
    </main>
  );
}
