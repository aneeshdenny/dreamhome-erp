"use client";

import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";

export function AppHeader() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href;
  return (
    <header className="border-b bg-white">
      <div className="flex h-16 items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open navigation">
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>

            <SheetContent side="left" className="w-72">
              <SheetHeader>
                <SheetTitle>
                  <SheetClose asChild>
                    <Link
                      href="/"
                      className="hover:opacity-70 transition-opacity"
                    >
                      DreamHome ERP
                    </Link>
                  </SheetClose>
                </SheetTitle>
              </SheetHeader>

              <nav
                aria-label="Main navigation"
                className="grid gap-1 overflow-y-auto p-3"
              >
                {[
                  ["/", "Dashboard"],
                  ["/expenses", "Expenses"],
                  ["/construction", "Vendors & stages"],
                  ["/funding-sources", "Funding Sources"],
                  ["/loans", "Loans"],
                  ["/contributions", "Contributions"],
                  ["/reports", "Reports"],
                  ["/settings", "Settings"],
                ].map(([href, label]) => (
                  <SheetClose key={href} asChild>
                    <Link
                      href={href} data-admin={href==="/settings"?true:undefined}
                      aria-current={isActive(href) ? "page" : undefined}
                      className={`rounded-md px-4 py-2 text-sm font-medium hover:bg-zinc-100 ${isActive(href) ? "bg-teal-50 text-teal-800" : ""}`}
                    >
                      {label}
                    </Link>
                  </SheetClose>
                ))}
              </nav>
            </SheetContent>
          </Sheet>

          <Link
            href="/"
            className="text-xl font-bold hover:opacity-80 transition-opacity"
          >
            DreamHome ERP
          </Link>
        </div>
      </div>
    </header>
  );
}
