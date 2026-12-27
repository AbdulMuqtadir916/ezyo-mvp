import { cn } from "@/lib/utils";

/** Google wants its name under what it found. The words, the grey and the size are its rules. */
export const GoogleMapsName = ({ className }: { className?: string }) => (
  <p
    translate="no"
    className={cn("text-body-sm whitespace-nowrap text-google-maps", className)}
  >
    Google Maps
  </p>
);
