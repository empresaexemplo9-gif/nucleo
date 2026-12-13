import { headers } from "next/headers";
import { db } from "@/lib/db";
import { aiAvailable } from "@/lib/whatsapp/ai";
import { resolveBot } from "@/lib/whatsapp/bot-config";
import { signupConfig } from "@/lib/whatsapp/signup";
import { guard } from "../guard";
import { WhatsappSettings } from "./whatsapp-settings";

export const metadata = { title: "WhatsApp" };

export default async function WhatsappSettingsPage({ searchParams }: { searchParams: Promise<{ code?: string; error?: string; error_description?: string }> }) {
  const ctx = await guard("ADMIN");
  const sp = await searchParams;
  // link do cadastro incorporado gerado no painel do app da Meta (o mesmo para todas as empresas)
  const signupUrl = /^https:\/\/[\w.-]*(facebook|meta)\.com\//.test(process.env.META_SIGNUP_URL ?? "") ? process.env.META_SIGNUP_URL! : null;
  const account = await db.whatsappAccount.findUnique({ where: { orgId: ctx.org.id } });
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const origin = host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : "";
  return (
    <WhatsappSettings
      signup={{ ready: !!signupConfig(), url: signupUrl, code: sp.code ?? null, error: sp.error ? (sp.error_description ?? sp.error).slice(0, 200) : null }}
      webhookUrl={`${origin}/api/public/whatsapp/webhook`}
      flowUrl={account ? `${origin}/api/public/whatsapp/flow/${account.id}` : ""}
      cronReady={!!process.env.CRON_SECRET}
      superadmin={ctx.superadmin}
      ai={{ plan: ctx.settings.modules.aiBot, key: aiAvailable() }}
      account={
        account && {
          phoneNumberId: account.phoneNumberId,
          displayPhone: account.displayPhone,
          verifyToken: account.verifyToken,
          sendStart: account.sendStart,
          sendEnd: account.sendEnd,
          autoCreateContact: account.autoCreateContact,
          botEnabled: account.botEnabled,
          botMode: account.botMode,
          bot: resolveBot(account.botConfig),
          flowPublicKey: account.flowPublicKey,
        }
      }
    />
  );
}
