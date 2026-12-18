import { trackUsage } from "@/lib/usage";
import { cookies } from "next/headers";
import { after } from "next/server";
import { tick } from "@/lib/scheduler";
import type { Metadata } from "next";
import { getContext, hasRole, ownerScope, requireContext } from "@/lib/auth";
import { db } from "@/lib/db";
import { setTimeZone } from "@/lib/format";
import { brandStyle } from "@/lib/brand-style";
import { canEditModule, visibleModules } from "@/lib/modules";
import { OrgProvider } from "@/components/org-context";
import { AppShell } from "@/components/shell";

export async function generateMetadata(): Promise<Metadata> {
  const ctx = await getContext();
  if (!ctx) return {};
  return {
    title: { default: ctx.org.name, template: `%s · ${ctx.org.name}` },
    ...(ctx.org.logoUrl ? { icons: { icon: ctx.org.logoUrl } } : {}),
  };
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext();
  const orgId = ctx.org.id;
  setTimeZone(ctx.org.timezone);
  const { css: brandCss, fontsHref, mode: fixedMode } = brandStyle(ctx.org.primaryColor, ctx.org.accentColor, ctx.settings.brand);
  const [members, tags, fields, pipelines, lostReasons, myOrgs, overdue, modules, waAccount, centralClient, centralPlatform] = await Promise.all([
    db.membership.findMany({ where: { orgId, active: true }, include: { user: true }, orderBy: { user: { name: "asc" } } }),
    db.tag.findMany({ where: { orgId }, orderBy: { name: "asc" } }),
    db.customField.findMany({ where: { orgId }, orderBy: { position: "asc" } }),
    db.pipeline.findMany({ where: { orgId }, orderBy: { position: "asc" }, include: { stages: { orderBy: { position: "asc" } } } }),
    db.lostReason.findMany({ where: { orgId }, orderBy: { label: "asc" } }),
    // superadmin vê todas as empresas clientes no seletor; os demais, só as próprias
    ctx.superadmin
      ? db.organization.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } })
      : db.membership.findMany({ where: { userId: ctx.user.id, active: true }, include: { org: true } }).then((ms) => ms.map((m) => ({ id: m.org.id, name: m.org.name }))),
    db.activity.count({ where: { orgId, done: false, assigneeId: ctx.user.id, dueAt: { lt: new Date() } } }),
    visibleModules(ctx),
    db.whatsappAccount.findUnique({ where: { orgId }, select: { id: true } }),
    // respostas da DRAP que o cliente ainda não leu / solicitações de clientes que a DRAP ainda não viu
    hasRole(ctx, "ADMIN") ? db.clientRequest.count({ where: { orgId, unreadClient: true } }) : 0,
    ctx.superadmin ? db.clientRequest.count({ where: { unreadPlatform: true } }) : 0,
  ]);
  const own = ownerScope(ctx);
  const waUnread = waAccount ? await db.whatsappConversation.count({ where: { orgId, unread: { gt: 0 }, ...(own.ownerId ? { contact: { ownerId: own.ownerId } } : {}) } }) : null;
  // lembretes e mensagens agendadas também andam enquanto a equipe usa o sistema (complementa o cron)
  after(() => tick(orgId));
  // medição de adoção: só registra que a pessoa usou o sistema hoje
  after(() => trackUsage(ctx));

  return (
    <OrgProvider
      value={{
        org: { id: orgId, name: ctx.org.name, currency: ctx.org.currency, locale: ctx.org.locale, logoUrl: ctx.org.logoUrl, timezone: ctx.org.timezone },
        user: ctx.user,
        role: ctx.role,
        superadmin: ctx.superadmin,
        visiting: ctx.visiting,
        labels: ctx.labels,
        settings: ctx.settings,
        members: members.map((m) => ({ id: m.user.id, name: m.user.name, avatarColor: m.user.avatarColor })),
        tags: tags.map((t) => ({ name: t.name, color: t.color })),
        fields: fields.map((f) => ({ id: f.id, entity: f.entity, key: f.key, label: f.label, type: f.type, options: f.options, required: f.required })),
        pipelines: pipelines.map((p) => ({
          id: p.id,
          name: p.name,
          isDefault: p.isDefault,
          stages: p.stages.map((s) => ({ id: s.id, name: s.name, color: s.color, type: s.type, probability: s.probability })),
        })),
        lostReasons: lostReasons.map((l) => l.label),
        modules: modules.map((m) => ({ id: m.id, templateKey: m.templateKey, key: m.key, name: m.name, singular: m.singular, icon: m.icon, color: m.color, group: m.group, canEdit: canEditModule(ctx, m) })),
      }}
    >
      {fontsHref && <link rel="stylesheet" href={fontsHref} precedence="default" />}
      {brandCss && <style>{brandCss}</style>}
      <AppShell fixedMode={fixedMode} dark={(await cookies()).get("theme")?.value === "dark"} orgs={myOrgs} overdue={overdue} whatsapp={waUnread} central={{ client: centralClient, platform: centralPlatform }}>
        {children}
      </AppShell>
    </OrgProvider>
  );
}

