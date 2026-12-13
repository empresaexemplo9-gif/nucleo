"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { finishEmbeddedSignup, startEmbeddedSignup } from "@/actions/whatsapp";

export type SignupProps = { ready: boolean; url: string | null; code: string | null; error: string | null };
type Num = { id: string; display: string; name: string };

/**
 * Conexão pelo cadastro da Meta, disponível para o administrador de qualquer empresa:
 * 1. abre o cadastro na Meta; 2. ao voltar, o sistema lista os números compartilhados; 3. a pessoa confirma qual conectar.
 * Nada é conectado sem essa confirmação, que mostra o número.
 */
export function EmbeddedSignup({ signup, connected }: { signup: SignupProps; connected: boolean }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [state, setState] = useState<{ step: "idle" } | { step: "loading" } | { step: "pick"; ticket: string; numbers: Num[] } | { step: "error"; message: string }>(
    signup.error ? { step: "error", message: `A Meta informou: ${signup.error}` } : signup.code ? { step: "loading" } : { step: "idle" },
  );
  const started = useRef(false);

  useEffect(() => {
    if (!signup.code || started.current) return;
    started.current = true; // o código vale uma vez só
    startEmbeddedSignup(signup.code)
      .then((r) => setState(r.ok ? { step: "pick", ticket: r.ticket, numbers: r.numbers } : { step: "error", message: r.error }))
      .catch(() => setState({ step: "error", message: "Não foi possível falar com o servidor. Tente de novo." }))
      // tira o código do endereço: recarregar a página não tenta usá-lo outra vez
      .finally(() => router.replace("/settings/whatsapp", { scroll: false }));
  }, [signup.code, router]);

  if (state.step === "idle" && !(signup.ready && signup.url)) return null;

  return (
    <div className="mb-4 rounded-[var(--radius-sm)] border border-line bg-surface-2 p-4">
      {state.step === "loading" && (
        <p className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Concluindo o cadastro com a Meta…</p>
      )}
      {state.step === "error" && (
        <div role="alert" className="space-y-2">
          <p className="text-sm font-medium text-err">Não foi possível concluir a conexão</p>
          <p className="text-sm text-muted">{state.message}</p>
          {signup.ready && signup.url && (
            <a href={signup.url}><Button variant="secondary" size="sm" trail={<ExternalLink className="size-3.5" />}>Refazer o cadastro na Meta</Button></a>
          )}
        </div>
      )}
      {state.step === "pick" && (
        <div className="space-y-3">
          <p className="text-sm font-medium">{state.numbers.length === 1 ? "Confirme o número que será conectado a esta empresa" : "Escolha o número que será conectado a esta empresa"}</p>
          <ul className="space-y-2">
            {state.numbers.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-line bg-surface p-3">
                <div>
                  <p className="text-sm font-medium">{n.display || `Número ${n.id}`}</p>
                  {n.name && <p className="text-xs text-muted">{n.name}</p>}
                </div>
                <Button size="sm" loading={pending} onClick={() => run(() => finishEmbeddedSignup(state.ticket, n.id), { onSuccess: () => setState({ step: "idle" }) })}>
                  {connected ? "Trocar para este número" : "Conectar este número"}
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">As mensagens da empresa passarão a sair deste número. Se não reconhecer o número, não conecte.</p>
        </div>
      )}
      {state.step === "idle" && signup.ready && signup.url && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">{connected ? "Conectar outro número pela Meta" : "Conecte o WhatsApp da sua empresa"}</p>
            <p className="text-xs text-muted">Você entra com o Facebook da empresa, escolhe ou cria a conta do WhatsApp Business e registra o número. Ao terminar, volta para esta página para confirmar.</p>
          </div>
          <a href={signup.url}><Button variant={connected ? "secondary" : "primary"} trail={<ExternalLink className="size-3.5" />}>Conectar com a Meta</Button></a>
        </div>
      )}
    </div>
  );
}
