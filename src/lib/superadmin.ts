/**
 * Superadmin da plataforma (DRAP): acesso que edita a identidade visual e implanta módulos,
 * em qualquer empresa cliente. Vale para os e-mails fixos (trocáveis pela variável SUPERADMIN_EMAILS,
 * separados por vírgula) e para as contas marcadas como superadmin no banco (User.superadmin),
 * que um superadmin concede pela tela de usuários.
 */
const DEFAULT_SUPERADMINS = ["thiagohccarvalho00@gmail.com"];

export function superadminEmails() {
  const env = process.env.SUPERADMIN_EMAILS;
  const list = env ? env.split(",") : DEFAULT_SUPERADMINS;
  return list.map((e) => e.trim().toLowerCase()).filter(Boolean);
}

export function isSuperadminEmail(email: string | null | undefined) {
  return !!email && superadminEmails().includes(email.trim().toLowerCase());
}

/** Conta é superadmin: e-mail fixo da plataforma ou marcada no banco. */
export function isSuperadminUser(user: { email: string; superadmin?: boolean | null } | null | undefined) {
  return !!user && (!!user.superadmin || isSuperadminEmail(user.email));
}

export const SUPERADMIN_ONLY = "Somente o superadmin da plataforma pode fazer esta alteração.";
