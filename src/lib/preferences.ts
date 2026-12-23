export const themes = ["system", "light", "dark"] as const;
export const avatars = {
  teal: "bg-teal-700",
  blue: "bg-blue-700",
  plum: "bg-purple-700",
  clay: "bg-orange-800",
};
export type Profile = {
  id: string;
  email: string;
  role: string;
  displayName: string | null;
  theme: string;
  language: string;
  avatar: string;
};
export const avatarClass = (color: string) =>
  avatars[color as keyof typeof avatars] ?? avatars.teal;
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
}
export type Notice = {
  key: string;
  label: string;
  detail: string;
  href: string;
  read: boolean;
};
export type Result = { kind: string; name: string; href: string };
