import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
export function validEmail(value: unknown) {
  return typeof value === "string" &&
    value.length <= 254 &&
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)
    ? value.toLowerCase()
    : "";
}
export function validPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= 12 && value.length <= 128;
}
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
export async function hash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await derive(password, salt)).toString("hex");
}
export async function verify(password: string, stored?: string) {
  const [salt, key] = stored?.split(":") ?? ["0".repeat(32), "0".repeat(128)];
  return timingSafeEqual(await derive(password, salt), Buffer.from(key, "hex"));
}
