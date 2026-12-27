import { CARD } from "@/components/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type NotUpToDateProps = {
  /** For when there is nothing to show instead. */
  problem?: string;
  retry: () => void;
};

/** Above orders that could not be loaded again. */
export function NotUpToDate({
  problem = "This may be out of date.",
  retry,
}: NotUpToDateProps) {
  return (
    <div className={cn(CARD, "flex items-center gap-3")}>
      <p role="alert" className="flex-1 text-body-md">
        {problem} Check your internet connection.
      </p>
      <Button variant="secondary" size="md" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
