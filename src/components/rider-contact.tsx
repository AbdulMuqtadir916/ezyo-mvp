import { MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";

type RiderContactProps = {
  name: string | null | undefined;
  phone: string;
  /** Where the delivery partner shows the rider on a map. */
  trackingUrl: string | null | undefined;
};

/** Who the rider is, with a call, and the way on the map. */
export function RiderContact({ name, phone, trackingUrl }: RiderContactProps) {
  return (
    <>
      <div className="wrap-anywhere">
        <p className="text-heading-sm">{name}</p>
        <p className="text-body-md">{phone}</p>
      </div>
      <div className="flex gap-3">
        <Button asChild variant="secondary" size="md" className="flex-1 px-3">
          <a href={`tel:${phone}`}>
            <Phone aria-hidden />
            Call rider
          </a>
        </Button>
        {trackingUrl ? (
          <Button asChild variant="secondary" size="md" className="flex-1 px-3">
            <a href={trackingUrl} target="_blank" rel="noreferrer">
              <MapPin aria-hidden />
              Follow rider <span className="sr-only">(opens in a new tab)</span>
            </a>
          </Button>
        ) : null}
      </div>
    </>
  );
}
