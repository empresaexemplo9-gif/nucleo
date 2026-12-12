import { requireContext, requireFeature } from "@/lib/auth";

/** Item do CRM removido do plano da empresa pelo superadmin: a página responde como inexistente. */
export default async function FeatureLayout({ children }: { children: React.ReactNode }) {
  requireFeature(await requireContext(), "activities");
  return children;
}
