"use client";

import { Copy } from "lucide-react";
import Image from "next/image";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { photoUrl } from "@/lib/shop/photos";

type UpiDetailsProps = {
  shopName: string;
  upiId: string | null;
  /** A path in the storage, like the photos. */
  qrPath: string | null;
  /** How to pay, or why to wait. */
  note?: string;
};

export function UpiDetails({ shopName, upiId, qrPath, note }: UpiDetailsProps) {
  const showToast = useToast();

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("UPI ID copied");
    } catch {
      showToast("Hold the UPI ID to copy it");
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-1 p-4">
      <div className="flex items-center gap-4">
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
          <div className="flex min-w-0 flex-col items-start gap-2">
            <p className="text-body-md">
              UPI ID of the shop
              <span className="block text-heading-sm break-all select-all">
                {upiId}
              </span>
            </p>
            <Button
              variant="secondary"
              size="md"
              aria-label="Copy UPI ID"
              onClick={() => void copy(upiId)}
            >
              <Copy aria-hidden />
              Copy
            </Button>
          </div>
        ) : null}
      </div>
      {note ? <p className="text-body-md">{note}</p> : null}
    </div>
  );
}
