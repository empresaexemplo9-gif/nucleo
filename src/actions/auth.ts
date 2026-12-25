"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { checkLogin, checkPassword, endSession, hashPassword, requireContext, startSession } from "@/lib/auth";
import { setupOrganization } from "@/lib/defaults";
import { slugify } from "@/lib/format";
import { isSuperadminEmail, isSuperadminUser } from "@/lib/superadmin";
import { findCompanyByName } from "@/lib/company-match";
import { managers, notify } from "@/lib/notify";
import { emailEnabled, sendEmail } from "@/lib/email";
import { consumeReset, createResetToken, publicBaseUrl, RESET_TTL_MINUTES } from "@/lib/password-reset";
import { attemptByIp, clearPasswordAttempts, guardPassword, LIMITS, tooMany } from "@/lib/rate-limit";
import { str } from "./helpers";

export type FormState = { error?: string; notice?: string } | undefined;

/** Cores de avatar (dados do usuário), na paleta DRAP. */
const COLORS = ["#b48a4f", "#3c78c0", "#17905f", "#8a672f", "#2d63a3", "#4b505a"];
const pickColor = () => COLORS[Math.floor(Math.random() * COLORS.length)]!;

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email")?.toLowerCase();
  const password = str(fd, "password");
  if (!email || !password) return { error: "Preencha e-mail e senha" };
  // a tentativa é contada antes de olhar a senha: passado o limite, nem a senha certa entra até a janela acabar
  const guard = await guardPassword(email);
  if (guard.refusal) return { error: `${guard.refusal} Se esqueceu a senha, use "Esqueci minha senha".` };
  const user = await db.user.findUnique({
    where: { email },
    include: { memberships: { where: { active: true }, orderBy: { createdAt: "asc" } } },
  });
  if (!(await checkLogin(user, password)) || !user) return { error: "E-mail ou senha inválidos" };
  await guard.passed();
  const superadmin = isSuperadminUser(user);
  const orgSlug = str(fd, "org");
  const m = user.memberships.find((x) => x.orgId === orgSlug) ?? user.memberships[0];
  // superadmin sem equipe própria entra na empresa indicada ou na mais antiga
  const orgId =
    m?.orgId ??
    (superadmin
      ? ((orgSlug ? await db.organization.findFirst({ where: { OR: [{ id: orgSlug }, { slug: orgSlug }] } }) : null) ?? (await db.organization.findFirst({ orderBy: { createdAt: "asc" } })))?.id
      : undefined);
  if (!orgId) {
    if (superadmin) return { error: "Nenhuma empresa cadastrada ainda." };
    const pending = await db.membership.findFirst({ where: { userId: user.id, active: false, requestedAt: { not: null } }, include: { org: { select: { name: true } } } });
    if (pending) return { notice: `Seu pedido de acesso à ${pending.org.name} ainda aguarda a aprovação da administração da empresa.` };
    return { error: "Seu acesso foi desativado. Fale com o administrador." };
  }
  await startSession(user.id, orgId);
  const next = str(fd, "next");
  // só caminhos internos: "//site" e "/\\site" levariam a outro domínio
  redirect(next && /^\/(?![/\\])/.test(next) ? next : "/");
}

