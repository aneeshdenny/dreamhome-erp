// The shell is public. Its sole financial record in storage is an encrypted,
// user-enabled snapshot. Keys are held in memory only while unlocked.
const strings = {
  offline: ["Offline access", "ഓഫ്‌ലൈൻ ഉപയോഗം"],
  return: ["Open app", "ആപ്പ് തുറക്കുക"],
  lock: ["Lock", "പൂട്ടുക"],
  refresh: ["Refresh from server", "വിവരങ്ങൾ പുതുക്കുക"],
  setup: ["Save an offline copy", "ഓഫ്‌ലൈൻ പകർപ്പ് സൂക്ഷിക്കുക"],
  unlock: ["Unlock saved copy", "സൂക്ഷിച്ച പകർപ്പ് തുറക്കുക"],
  help: [
    "Use a separate passphrase of at least 12 characters. Set up and refresh while signed in online. The copy locks after five minutes of inactivity.",
    "കുറഞ്ഞത് 12 അക്ഷരങ്ങളുള്ള പ്രത്യേക രഹസ്യവാക്യം ഉപയോഗിക്കുക. ഓൺലൈനിൽ പ്രവേശിച്ച ശേഷം പകർപ്പ് സൂക്ഷിക്കുകയോ പുതുക്കുകയോ ചെയ്യുക. അഞ്ചു മിനിറ്റ് ഉപയോഗിച്ചില്ലെങ്കിൽ പൂട്ടും.",
  ],
  pass: ["Offline passphrase", "ഓഫ്‌ലൈൻ രഹസ്യവാക്യം"],
  confirm: ["Repeat passphrase", "വീണ്ടും നൽകുക"],
  warning: [
    "One encrypted copy per browser. It stays on this device after sign-out. A lost passphrase cannot be recovered. Clear the copy before sharing this device.",
    "ഒരു ബ്രൗസറിൽ ഒരു പകർപ്പ് മാത്രം. സൈൻ ഔട്ട് ചെയ്താലും എൻക്രിപ്റ്റ് ചെയ്ത പകർപ്പ് ഇവിടെ തുടരും. രഹസ്യവാക്യം വീണ്ടെടുക്കാനാകില്ല. ഉപകരണം പങ്കിടും മുമ്പ് പകർപ്പ് മായ്ക്കുക.",
  ],
  remove: ["Erase local copy and drafts", "പകർപ്പും ഡ്രാഫ്റ്റുകളും മായ്ക്കുക"],
  erase: [
    "Permanently erase the saved copy and every unsent draft on this device?",
    "ഈ ഉപകരണത്തിലെ പകർപ്പും അയയ്ക്കാത്ത എല്ലാ ഡ്രാഫ്റ്റുകളും മായ്ക്കണോ?",
  ],
  new: ["Draft an expense", "ചെലവിന്റെ ഡ്രാഫ്റ്റ്"],
  title: ["Expense title", "ചെലവിന്റെ പേര്"],
  amount: ["Amount (₹)", "തുക (₹)"],
  note: ["Note", "കുറിപ്പ്"],
  save: ["Save draft", "ഡ്രാഫ്റ്റ് സൂക്ഷിക്കുക"],
  drafts: ["Expense drafts", "ചെലവ് ഡ്രാഫ്റ്റുകൾ"],
  review: [
    "Review each draft and post when online. Posting creates an unpaid expense with automatic categorization.",
    "ഓൺലൈനായ ശേഷം പരിശോധിച്ച് രേഖപ്പെടുത്തുക. വിഭാഗം സ്വയം തിരഞ്ഞെടുക്കും. തുക കൊടുക്കാനുള്ളതായി രേഖപ്പെടുത്തും.",
  ],
  post: ["Post expense", "ചെലവ് രേഖപ്പെടുത്തുക"],
  discard: ["Discard", "ഒഴിവാക്കുക"],
  sure: ["Discard this draft?", "ഈ ഡ്രാഫ്റ്റ് ഒഴിവാക്കണോ?"],
  check: ["Post this unpaid expense?", "ഈ ചെലവ് രേഖപ്പെടുത്തണോ?"],
  recent: ["Recent expenses", "സമീപകാല ചെലവുകൾ"],
  progress: ["Construction stages", "നിർമാണ ഘട്ടങ്ങൾ"],
  due: ["Bills by due date", "അവസാന തീയതി പ്രകാരം ബില്ലുകൾ"],
  empty: ["No records", "വിവരങ്ങളില്ല"],
  updated: ["Saved", "സൂക്ഷിച്ചത്"],
  budget: ["Budget", "ബജറ്റ്"],
  spent: ["Expenses", "ചെലവുകൾ"],
  outstanding: ["Outstanding bills", "കുടിശ്ശിക"],
  wrong: [
    "Cannot unlock this copy. Check the passphrase.",
    "പകർപ്പ് തുറക്കാനാകില്ല. രഹസ്യവാക്യം പരിശോധിക്കുക.",
  ],
  different: ["Passphrases must match.", "രഹസ്യവാക്യങ്ങൾ ഒരുപോലെയാകണം."],
  online: [
    "Connect and sign in to the original project account. Your drafts stay here.",
    "ഇന്റർനെറ്റുമായി ബന്ധിപ്പിച്ച് പഴയ അക്കൗണ്ടിൽ പ്രവേശിക്കുക. ഡ്രാഫ്റ്റുകൾ ഇവിടെ തുടരും.",
  ],
  storage: [
    "Unable to save on this device. Check browser storage and HTTPS.",
    "ഇവിടെ സൂക്ഷിക്കാനാകുന്നില്ല. ബ്രൗസർ സംഭരണവും HTTPS ഉം പരിശോധിക്കുക.",
  ],
  saved: ["Draft saved on this device.", "ഡ്രാഫ്റ്റ് സൂക്ഷിച്ചു."],
  posted: ["Expense saved online.", "ചെലവ് ഓൺലൈനിൽ രേഖപ്പെടുത്തി."],
  failed: [
    "Could not confirm the save. Check Expenses, then retry the same draft online.",
    "ചെലവുകൾ പരിശോധിച്ച ശേഷം ഇതേ ഡ്രാഫ്റ്റ് വീണ്ടും അയയ്ക്കുക.",
  ],
  changed: [
    "Saved copy changed in another tab. Unlock it again.",
    "മറ്റൊരു ടാബിൽ പകർപ്പ് മാറി. വീണ്ടും തുറക്കുക.",
  ],
  invalid: ["Enter a title and a valid amount.", "പേരും ശരിയായ തുകയും നൽകുക."],
  ready: ["Offline copy updated.", "ഓഫ്‌ലൈൻ പകർപ്പ് പുതുക്കി."],
  unsupported: [
    "This browser cannot save offline data. Use HTTPS on a supported device.",
    "ഇവിടെ ഓഫ്‌ലൈൻ വിവരങ്ങൾ സൂക്ഷിക്കാനാവില്ല. HTTPS ഉപയോഗിക്കുക.",
  ],
};
const id = (name) => document.getElementById(name);
const vault = "dream-offline-v1";
const enc = new TextEncoder();
let ml = localStorage.getItem("dream-language") === "ml";
let key,
  salt,
  record,
  timer,
  busy = false,
  revision = localStorage.getItem(vault);
