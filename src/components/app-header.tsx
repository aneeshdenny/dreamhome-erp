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
    const isActive = (href: string) => pathname ===href;
  return (
    <header className="border-b bg-white">
      <div className="flex h-16 items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>

            <SheetContent side="left" className="w-72">
              <SheetHeader>
                <SheetTitle>
                    <SheetClose asChild>
                        <Link href="/" className="hover:opacity-70 transition-opacity">
                            DreamHome ERP
                        </Link>
                    </SheetClose>
                </SheetTitle>
              </SheetHeader>

              <nav className="mt-8 flex flex-col gap-2">
                <SheetClose asChild>
                    <Link href="/">
                        <Button variant="ghost" className={`"w-full justify-start"
                         ${isActive("/") ? "text-blue-600 font-semibold" : ""}`}>
                            <span className="w-5 text-blue-600 font-bold">
                                {isActive("/") ? "▶" : ""}
                            </span>
                            Dashboard
                        </Button>
                    </Link>
                </SheetClose>

                <SheetClose asChild>
                    <Link href="/expenses">
                        <Button variant="ghost" className={`"w-full justify-start"
                         ${isActive("/expenses") ? "text-blue-600 font-semibold" : ""}`}>
                            <span className="w-5 text-blue-600 font-bold">
                                {isActive("/expenses") ? "▶" : ""}
                            </span>
                            Expenses
                        </Button>
                    </Link>
                </SheetClose>
                
                <SheetClose asChild>
                    <Link href="/funding-sources">
                        <Button variant="ghost" className={`"w-full justify-start"
                         ${isActive("/funding-sources") ? "text-blue-600 font-semibold" : ""}`}>
                            <span className="w-5 text-blue-600 font-bold">
                                {isActive("/funding-sources") ? "▶" : ""}
                            </span>
                            Funding Sources
                        </Button>
                    </Link>
                </SheetClose>

              <SheetClose asChild>
                    <Link href="/loans">
                        <Button variant="ghost" className={`"w-full justify-start"
                         ${isActive("/loans") ? "text-blue-600 font-semibold" : ""}`}>
                            <span className="w-5 text-blue-600 font-bold">
                                {isActive("/loans") ? "▶" : ""}
                            </span>
                            Loans
                        </Button>
                    </Link>
                </SheetClose>

              <SheetClose asChild>
                    <Link href="/contributions">
                        <Button variant="ghost" className={`"w-full justify-start"
                         ${isActive("/contributions") ? "text-blue-600 font-semibold" : ""}`}>
                            <span className="w-5 text-blue-600 font-bold">
                                {isActive("/contributions") ? "▶" : ""}
                            </span>
                            Contributions
                        </Button>
                    </Link>
                </SheetClose>

              <SheetClose asChild>
                    <Link href="/reports">
                        <Button variant="ghost" className={`"w-full justify-start"
                         ${isActive("/reports") ? "text-blue-600 font-semibold" : ""}`}>
                            <span className="w-5 text-blue-600 font-bold">
                                {isActive("/reports") ? "▶" : ""}
                            </span>
                            Reports
                        </Button>
                    </Link>
                </SheetClose>

              <SheetClose asChild>
                    <Link href="/settings">
                        <Button variant="ghost" className={`"w-full justify-start"
                         ${isActive("/settings") ? "text-blue-600 font-semibold" : ""}`}>
                            <span className="w-5 text-blue-600 font-bold">
                                {isActive("/settings") ? "▶" : ""}
                            </span>
                            Settings
                        </Button>
                    </Link>
                </SheetClose>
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