async function uniqueSlug(name: string) {
  const base = slugify(name) || "empresa";
  let slug = base;
  for (let i = 2; await db.organization.findUnique({ where: { slug } }); i++) slug = `${base}-${i}`;
  return slug;
}

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  if (process.env.ALLOW_SIGNUP === "false") return { error: "Cadastro desabilitado nesta instalação." };
  const name = str(fd, "name");
  const company = str(fd, "company");
  const email = str(fd, "email")?.toLowerCase();
  const password = str(fd, "password");
  if (!name || !company || !email || !password) return { error: "Preencha todos os campos" };
  if (password.length < 8) return { error: "A senha deve ter pelo menos 8 caracteres" };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "E-mail inválido" };
  const signup = await attemptByIp("cadastro", LIMITS.signupByIp);
  if (!signup.allowed) return { error: tooMany(signup.minutes) };
  const existing = await db.user.findUnique({ where: { email } });
  // o e-mail nunca é verificado no cadastro: um e-mail de superadmin sem conta não pode ser criado por aqui,
  // senão quem o digitasse primeiro ganharia acesso a todas as empresas. Para criar a primeira conta do
  // superadmin numa instalação nova, defina ALLOW_SUPERADMIN_SIGNUP=true só durante esse cadastro.
  if (!existing && isSuperadminEmail(email) && process.env.ALLOW_SUPERADMIN_SIGNUP !== "true")
    return { error: "Este e-mail não pode ser cadastrado." };
  if (existing) {
    // mesma guarda da entrada: sem ela, o cadastro serviria para testar senhas de uma conta sem limite nenhum
    const guard = await guardPassword(email);
    if (guard.refusal) return { error: guard.refusal };
    if (!(await checkPassword(password, existing.passwordHash))) return { error: "Este e-mail já está cadastrado. Entre com sua senha para criar outra empresa." };
    await guard.passed();
  }

  // empresa já cadastrada com o mesmo nome: a pessoa entra nela (nunca cria uma cópia)
  const same = await findCompanyByName(company);
  if (same) return joinCompany(same, { name, email, password, existing });

  const slug = await uniqueSlug(company);
  const { user, org } = await db.$transaction(async (tx) => {
    const user = existing ?? (await tx.user.create({ data: { name, email, passwordHash: await hashPassword(password), avatarColor: pickColor() } }));
    const org = await tx.organization.create({
      data: {
        name: company,
        slug,
        primaryColor: str(fd, "color") ?? "#b48a4f",
        accentColor: "#3c78c0",
        settings: { segment: str(fd, "segment") },
      },
    });
    await tx.membership.create({ data: { userId: user.id, orgId: org.id, role: "OWNER" } });
    await setupOrganization(tx, org.id);
    // módulos de controle interno não são instalados no cadastro: são implantados pelo superadmin
    return { user, org };
  }, { timeout: 30000, maxWait: 10000 });
  await startSession(user.id, org.id);
  redirect("/?welcome=1");
}

/**
 * Cadastro com o nome de uma empresa existente: vira sempre um pedido de acesso que a administração aprova
 * e define o perfil. Não há entrada automática pelo domínio do e-mail: como o e-mail não é verificado,
 * qualquer pessoa poderia digitar um endereço do domínio da empresa e entrar na equipe.
 */
async function joinCompany(org: { id: string; name: string }, u: { name: string; email: string; password: string; existing: { id: string } | null }): Promise<FormState> {
  if (isSuperadminEmail(u.email)) return { error: "Este e-mail não pode ser cadastrado." };
  const user = u.existing ?? (await db.user.create({ data: { name: u.name, email: u.email, passwordHash: await hashPassword(u.password), avatarColor: pickColor() } }));
  const current = await db.membership.findUnique({ where: { userId_orgId: { userId: user.id, orgId: org.id } } });
  if (current?.active) {
    await startSession(user.id, org.id);
    redirect("/");
  }
  if (current && !current.requestedAt) return { error: `Seu acesso à ${org.name} foi desativado. Fale com o administrador da empresa.` };
  if (!current) await db.membership.create({ data: { userId: user.id, orgId: org.id, role: "VIEWER", active: false, requestedAt: new Date() } });
  const admins = await managers(org.id);
  if (!current) await notify(org.id, admins, { type: "TEAM", title: `Pedido de acesso: ${u.name}`, body: `${u.email} quer entrar na ${org.name}. Aprove e defina o perfil em Usuários.`, href: "/settings/users" });
  return { notice: `A ${org.name} já está cadastrada. Enviamos seu pedido de acesso à administração da empresa; você poderá entrar assim que ele for aprovado.` };
}

