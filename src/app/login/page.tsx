import { T } from "@/components/mobile/language";
import { LoginLanguage } from "@/components/mobile/login-language";
import { Brand } from "@/components/app-header";
import { AccessForm } from "@/components/access";
import { currentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
export default async function Login() {
  if (await currentUser()) redirect("/");
  return (
    <main className="grid min-h-screen place-items-center bg-gradient-to-br from-teal-100 via-slate-50 to-teal-50">
      <section className="mx-4 w-[min(25rem,90vw)] rounded-2xl border bg-white p-8 shadow-lg">
        <LoginLanguage />
        <h1>
          <Brand />
        </h1>
        <p className="mb-5 mt-8 text-xl font-semibold">
          <T text="Sign in to your project" />
        </p>
        <AccessForm path="session" label="Sign in">
          <label className="w-full">
            <T text="Email" />
            <input
              className="w-full"
              autoComplete="username"
              name="email"
              type="email"
              required
            />
          </label>
          <label className="w-full">
            <T text="Password" />
            <input
              className="w-full"
              autoComplete="current-password"
              type="password"
              name="password"
              required
            />
          </label>
        </AccessForm>
      </section>
    </main>
  );
}
