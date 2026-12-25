"use client";

import { ChevronRight, Plus, UserRound, Users, UserX } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { CARD, CARD_LINK, IconCircle } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { ListPage } from "@/components/list-page";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import type { MyShop } from "@/lib/shop/my-shop";
import { BOXES, loadStaff, ROLES, type StaffMember } from "@/lib/shop/staff";
import { formatPhone } from "@/lib/phone";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { LoadFailed, LoadingRows, ShopGate } from "../shop-gate";
import { StaffForm } from "./staff-form";

const LIST = "/shop/staff";

export function Staff() {
  return (
    <ShopGate title="Staff" backHref="/shop/more" needs="owner">
      {(shop) => <StaffOfShop key={shop.id} shop={shop} />}
    </ShopGate>
  );
}

/** ?add opens the form for someone new, ?person=<id> the one of someone in the list. */
function StaffOfShop({ shop }: { shop: MyShop }) {
  const params = useSearchParams();
  const router = useRouter();
  const showToast = useToast();
  const staff = useLoad(shop.id, () => loadStaff(shop.id));
  const isAdding = params.has("add");
  const openedId = params.get("person");
  const opened = staff.data?.find(({ id }) => id === openedId);

  let content: ReactNode;
  if (isAdding || opened) {
    return (
      <StaffForm
        key={openedId}
        shop={shop}
        member={opened}
        backHref={LIST}
        onDone={(message) => {
          showToast(message);
          staff.reload();
          router.replace(LIST);
        }}
      />
    );
  } else if (staff.status === "loading") {
    content = <LoadingRows />;
  } else if (staff.status === "error") {
    content = (
      <LoadFailed title="We could not load your staff" retry={staff.reload} />
    );
  } else if (openedId) {
    content = (
      <EmptyState
        icon={UserX}
        title="This person is not in your staff"
        subtitle="They may have been removed already."
        action={
          <Button asChild>
            <Link href={LIST}>All staff</Link>
          </Button>
        }
      />
    );
  } else {
    content = <List staff={staff.data} />;
  }

  return (
    <ListPage
      title="Staff"
      backHref={openedId ? LIST : "/shop/more"}
      trailing={
        staff.data && !openedId ? (
          <Button asChild size="md">
            <Link href={`${LIST}?add`}>
              <Plus aria-hidden />
              Add staff
            </Link>
          </Button>
        ) : null
      }
    >
      {content}
    </ListPage>
  );
}

function List({ staff }: { staff: StaffMember[] }) {
  const { profile } = useAuth();

  return (
    <>
      <ul className="flex flex-col gap-3 p-4">
        <li className={cn(CARD, "flex items-center gap-3")}>
          <Person
            name={profile?.name}
            phone={profile?.phone}
            role="Owner"
            can="Can do everything, and always gets order alerts"
          />
        </li>
        {staff.map((member) => (
          <li key={member.id}>
            <Link
              href={`${LIST}?person=${member.id}`}
              className={cn(CARD, CARD_LINK, "flex items-center gap-3")}
            >
              <Person
                name={member.name}
                phone={member.phone}
                role={ROLES.find(({ role }) => role === member.role)?.label}
                can={
                  BOXES.filter(({ box }) => member.boxes.includes(box))
                    .map(({ label }) => label)
                    .join(" · ") || "Can't do anything yet"
                }
              />
              <ChevronRight aria-hidden className="size-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
      {staff.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No staff yet"
          subtitle="Add the people who help you with orders or products."
        />
      ) : null}
    </>
  );
}

type PersonProps = {
  name?: string | null;
  phone?: string;
  role?: string;
  /** What this person may do, in words. */
  can: string;
};

function Person({ name, phone: saved, role, can }: PersonProps) {
  const phone = saved && formatPhone(saved);
  return (
    <>
      <IconCircle icon={UserRound} />
      <span className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
        <span className="text-heading-sm">{name || phone}</span>
        <span className="text-body-md">
          {[role, name ? phone : null].filter(Boolean).join(" · ")}
        </span>
        <span className="text-body-sm text-fg-secondary">{can}</span>
      </span>
    </>
  );
}
