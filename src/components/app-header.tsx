"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  Workflow,
  ChartPie,
  LayoutDashboard,
  ReceiptText,
  HardHat,
  Wallet,
  Landmark,
  Users,
  ChartNoAxesCombined,
  Settings,
  ShieldCheck,
  Menu,
} from "lucide-react";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
  SheetClose,
} from "@/components/ui/sheet";
import { AccessForm } from "./access";

const pages = [
  ["/", "Dashboard", LayoutDashboard],
  ["/planning", "Planning", ChartPie],
  ["/automation", "Automation", Workflow],
  ["/expenses", "Expenses", ReceiptText],
  ["/construction", "Construction", HardHat],
  ["/funding-sources", "Funding sources", Wallet],
  ["/loans", "Loans", Landmark],
  ["/contributions", "Contributions", Users],
  ["/reports", "Reports", ChartNoAxesCombined],
  ["/settings", "Settings", Settings],
  ["/admin", "Administration", ShieldCheck],
] as const;
export function Brand() {
  return (
    <span className="flex items-center gap-2 text-lg font-bold tracking-tight">
      <span className="rounded-xl bg-teal-700 p-2 text-white">
        <House size={21} />
      </span>
      DreamHome{" "}
      <span className="text-xs font-semibold tracking-widest text-teal-700">
        ERP
      </span>
    </span>
  );
}
export function AppHeader({ email, role }: { email: string; role: string }) {
  const current = usePathname();
  function navigation(mobile = false) {
    return (
      <div className="flex h-full flex-col gap-6 overflow-y-auto p-4">
        {!mobile && (
          <Link className="px-1 pt-2" href="/">
            <Brand />
          </Link>
        )}
        <nav aria-label="Main navigation" className="space-y-1">
          {pages.map(([path, name, Icon]) => {
            if(role==="VIEWER" && path==="/automation") return null;
            if (role !== "ADMIN" && (path === "/admin" || path === "/settings"))
              return null;
            const link = (
              <Link
                key={path}
                href={path}
                aria-current={current === path ? "page" : undefined}
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 aria-[current=page]:bg-teal-800 aria-[current=page]:text-white"
              >
                <Icon size={18} />
                {name}
              </Link>
            );
            return mobile ? (
              <SheetClose key={path} asChild>
                {link}
              </SheetClose>
            ) : (
              link
            );
          })}
        </nav>
        <div className="mt-auto space-y-3 border-t pt-4 text-sm">
          <p className="break-all font-medium">{email}</p>
          <p className="text-xs font-semibold tracking-wider text-teal-700">
            {role}
          </p>
          <AccessForm path="session" label="Sign out" />
        </div>
      </div>
    );
  }
  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r bg-white xl:block">
        {navigation()}
      </aside>
      <header className="flex items-center gap-3 border-b bg-white px-4 py-3 xl:hidden">
        <Sheet>
          <SheetTrigger aria-label="Open navigation" className="p-2">
            <Menu />
          </SheetTrigger>
          <SheetContent side="left" className="gap-0">
            <SheetTitle className="px-5 pt-5">
              <Brand />
            </SheetTitle>
            {navigation(true)}
          </SheetContent>
        </Sheet>
        <Link href="/">
          <Brand />
        </Link>
      </header>
    </>
  );
}
