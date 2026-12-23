"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  avatarClass,
  avatars,
  initials,
  themes,
  type Profile,
} from "@/lib/preferences";
import { Panel } from "@/components/finance";
import { useT } from "./language";
import { Install, useDevice } from "./device";

export async function saveSettings(values: Partial<Profile>) {
  const response = await fetch("/api/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
  });
  if (!response.ok) throw Error();
  if (values.language)
    document.cookie =
      "dream_language=" +
      values.language +
      "; Path=/; Max-Age=31536000; SameSite=Lax";
}

export function Settings({ user }: { user: Profile }) {
  const { theme, setMode } = useDevice();
  const router = useRouter();
  const t = useT();
  const [color, setColor] = useState(user.avatar);
  const [name, setName] = useState(user.displayName ?? "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title={t("My profile")}>
        <div className="flex items-center gap-4">
          <span
            className={
              "grid size-14 shrink-0 place-items-center rounded-full text-xl font-semibold text-white " +
              avatarClass(color)
            }
          >
            {initials(name.trim() || user.email)}
          </span>
          <div className="min-w-0">
            <p className="break-all font-medium">{user.email}</p>
            <p className="text-sm text-teal-800">{t(user.role)}</p>
          </div>
        </div>
        <form
          className="grid gap-4 text-sm"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const data = new FormData(e.currentTarget);
            setBusy(true);
            setMessage("");
            const language = String(data.get("language"));
            try {
              await saveSettings({
                displayName: name,
                avatar: color,
                language,
                theme: String(data.get("theme")),
              });
              if (language !== user.language) {
                location.reload();
                return;
              }
              setMode(String(data.get("theme")));
              setMessage("Saved.");
              router.refresh();
            } catch {
              setMessage("Unable to save");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="grid gap-1.5">
            {t("Display name")}
            <input
              className="control"
              maxLength={60}
              name="displayName"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <fieldset>
            <legend>{t("Avatar color")}</legend>
            <div className="mt-2 flex gap-3">
              {Object.keys(avatars).map((item) => (
                <button
                  type="button"
                  key={item}
                  aria-pressed={color === item}
                  aria-label={t(item)}
                  className={
                    "size-10 rounded-full text-white aria-pressed:ring-2 aria-pressed:ring-teal-600 aria-pressed:ring-offset-2 " +
                    avatarClass(item)
                  }
                  onClick={() => setColor(item)}
                >
                  {color === item ? "✓" : ""}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-1.5">
            {t("Language")}
            <select
              className="control"
              name="language"
              defaultValue={user.language}
            >
              <option value="en">English</option>
              <option value="ml">മലയാളം</option>
            </select>
          </label>
          <label className="grid gap-1.5">
            {t("Theme")}
            <select
              key={theme}
              className="control"
              name="theme"
              defaultValue={theme}
            >
              {themes.map((v) => (
                <option key={v} value={v}>
                  {t(v[0].toUpperCase() + v.slice(1))}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button className="action" disabled={busy}>
              {t("Save profile")}
            </button>
            <span role="status">{t(message)}</span>
          </div>
        </form>
      </Panel>
      <div className="space-y-5">
        <Panel title={t("Install DreamHome")}>
          <Install />
        </Panel>
        <Panel title={t("Device notifications")}>
          <PushControl />
        </Panel>
        <Panel title={t("Offline access")}>
          <p className="text-sm leading-6">
            {t(
              "Save a passphrase-protected copy on a trusted device and draft expenses without a connection.",
            )}
          </p>
          <a href="/offline.html" className="action">
            {t("Offline access")}
          </a>
        </Panel>
      </div>
    </div>
  );
}

async function post(data: object) {
  const r = await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw Error();
  return r.json();
}
function PushControl() {
  const t = useT();
  const [device, setDevice] = useState("");
  const [publicKey, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Checking device…");
  useEffect(() => {
    let alive = true;
    async function init() {
      if (
        !(
          "serviceWorker" in navigator &&
          "PushManager" in window &&
          "Notification" in window
        )
      )
        return setMessage(
          "Push is unavailable in this browser. Try the installed app.",
        );
      const id = localStorage.getItem("dream-device") ?? "";
      const config = await fetch("/api/push?device=" + encodeURIComponent(id), {
        cache: "no-store",
      }).then((r) => r.json());
      const reg = await navigator.serviceWorker.getRegistration();
      const existing = await reg?.pushManager.getSubscription();
      if (!alive) return;
      setDevice(config.status && existing ? id : "");
      setKey(config.publicKey ?? "");
      setMessage(
        !config.publicKey
          ? "Push setup is required on the server."
          : Notification.permission === "denied"
            ? "Allow notifications in browser settings."
            : config.status === "FAILED"
              ? "Delivery failed"
              : "",
      );
    }
    init().catch(() => setMessage("Could not update this device. Try again."));
    return () => {
      alive = false;
    };
  }, []);
  async function toggle() {
    setBusy(true);
    try {
      if (!device && (await Notification.requestPermission()) !== "granted") {
        setMessage("Allow notifications in browser settings.");
        return;
      }
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const current = await reg.pushManager.getSubscription();
      if (device) {
        await post({ remove: true, id: device });
        if (current) await current.unsubscribe();
        localStorage.removeItem("dream-device");
        setDevice("");
      } else {
        if (current) await current.unsubscribe();
        const subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: publicKey,
        });
        try {
          const result = await post({ subscription, publicKey, consent: true });
          localStorage.setItem("dream-device", result.device);
          setDevice(result.device);
        } catch {
          await subscription.unsubscribe();
          throw Error();
        }
      }
      setMessage("");
    } catch {
      setMessage("Could not update this device. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid justify-items-start gap-3 text-sm leading-6">
      <p>
        {t(
          "Get one private reminder after 9 am IST when you have unread alerts. No amounts appear on the lock screen.",
        )}
      </p>
      {(publicKey || device) && (
        <button
          type="button"
          className="action"
          onClick={toggle}
          disabled={busy}
        >
          {t(device ? "Disable push" : "Enable push")}
        </button>
      )}
      <span role="status">{t(message)}</span>
    </div>
  );
}
