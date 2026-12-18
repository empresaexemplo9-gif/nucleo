import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";
import { getPublicBrand } from "@/lib/brand";
import { contactText } from "@/lib/legal";
import { AuthShell } from "../(auth)/auth-shell";

export const metadata = { title: "Acesso não liberado" };

/** Tela de quem entrou numa empresa cujo acesso ainda não foi liberado ou está suspenso pela plataforma. */
export default async function AccessPage() {
  const ctx = await getContext();
  if (!ctx) redirect("/login");
  if (!ctx.blocked) redirect("/");
  const brand = await getPublicBrand();
  const pending = ctx.blocked === "PENDING";
  return (
    <AuthShell
      brand={brand}
      title={pending ? "Acesso em liberação" : "Acesso suspenso"}
      subtitle={pending ? `O ambiente da ${ctx.org.name} está sendo preparado.` : `O acesso da ${ctx.org.name} está temporariamente suspenso.`}
    >
      <div className="space-y-4 text-sm">
        <p className="text-fg-2">
          {pending
            ? "Assim que o contrato for confirmado e a implantação concluída, a entrada é liberada para toda a equipe. Você não precisa fazer nada agora."
            : "Os dados da empresa estão preservados. Para regularizar e voltar a usar o sistema, fale com a nossa equipe."}
        </p>
        <p className="text-muted">Fale conosco {contactText()}.</p>
        <a href="/api/logout" className="inline-block font-medium text-accent-text underline-offset-4 hover:underline">Sair</a>
      </div>
    </AuthShell>
  );
}
