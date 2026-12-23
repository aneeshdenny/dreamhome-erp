import { requirePage } from "@/lib/auth";
import { FinancePage } from "@/components/finance";
import { Inbox } from "@/components/mobile/inbox";
export default async function Page() {
  await requirePage("VIEWER");
  return (
    <FinancePage
      title="Notifications"
      intro="Review bills, instalments and project updates."
    >
      <Inbox />
    </FinancePage>
  );
}
