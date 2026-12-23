import { requirePage } from "@/lib/auth";
import { FinancePage } from "@/components/finance";
import { Settings } from "@/components/mobile/profile";
export default async function Profile() {
  const user = await requirePage("VIEWER");
  return (
    <FinancePage
      title="Profile and preferences"
      intro="Personalize this account and manage this device."
    >
      <Settings user={user} />
    </FinancePage>
  );
}
