import { T } from "@/components/mobile/language";
import { AccessForm } from "@/components/access";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePage("ADMIN");
  const page = Math.max(
    1,
    Math.min(1000000, Math.floor(Number((await searchParams).page) || 1)),
  );
  const deletedAt = { not: null };
  const [users, events, expenses, payments, receipts] = await Promise.all([
    prisma.appUser.findMany({
      select: { id: true, email: true, role: true, active: true },
      orderBy: { email: "asc" },
    }),
    prisma.auditLog.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * 50,
      take: 51,
    }),
    prisma.expense.findMany({
      where: { deletedAt },
      select: { id: true, title: true },
    }),
    prisma.expensePayment.findMany({
      where: { deletedAt, expense: { deletedAt: null } },
      include: { expense: { select: { title: true } } },
    }),
    prisma.receipt.findMany({
      where: { deletedAt, expense: { deletedAt: null } },
      select: { id: true, name: true, expense: { select: { title: true } } },
    }),
  ]);
  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 p-6 [&_h2]:text-xl [&_h2]:font-semibold">
      <h1 className="text-3xl font-bold">
        <T text="Administration" />
      </h1>
      <section className="account-panel space-y-4">
        <h2>
          <T text="Accounts" />
        </h2>
        <p>
          <T text="Viewers can read and export. Editors can also create and update records. Admins manage settings, users and archives. Saving an account signs it out on all devices." />
        </p>
        {[null, ...users].map((u) => (
          <AccessForm
            key={u?.id ?? "new"}
            path="users"
            label={u ? "Save" : "Add account"}
          >
            <input name="id" type="hidden" value={u?.id ?? ""} />
            <input
              aria-label="Email"
              name="email"
              type="email"
              required
              readOnly={!!u}
              defaultValue={u?.email}
              placeholder="Email"
            />
            <select name="role" aria-label="Role" defaultValue={u?.role}>
              <option value="VIEWER">
                <T text="VIEWER" />
              </option>
              <option value="EDITOR">
                <T text="EDITOR" />
              </option>
              <option value="ADMIN">
                <T text="ADMIN" />
              </option>
            </select>
            {u && (
              <select
                name="status"
                aria-label="Status"
                defaultValue={u.active ? "enabled" : "disabled"}
              >
                <option value="enabled">
                  <T text="enabled" />
                </option>
                <option value="disabled">
                  <T text="disabled" />
                </option>
              </select>
            )}
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required={!u}
              minLength={12}
              maxLength={128}
              placeholder={
                u ? "Optional new password" : "Password (12+ characters)"
              }
            />
          </AccessForm>
        ))}
      </section>
      <section className="account-panel space-y-4">
        <h2>
          <T text="Archive" />
        </h2>
        {!expenses.length && !payments.length && !receipts.length && (
          <p>
            <T text="No archived records." />
          </p>
        )}
        <p>
          <T text="Restore the expense first to see any separately archived payments and receipts." />
        </p>
        {[
          ...expenses.map((e) => ["expense", e.id, e.title]),
          ...payments.map((p) => [
            "payment",
            p.id,
            p.expense.title + " · " + p.amount,
          ]),
          ...receipts.map((r) => [
            "receipt",
            r.id,
            r.expense.title + " · " + r.name,
          ]),
        ].map(([kind, id, name]) => (
          <AccessForm key={id} path="restore" label="Restore">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="id" value={id} />
            {kind} · {name}
          </AccessForm>
        ))}
      </section>
      <section className="account-panel space-y-4">
        <h2>
          <T text="Audit history" />
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th>
                  <T text="Time (UTC)" />
                </th>
                <th>
                  <T text="Account" />
                </th>
                <th>
                  <T text="Action" />
                </th>
                <th>
                  <T text="Record" />
                </th>
              </tr>
            </thead>
            <tbody>
              {events.slice(0, 50).map((e) => (
                <tr key={e.id} className="border-t">
                  <td className="py-2">
                    {e.createdAt.toISOString().slice(0, 19).replace("T", " ")}
                  </td>
                  <td>{e.actor}</td>
                  <td>{e.action}</td>
                  <td>{e.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <nav className="flex gap-5 underline">
          {page > 1 && (
            <Link href={"/admin?page=" + (page - 1)}>
              <T text="Newer" />
            </Link>
          )}
          {events.length > 50 && (
            <Link href={"/admin?page=" + (page + 1)}>
              <T text="Older" />
            </Link>
          )}
        </nav>
      </section>
    </main>
  );
}
