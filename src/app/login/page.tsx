import { AccessForm } from "@/components/access";
import { currentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
export default async function Login() {
  if (await currentUser()) redirect("/");
  return (
    <main className="grid min-h-screen place-items-center bg-slate-100">
      <section className="m-4 max-w-sm rounded-xl bg-white p-8 shadow">
        <h1 className="text-2xl font-bold">DreamHome ERP</h1>
        <p className="my-5">Sign in to your project</p>
        <AccessForm path="session" label="Sign in">
          <label className="w-full">
            Email
            <input
              className="w-full"
              autoComplete="username"
              name="email"
              type="email"
              required
            />
          </label>
          <label className="w-full">
            Password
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
