"use client";
import Link from "next/link";
import { useActionState, useState, type FormEvent } from "react";
import { acceptInvite, login, register, requestPasswordReset, resetPassword } from "@/actions/auth";
import { Button, Field, Input, Select } from "@/components/ui";

/**
 * O React limpa os campos do formulário quando a ação termina; sem isto, um erro (senha errada, e-mail já
 * cadastrado) apagava tudo o que a pessoa tinha digitado. Guarda o que foi enviado para devolver aos campos.
 * Senhas nunca são guardadas.
 */
function useTyped() {
  const [typed, setTyped] = useState<Record<string, string>>({});
  const remember = (e: FormEvent<HTMLFormElement>) => {
    const kept: Record<string, string> = {};
    for (const [k, v] of new FormData(e.currentTarget)) if (typeof v === "string" && k !== "password" && k !== "confirm") kept[k] = v;
    setTyped(kept);
  };
  return { typed, remember };
}

function NoticeBox({ notice }: { notice?: string }) {
  if (!notice) return null;
  return <div className="animate-in rounded-[var(--radius-sm)] border border-[color-mix(in_oklab,var(--ok)_40%,transparent)] bg-[color-mix(in_oklab,var(--ok)_8%,transparent)] px-3 py-2.5 text-sm text-fg">{notice}</div>;
}

function ErrorBox({ error }: { error?: string }) {
  if (!error) return null;
  return <div className="animate-in rounded-[var(--radius-sm)] border border-[color-mix(in_oklab,var(--err)_40%,transparent)] bg-[color-mix(in_oklab,var(--err)_8%,transparent)] px-3 py-2.5 text-sm text-err">{error}</div>;
}

export function LoginForm({ next, org, allowSignup, notice }: { next?: string; org?: string | null; allowSignup: boolean; notice?: string }) {
  const [state, action, pending] = useActionState(login, undefined);
  const { typed, remember } = useTyped();
  return (
    <form action={action} onSubmit={remember} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="org" value={org ?? ""} />
      <Field label="E-mail">
        <Input name="email" type="email" autoComplete="email" required autoFocus placeholder="voce@empresa.com" className="h-11" defaultValue={typed.email} />
      </Field>
      <Field label="Senha">
        <Input name="password" type="password" autoComplete="current-password" required placeholder="••••••••" className="h-11" />
      </Field>
      <p className="-mt-1 text-right text-sm">
        <Link href={org ? `/forgot?org=${org}` : "/forgot"} className="font-medium text-accent-text underline-offset-4 hover:underline">
          Esqueci minha senha
        </Link>
      </p>
      <ErrorBox error={state?.error} />
      <NoticeBox notice={state?.notice ?? (state?.error ? undefined : notice)} />
      <Button size="lg" trail className="w-full justify-between" loading={pending}>Entrar</Button>
      {allowSignup && (
        <p className="text-center text-sm text-muted">
          Ainda não tem conta?{" "}
          <Link href="/register" className="font-medium text-accent-text underline-offset-4 hover:underline">
            Criar conta grátis
          </Link>
        </p>
      )}
    </form>
  );
}

const SEGMENTS = ["Serviços / Assistência técnica", "Software / SaaS", "Construção / Arquitetura", "Imobiliária", "Câmbio / Moedas estrangeiras", "Agronegócio", "Indústria", "Varejo / Comércio", "Moda / Roupas e acessórios", "Saúde / Clínicas", "Beleza / Estética", "Academia / Estúdio fitness", "Educação", "Jurídico / Advocacia", "Agência / Marketing", "Consultoria", "Corretora de seguros", "Outro"];

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, undefined);
  const { typed, remember } = useTyped();
  return (
    <form action={action} onSubmit={remember} className="space-y-4">
      <Field label="Seu nome">
        <Input name="name" required autoFocus placeholder="Maria Silva" defaultValue={typed.name} />
      </Field>
      <Field label="Nome da empresa">
        <Input name="company" required placeholder="Acme Ltda" defaultValue={typed.company} />
      </Field>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <Field label="Segmento">
          <Select name="segment" defaultValue={typed.segment ?? ""}>
            <option value="">Selecione…</option>
            {SEGMENTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="Cor da marca">
          <input type="color" name="color" defaultValue={typed.color ?? "#b48a4f"} className="h-9 w-14 cursor-pointer rounded-lg" />
        </Field>
      </div>
      <Field label="E-mail">
        <Input name="email" type="email" required autoComplete="email" placeholder="voce@empresa.com" defaultValue={typed.email} />
      </Field>
      <Field label="Senha" hint="Mínimo de 8 caracteres">
        <Input name="password" type="password" required minLength={8} autoComplete="new-password" />
      </Field>
      <ErrorBox error={state?.error} />
      <NoticeBox notice={state?.notice} />
      <Button size="lg" trail className="w-full justify-between" loading={pending}>Criar minha conta</Button>
      <p className="text-center text-sm text-muted">
        Já tem conta?{" "}
        <Link href="/login" className="font-medium text-accent-text underline-offset-4 hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}

export function InviteForm({ token, email, existing }: { token: string; email: string; existing: boolean }) {
  const [state, action, pending] = useActionState(acceptInvite, undefined);
  const { typed, remember } = useTyped();
  return (
    <form action={action} onSubmit={remember} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="E-mail">
        <Input value={email} disabled readOnly />
      </Field>
      {!existing && (
        <Field label="Seu nome">
          <Input name="name" required autoFocus defaultValue={typed.name} />
        </Field>
      )}
      <Field label={existing ? "Sua senha atual" : "Crie uma senha"} hint={existing ? undefined : "Mínimo de 8 caracteres"}>
        <Input name="password" type="password" required minLength={8} />
      </Field>
      <ErrorBox error={state?.error} />
      <NoticeBox notice={state?.notice} />
      <Button size="lg" trail className="w-full justify-between" loading={pending}>Aceitar convite</Button>
    </form>
  );
}

export function ForgotForm({ org }: { org?: string | null }) {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="E-mail da sua conta">
        <Input name="email" type="email" autoComplete="email" required autoFocus placeholder="voce@empresa.com" className="h-11" />
      </Field>
      <ErrorBox error={state?.error} />
      <NoticeBox notice={state?.notice} />
      <Button size="lg" trail className="w-full justify-between" loading={pending}>Enviar link</Button>
      <p className="text-center text-sm text-muted">
        <Link href={org ? `/login?org=${org}` : "/login"} className="font-medium text-accent-text underline-offset-4 hover:underline">
          Voltar para o login
        </Link>
      </p>
    </form>
  );
}

export function ResetForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState(resetPassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="E-mail">
        <Input value={email} disabled readOnly autoComplete="username" />
      </Field>
      <Field label="Nova senha" hint="Mínimo de 8 caracteres">
        <Input name="password" type="password" required minLength={8} autoComplete="new-password" autoFocus className="h-11" />
      </Field>
      <Field label="Repita a nova senha">
        <Input name="confirm" type="password" required minLength={8} autoComplete="new-password" className="h-11" />
      </Field>
      <ErrorBox error={state?.error} />
      <Button size="lg" trail className="w-full justify-between" loading={pending}>Salvar nova senha</Button>
    </form>
  );
}
