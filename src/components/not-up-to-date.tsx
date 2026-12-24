import { CARD } from "@/components/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Above orders that could not be loaded again. */
export function NotUpToDate({ retry }: { retry: () => void }) {
  return (
    <div className={cn(CARD, "flex items-center gap-3")}>
      <p role="alert" className="flex-1 text-body-md">
        This may be out of date. Check your internet connection.
      </p>
      <Button variant="secondary" size="md" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
