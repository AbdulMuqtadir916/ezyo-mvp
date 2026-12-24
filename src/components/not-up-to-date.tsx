import { Button } from "@/components/ui/button";

/** Above orders that could not be loaded again. */
export function NotUpToDate({ retry }: { retry: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line bg-surface-1 p-4 light:rounded-xl light:bg-app">
      <p role="alert" className="flex-1 text-body-md">
        This may be out of date. Check your internet connection.
      </p>
      <Button variant="secondary" size="md" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