export async function acceptInvite(_: FormState, fd: FormData): Promise<FormState> {
  const token = str(fd, "token");
  const invite = token ? await db.invite.findUnique({ where: { token } }) : null;
  if (!invite || invite.acceptedAt) return { error: "Convite inválido ou já utilizado" };
  const password = str(fd, "password");
  const name = str(fd, "name");
  if (!password || password.length < 8) return { error: "A senha deve ter pelo menos 8 caracteres" };
  let user = await db.user.findUnique({ where: { email: invite.email } });
  if (user) {
    const guard = await guardPassword(invite.email);
    if (guard.refusal) return { error: guard.refusal };
    if (!(await checkPassword(password, user.passwordHash))) return { error: "Senha incorreta para este e-mail" };
    await guard.passed();
  } else {
    // o convite é gerado por terceiros: não pode criar a conta de superadmin da plataforma
    if (isSuperadminEmail(invite.email)) return { error: "Este e-mail não pode ser cadastrado por convite." };
    if (!name) return { error: "Informe seu nome" };
    user = await db.user.create({ data: { name, email: invite.email, passwordHash: await hashPassword(password), avatarColor: pickColor() } });
  }
  await db.membership.upsert({
    where: { userId_orgId: { userId: user.id, orgId: invite.orgId } },
    create: { userId: user.id, orgId: invite.orgId, role: invite.role },
    update: { active: true, role: invite.role },
  });
  await db.invite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
  await startSession(user.id, invite.orgId);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

export async function switchOrg(orgId: string) {
  const ctx = await requireContext();
  if (ctx.superadmin) {
    // superadmin acessa qualquer empresa cliente para demonstrar, personalizar e implantar módulos
    if (!(await db.organization.findUnique({ where: { id: orgId } }))) return;
  } else {
    const m = await db.membership.findUnique({ where: { userId_orgId: { userId: ctx.user.id, orgId } } });
    if (!m || !m.active) return;
  }
  await startSession(ctx.user.id, orgId);
  redirect("/");
}

export async function setTheme(theme: "light" | "dark") {
  (await cookies()).set("theme", theme, { path: "/", maxAge: 60 * 60 * 24 * 365 });
}

/* ------------------------- Redefinição de senha ------------------------- */

/**
 * "Esqueci minha senha": envia o link por e-mail. A resposta é sempre a mesma, exista ou não a conta,
 * para não revelar quem está cadastrado. No máximo 3 pedidos por hora por conta e 10 a cada 15 minutos por endereço.
 */
export async function requestPasswordReset(_: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email")?.toLowerCase();
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) return { error: "Informe um e-mail válido" };
  const byIp = await attemptByIp("recuperacao", LIMITS.resetByIp);
  if (!byIp.allowed) return { error: tooMany(byIp.minutes) };
  if (!emailEnabled())
    return { notice: "O envio de e-mails não está configurado nesta instalação. Peça a um administrador da sua empresa que gere um link de redefinição em Ajustes → Usuários." };
  const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true } });
  if (user) {
    const recent = await db.passwordReset.count({ where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
    const base = await publicBaseUrl();
    if (recent < 3 && base) {
      const token = await createResetToken(user.id);
      await sendEmail(
        email,
        "Redefinição de senha",
        `Olá, ${user.name.split(" ")[0]}.\nRecebemos um pedido para redefinir a sua senha. O link abaixo vale por ${RESET_TTL_MINUTES} minutos e só pode ser usado uma vez.\nSe não foi você, ignore este e-mail: sua senha continua a mesma.`,
        { label: "Criar nova senha", url: `${base}/reset/${token}` },
      );
    }
  }
  return { notice: "Se este e-mail tiver uma conta, enviamos um link para criar uma nova senha. Confira também a caixa de spam." };
}

/** Define a nova senha a partir do link. Todas as sessões abertas da conta são encerradas. */
export async function resetPassword(_: FormState, fd: FormData): Promise<FormState> {
  const token = str(fd, "token");
  const password = str(fd, "password");
  const confirm = str(fd, "confirm");
  if (!token) return { error: "Link inválido" };
  if (!password || password.length < 8) return { error: "A senha deve ter pelo menos 8 caracteres" };
  if (password !== confirm) return { error: "As senhas não conferem" };
  const user = await consumeReset(token, password);
  if (!user) return { error: "Este link expirou ou já foi usado. Peça um novo." };
  await clearPasswordAttempts(user.email);
  redirect("/login?reset=1");
}