const t = (name) => strings[name][ml ? 1 : 0];
const cash = (n) =>
  new Intl.NumberFormat(ml ? "ml-IN" : "en-IN", {
    style: "currency",
    currency: "INR",
  }).format(n);
const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
function message(name) {
  id("message").textContent = name ? t(name) : "";
}
function lock() {
  key = salt = record = null;
  clearTimeout(timer);
  id("draft").reset();
  id("unlock").reset();
  revision = localStorage.getItem(vault);
  render();
  message();
}
function resetTimer() {
  clearTimeout(timer);
  if (record) timer = setTimeout(lock, 300000);
}
async function derive(password, salt) {
  const base = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function store(next) {
  const iv = bytes(12);
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    enc.encode(JSON.stringify(next)),
  );
  if (!key || localStorage.getItem(vault) !== revision) {
    lock();
    throw Error("changed");
  }
  const value = JSON.stringify({
    salt: [...salt],
    iv: [...iv],
    data: [...new Uint8Array(data)],
  });
  localStorage.setItem(vault, value);
  revision = value;
  record = next;
  render();
}
async function action(fn) {
  if (busy) return;
  busy = true;
  message();
  document.querySelectorAll("button").forEach((b) => {
    b.disabled = true;
  });
  try {
    await fn();
  } catch (e) {
    message(Object.hasOwn(strings, e.message) ? e.message : "storage");
  } finally {
    document.querySelectorAll("button").forEach((b) => {
      b.disabled = false;
    });
    busy = false;
    resetTimer();
  }
}
async function current() {
  try {
    const res = await fetch("/api/offline", {
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (
      record &&
      (record.owner !== data.owner || record.projectId !== data.projectId)
    )
      throw Error();
    return { ...data, drafts: record?.drafts ?? [] };
  } catch {
    throw Error("online");
  }
}
function row(parent, label, value) {
  const line = document.createElement("div");
  line.className = "line";
  for (const [tag, text] of [
    ["span", label],
    ["strong", value],
  ]) {
    const el = document.createElement(tag);
    el.textContent = text;
    line.append(el);
  }
  id(parent).append(line);
  return line;
}
function render() {
  document.documentElement.lang = ml ? "ml" : "en";
  document.documentElement.dataset.theme =
    record?.theme ?? localStorage.getItem("dream-theme") ?? "system";
  id("language").textContent = ml ? "English" : "മലയാളം";
  document.querySelectorAll("[data-key]").forEach((el) => {
    el.textContent = t(el.dataset.key);
  });
  id("locked").hidden = !!record;
  id("open").hidden = !record;
  id("confirmLabel").hidden = !!revision;
  id("erase").hidden = !revision;
  id("heading").textContent = id("submit").textContent = t(
    revision ? "unlock" : "setup",
  );
  id("project").textContent = record?.name ?? "";
  id("updated").textContent = record
    ? t("updated") +
      " · " +
      new Date(record.updated).toLocaleString(ml ? "ml-IN" : "en-IN")
    : "";
  const lists = ["stats", "recent", "due", "stages", "drafts"];
  for (const list of lists) id(list).replaceChildren();
  if (!record) return;
  id("editor").hidden = !record.editor;
  if (record.budget !== null) row("stats", t("budget"), cash(record.budget));
  row("stats", t("spent"), cash(record.spent));
  row("stats", t("outstanding"), cash(record.outstanding));
  for (const e of record.expenses)
    row("recent", e.date + " · " + e.title, cash(e.amount));
  for (const e of record.due)
    row("due", e.dueDate.slice(0, 10) + " · " + e.title, cash(e.dueAmount));
  for (const s of record.stages)
    row("stages", s.name, s.progress === null ? "—" : s.progress + "%");
  for (const d of record.drafts) {
    const line = row(
      "drafts",
      d.title + (d.note ? " · " + d.note : ""),
      cash(d.amount),
    );
    for (const kind of record.editor ? ["post", "discard"] : ["discard"]) {
      const btn = document.createElement("button");
      btn.textContent = t(kind);
      if (kind === "discard") btn.className = "secondary";
      btn.onclick = () =>
        action(async () => {
          if (!confirm(t(kind === "post" ? "check" : "sure"))) return;
          if (kind === "post") {
            try {
              const res = await fetch("/api/offline", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  ...d,
                  owner: record.owner,
                  projectId: record.projectId,
                }),
                signal: AbortSignal.timeout(12000),
              });
              if (!res.ok || !(await res.json()).data?.id) throw Error();
            } catch {
              throw Error("failed");
            }
          }
          const next = kind === "post" ? await current() : record;
          await store({
            ...next,
            drafts: next.drafts.filter((x) => x.id !== d.id),
          });
          if (kind === "post") message("posted");
        });
      line.append(btn);
    }
  }
  for (const list of lists)
    if (!id(list).children.length) id(list).textContent = t("empty");
}
id("unlock").onsubmit = (e) => {
  e.preventDefault();
  action(async () => {
    const password = id("pass").value;
    if (!revision && password !== id("confirm").value) throw Error("different");
    id("unlock").reset();
    if (revision) {
      try {
        const stored = JSON.parse(revision);
        salt = new Uint8Array(stored.salt);
        key = await derive(password, salt);
        const data = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: new Uint8Array(stored.iv) },
          key,
          new Uint8Array(stored.data),
        );
        record = JSON.parse(new TextDecoder().decode(data));
        render();
      } catch {
        lock();
        throw Error("wrong");
      }
    } else {
      const data = await current();
      salt = bytes(16);
      key = await derive(password, salt);
      await store(data);
      message("ready");
    }
  });
};
id("draft").onsubmit = (e) => {
  e.preventDefault();
  action(async () => {
    const title = id("title").value.trim(),
      amount = id("amount").value,
      note = id("note").value.trim();
    if (!title || !/^\d{1,13}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0)
      throw Error("invalid");
    await store({
      ...record,
      drafts: [
        ...record.drafts,
        { id: crypto.randomUUID(), title, amount, note },
      ],
    });
    id("draft").reset();
    message("saved");
  });
};
id("refresh").onclick = () =>
  action(async () => {
    await store(await current());
    message("ready");
  });
id("lock").onclick = lock;
id("erase").onclick = () => {
  if (confirm(t("erase"))) {
    localStorage.removeItem(vault);
    lock();
  }
};
id("language").onclick = () => {
  ml = !ml;
  localStorage.setItem("dream-language", ml ? "ml" : "en");
  message();
  render();
};
window.addEventListener("storage", (e) => {
  if (e.key === vault) {
    lock();
    message("changed");
  }
});
window.addEventListener("pagehide", lock);
for (const name of ["keydown", "pointerdown", "scroll"])
  window.addEventListener(name, resetTimer);
render();
if (!crypto.subtle || !("serviceWorker" in navigator)) {
  id("submit").disabled = true;
  message("unsupported");
} else if (!navigator.serviceWorker.controller)
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => message("unsupported"));
