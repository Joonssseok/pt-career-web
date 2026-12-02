"use client";

import * as Popover from "@radix-ui/react-popover";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

export function MobileSiteMenu({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label="사이트 메뉴"
        className="group grid size-tap shrink-0 place-items-center rounded-lg text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-primary sm:hidden"
      >
        <svg
          aria-hidden="true"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        >
          <path
            className="group-data-[state=open]:hidden"
            d="M4 6h16M4 12h16M4 18h16"
          />
          <path
            className="hidden group-data-[state=open]:block"
            d="m6 6 12 12M18 6 6 18"
          />
        </svg>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="사이트 메뉴"
          align="end"
          sideOffset={16}
          collisionPadding={12}
          className="z-50 w-60 max-w-[calc(100vw-1.5rem)] max-h-(--radix-popover-content-available-height) overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg sm:hidden"
          onClick={(event) => {
            if (
              event.target instanceof Element &&
              event.target.closest("a[href]")
            ) {
              setOpen(false);
            }
          }}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
