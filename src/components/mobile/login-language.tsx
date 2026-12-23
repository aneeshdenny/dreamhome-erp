"use client";
import { useLanguage } from "./language";
export function LoginLanguage() {
  const ml = useLanguage() === "ml";
  return (
    <button
      className="mb-3 text-sm font-medium text-teal-800 underline"
      type="button"
      onClick={() => {
        document.cookie =
          "dream_language=" +
          (ml ? "en" : "ml") +
          "; Path=/; Max-Age=31536000; SameSite=Lax";
        location.reload();
      }}
    >
      {ml ? "English" : "മലയാളം"}
    </button>
  );
}
