import Image from "next/image";
import { photoUrl } from "@/lib/shop/photos";

type UpiDetailsProps = {
  shopName: string;
  upiId: string | null;
  /** A path in the storage, like the photos. */
  qrPath: string | null;
};

export function UpiDetails({ shopName, upiId, qrPath }: UpiDetailsProps) {
  return (
    <div className="flex items-center gap-4 rounded-lg border border-line bg-surface-1 p-4">
      {qrPath ? (
        <Image
          src={photoUrl(qrPath)}
          alt={`UPI QR code of ${shopName}`}
          width={120}
          height={120}
          unoptimized
          className="size-30 shrink-0 rounded-md"
        />
      ) : null}
      {upiId ? (
        <p className="min-w-0 text-body-md">
          UPI ID of the shop
          <span className="block text-heading-sm break-all select-all">
            {upiId}
          </span>
        </p>
      ) : null}
    </div>
  );
}
