import {requirePage} from "@/lib/auth"
import { Field, FinancePage, Panel } from "@/components/finance";
import { FinanceForm } from "@/components/finance-form";
import { currentProject } from "@/services/finance/service";
import { getExpenseCategory } from "@/services/expense-categories/services";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
 await requirePage("ADMIN");
  const [project, categories] = await Promise.all([currentProject(), getExpenseCategory()]);
  return <FinancePage title="Settings" intro="Manage the project used for new expenses, loans and funding sources.">
    <Panel title={project ? "Project details" : "Create your project"}>
      <FinanceForm key={project?.id} endpoint="/api/settings" label="Save project">
        <input type="hidden" name="id" value={project?.id ?? ""} />
        <Field label="Project name" name="name" required defaultValue={project?.name} />
        <Field label="Budget (₹)" type="number" min="0" step="0.01" name="budget" defaultValue={project?.budget?.toString() ?? ""} />
        <Field label="Description" name="description" defaultValue={project?.description ?? ""} />
      </FinanceForm>
    </Panel>
    <Panel title="Expense categories">
      <ul className="flex flex-wrap gap-2">{categories.map(c => <li key={c.id} className="rounded-full bg-zinc-100 px-3 py-1 text-sm">{c.name}</li>)}</ul>
      <FinanceForm endpoint="/api/expense-categories" label="Add category">
        <Field label="Category name" name="name" required />
      </FinanceForm>
    </Panel>
  </FinancePage>;
}
