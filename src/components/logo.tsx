import Image from "next/image";

/** White and green, so only use it on navy. */
export function Logo() {
  return (
    <Image src="/ezyo-logo.svg" alt="Ezyo" width={68} height={36} priority />
  );
}
