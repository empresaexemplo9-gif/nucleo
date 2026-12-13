import type { Metadata } from "next";
import { getPublicBrand } from "@/lib/brand";
import { AuthShell } from "../auth-shell";
import { ForgotForm } from "../forms";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ org?: string }> }): Promise<Metadata> {
  const brand = await getPublicBrand((await searchParams).org);
  return { title: { absolute: `Esqueci minha senha · ${brand.name}` }, ...(brand.logoUrl ? { icons: { icon: brand.logoUrl } } : {}) };
}

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const brand = await getPublicBrand((await searchParams).org);
  return (
    <AuthShell brand={brand} title="Esqueci minha senha" subtitle="Informe seu e-mail e enviaremos um link para criar uma nova senha.">
      <ForgotForm org={brand.orgId} />
    </AuthShell>
  );
}
