import { execFile } from "node:child_process";
import { join } from "node:path";
import { InvalidEntry } from "../finance/money";
import { periodOf } from "../finance/report";

let busy = false;
export async function readReceipt(bytes: Uint8Array) {
  if (busy)
    throw new InvalidEntry("Another receipt is scanning. Try again shortly.");
  busy = true;
  try {
    return await new Promise<string>((resolve, reject) => {
      const child = execFile(
        process.execPath,
        ["--max-old-space-size=384", join(process.cwd(), "scripts/scan.mjs")],
        {
          timeout: 22000,
          maxBuffer: 128000,
          env: {
            NODE_ENV: process.env.NODE_ENV,
            PATH: process.env.PATH,
            LANG: "en_US.UTF-8",
          },
        },
        (err, out) => {
          try {
            if (err) throw err;
            resolve(JSON.parse(out));
          } catch {
            reject(
              new InvalidEntry(
                "Could not scan this file. Use a clear receipt image or an unlocked PDF.",
              ),
            );
          }
        },
      );
      child.stdin?.on("error", () => {}).end(bytes);
    });
  } finally {
    busy = false;
  }
}
export function fields(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const title =
    lines
      .find(
        (l) =>
          /[a-z]{3}/i.test(l) &&
          !/^((tax )?invoice|receipt|date|gstin|bill no)\b/i.test(l),
      )
      ?.slice(0, 120) ?? "";
  let amount = "",
    score = 0;
  for (const line of lines) {
    if (
      /\b(sub\s*total|tax|gst|discount|change|cash tendered)\b/i.test(line) &&
      !/grand\s*total/i.test(line)
    )
      continue;
    const weight =
      /grand\s*total|net\s*(payable|amount)|amount\s*(due|payable)|total\s*(amount|due)/i.test(
        line,
      )
        ? 3
        : /\btotal\b/i.test(line)
          ? 2
          : /\b(INR|Rs\.?)\b|₹/i.test(line)
            ? 1
            : 0;
    const value = line
      .replace(/(\d+)\s+(\d{2})\s*$/, "$1.$2")
      .replace(/(?<=\d),(?=\d)/g, "")
      .match(/\d+(?:\.\d{1,2})?/g)
      ?.at(-1);
    if (
      weight &&
      weight >= score &&
      value &&
      Number(value) > 0 &&
      value.length <= 16
    ) {
      amount = value;
      score = weight;
    }
  }
  const match = text.match(
    /\b(\d{4}|\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/,
  );
  let date = "";
  if (match) {
    const [a, m, b] = match.slice(1);
    const candidate = [
      a.length === 4 ? a : b.length === 2 ? "20" + b : b,
      m.padStart(2, "0"),
      (a.length === 4 ? b : a).padStart(2, "0"),
    ].join("-");
    if (periodOf({ from: candidate })) date = candidate;
  }
  return { title, amount, date };
}
