"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type { Notice, Profile } from "@/lib/preferences";
import { useT } from "./language";

type Prompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
type State = {
  online: boolean;
  install: Prompt | null;
  installed: boolean;
  notices: Notice[] | null;
  refresh: () => void;
  error: boolean;
  theme: string;
  dark: boolean;
  setMode: (mode: string) => void;
};
const Device = createContext<State | null>(null);
export function useDevice() {
  return useContext(Device)!;
}
export function DeviceProvider({
  user,
  children,
}: {
  user: Profile | null;
  children: ReactNode;
}) {
  const path = usePathname();
  const [online, setOnline] = useState(true);
  const [installed, setInstalled] = useState(false);
  const [install, setInstall] = useState<Prompt | null>(null);
  const [theme, setMode] = useState(user?.theme ?? "system");
  const [dark, setDark] = useState(theme === "dark");
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [error, setError] = useState(false);
  const [version, bump] = useState(0);
  const refresh = useCallback(() => bump((n) => n + 1), []);
  useEffect(() => {
    const prefers = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const active =
        theme === "dark" || (theme === "system" && prefers.matches);
      document.documentElement.classList.toggle("dark", active);
      document.documentElement.style.colorScheme = active ? "dark" : "light";
      setDark(active);
    };
    sync();
    prefers.addEventListener("change", sync);
    try {
      localStorage.setItem("dream-theme", theme);
    } catch {}
    return () => prefers.removeEventListener("change", sync);
  }, [theme]);
  useEffect(() => {
    const connected = () => setOnline(navigator.onLine);
    const savePrompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as Prompt);
    };
    const complete = () => {
      setInstalled(true);
      setInstall(null);
    };
    function detect() {
      if (
        matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone
      )
        complete();
    }
    detect();
    connected();
    if (user)
      try {
        localStorage.setItem("dream-language", user.language);
      } catch {}
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    addEventListener("beforeinstallprompt", savePrompt);
    addEventListener("appinstalled", complete);
    addEventListener("online", connected);
    addEventListener("offline", connected);
    return () => {
      removeEventListener("beforeinstallprompt", savePrompt);
      removeEventListener("appinstalled", complete);
      removeEventListener("offline", connected);
      removeEventListener("online", connected);
    };
  }, [user]);
  useEffect(() => {
    if (!user || !online) return;
    const controller = new AbortController();
    async function load() {
      if (document.hidden) return;
      try {
        const r = await fetch("/api/notifications", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (r.status === 401) {
          location.replace("/login");
          return;
        }
        if (!r.ok) throw Error();
        setNotices((await r.json()).data);
        setError(false);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    const timer = setInterval(load, 60000);
    document.addEventListener("visibilitychange", load);
    return () => {
      clearInterval(timer);
      controller.abort();
      document.removeEventListener("visibilitychange", load);
    };
  }, [user, online, version, path]);
  return (
    <Device.Provider
      value={{
        online,
        install,
        installed,
        notices,
        refresh,
        error,
        theme,
        dark,
        setMode,
      }}
    >
      {children}
    </Device.Provider>
  );
}

export function Install() {
  const { installed, install } = useDevice();
  const [dismissed, setDismissed] = useState(false);
  const t = useT();
  if (installed) return <p>{t("Installed")}</p>;
  if (!install || dismissed)
    return (
      <p className="text-sm leading-6 text-slate-600">
        {t(
          "On iPhone or iPad, use Share → Add to Home Screen. On other devices, use Install app in your browser menu.",
        )}
      </p>
    );
  return (
    <button
      className="action"
      onClick={async () => {
        try {
          await install.prompt();
          await install.userChoice;
        } finally {
          setDismissed(true);
        }
      }}
    >
      {t("Install app")}
    </button>
  );
}
