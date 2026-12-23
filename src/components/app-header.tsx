"use client";
import { useState, useEffect } from "react";
import { avatarClass, initials, type Profile } from "@/lib/preferences";
import { useDevice } from "./mobile/device";
import { useT } from "./mobile/language";
import { saveSettings } from "./mobile/profile";
import { Quick, Palette } from "./mobile/actions";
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
  Search,
  Bell,
  Plus,
  Sun,
  Moon,
  UserRound,
  CloudOff,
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
  ["/notifications", "Notifications", Bell],
  ["/profile", "My profile", UserRound],
  ["/settings", "Settings", Settings],
  ["/admin", "Administration", ShieldCheck],
] as const;
export function Brand() {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap text-lg font-bold tracking-tight">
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
export function AppHeader({
  user,
  projectId,
}: {
  user: Profile;
  projectId?: string;
}) {
  const t = useT();
  const current = usePathname();
  const { dark, setMode, theme, online, notices } = useDevice();
  const [modal, setModal] = useState<"search" | "quick" | null>(null);
  const [warning, setWarning] = useState("");
  const [changing, setChanging] = useState(false);
  const visible = pages.filter(
    ([path]) =>
      !(user.role === "VIEWER" && path === "/automation") &&
      !(user.role !== "ADMIN" && ["/admin", "/settings"].includes(path)),
  );
  const canWrite = user.role !== "VIEWER";
  const unread = notices?.filter((r) => !r.read).length ?? 0;
  const name = user.displayName || user.email;
  const close = () => setModal(null);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !e.altKey
      ) {
        e.preventDefault();
        if (!document.querySelector('[role="dialog"]') && navigator.onLine)
          setModal("search");
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  async function mode() {
    const next = dark ? "light" : "dark";
    setChanging(true);
    setMode(next);
    setWarning("");
    try {
      await saveSettings({ theme: next });
    } catch {
      setWarning(t("Unable to save"));
      setMode(theme);
    } finally {
      setChanging(false);
    }
  }
  function navigation(mobile = false) {
    return (
      <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
        {!mobile && (
          <Link className="py-2" href="/">
            <Brand />
          </Link>
        )}
        <nav aria-label={t("Main navigation")} className="space-y-0.5">
          {visible.map(([path, label, Icon]) => {
            const link = (
              <Link
                key={path}
                href={path}
                aria-current={current === path ? "page" : undefined}
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 aria-[current=page]:bg-teal-800 aria-[current=page]:text-white"
              >
                <Icon className="shrink-0" size={18} />
                {t(label)}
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
        <div className="mt-auto space-y-2 border-t pt-3 text-sm">
          <a
            href="/offline.html"
            className="flex items-center gap-2 py-2 text-teal-800"
          >
            <CloudOff size={17} />
            {t("Offline access")}
          </a>
          <p className="truncate font-medium">{name}</p>
          <p className="text-xs font-semibold text-teal-700">{t(user.role)}</p>
          <AccessForm path="session" label={t("Sign out")} />
        </div>
      </div>
    );
  }
  const quick = (
    <button
      type="button"
      className="action gap-2"
      aria-label={t("Quick expense")}
      onClick={() => setModal("quick")}
    >
      <Plus size={19} />
      <span className="hidden sm:inline">{t("Quick expense")}</span>
    </button>
  );
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r bg-card xl:block">
        {navigation()}
      </aside>
      <header className="app-tools sticky top-0 z-30 flex items-center gap-1 border-b bg-card px-3 py-2 sm:gap-3 sm:px-6 xl:ml-60">
        <div className="xl:hidden">
          <Sheet>
            <SheetTrigger aria-label={t("Open navigation")} className="tool">
              <Menu size={20} />
            </SheetTrigger>
            <SheetContent side="left" className="gap-0">
              <SheetTitle className="px-5 pt-5">
                <Brand />
              </SheetTitle>
              {navigation(true)}
            </SheetContent>
          </Sheet>
        </div>
        <Link className="mr-auto hidden lg:block xl:hidden" href="/">
          <Brand />
        </Link>
        <button
          className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border bg-slate-50 px-3 text-sm text-slate-600 sm:max-w-sm"
          aria-label={t("Search")}
          onClick={() => setModal("search")}
        >
          <Search className="shrink-0" size={18} />
          <span className="truncate">{t("Search")}</span>
          <kbd className="ml-auto hidden rounded border bg-card px-2 py-0.5 text-xs sm:inline">
            ⌘ K
          </kbd>
        </button>
        <div className="ml-auto hidden sm:block">{canWrite && quick}</div>
        <button
          className="tool"
          disabled={changing}
          aria-label={t(dark ? "Use light mode" : "Use dark mode")}
          onClick={mode}
        >
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        <Link
          href="/notifications"
          aria-label={t("Notifications") + " (" + unread + ")"}
          className="tool relative"
        >
          <Bell size={20} />
          {unread > 0 && (
            <span className="absolute top-0 right-0 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Link>
        <Link
          href="/profile"
          aria-label={t("My profile")}
          className={
            "grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold text-white " +
            avatarClass(user.avatar)
          }
        >
          {initials(name)}
        </Link>
      </header>
      {(!online || warning) && (
        <a
          href="/offline.html"
          className="bg-amber-50 p-3 text-center text-sm text-amber-900 xl:ml-60"
        >
          {online ? warning : t("Offline") + " · " + t("Offline access")} →
        </a>
      )}
      <nav className="mobile-tabs fixed inset-x-0 bottom-0 z-30 flex items-center justify-evenly gap-1 border-t bg-card px-1 pt-1 sm:hidden">
        {(
          [
            ["/", "Home", House],
            ["/expenses", "Expenses", ReceiptText],
            ["quick", "New", Plus],
            ["/construction", "Construction", HardHat],
            ["/profile", "Profile", UserRound],
          ] as const
        ).map(([href, label, Icon]) =>
          href === "quick" ? (
            canWrite && <div key={href}>{quick}</div>
          ) : (
            <Link
              key={href}
              href={href}
              className="grid min-h-12 min-w-0 flex-1 place-items-center gap-1 py-1 text-[11px] text-slate-600 aria-[current=page]:font-semibold aria-[current=page]:text-teal-700"
              aria-current={current === href ? "page" : undefined}
            >
              <Icon size={20} />
              <span className="max-w-full truncate">{t(label)}</span>
            </Link>
          ),
        )}
      </nav>
      {modal === "search" && (
        <Palette
          pages={visible.map(([href, name]) => ({ href, name, kind: "Page" }))}
          close={close}
        />
      )}
      {modal === "quick" && canWrite && (
        <Quick owner={user.id} projectId={projectId} close={close} />
      )}
    </>
  );
}
