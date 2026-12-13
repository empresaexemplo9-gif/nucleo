import Link from "next/link";
import { getPublicBrand } from "@/lib/brand";
import { findReset } from "@/lib/password-reset";
import { AuthShell } from "../../auth-shell";
import { ResetForm } from "../../forms";

// o link carrega um segredo: não deve ser indexado nem enviado como referência a outros sites
export const metadata = { title: "Nova senha", robots: { index: false }, referrer: "no-referrer" as const };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [brand, reset] = await Promise.all([getPublicBrand(), findReset(token)]);
  if (!reset) {
    return (
      <AuthShell brand={brand} title="Link inválido" subtitle="Este link de redefinição expirou ou já foi usado.">
        <Link href="/forgot" className="text-sm font-medium text-accent-text">Pedir um novo link</Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell brand={brand} title="Criar nova senha" subtitle={`Olá, ${reset.user.name.split(" ")[0]}. Escolha uma nova senha para a sua conta.`}>
      <ResetForm token={token} email={reset.user.email} />
    </AuthShell>
  );
}
