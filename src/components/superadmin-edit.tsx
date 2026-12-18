"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { Button, cn, Field, Input, Modal, Textarea } from "./ui";
import { ModuleIcon } from "./module-icon";
import { useOrg } from "./org-context";
import { useAction } from "./use-action";
import { createModule, deleteModule, installModuleTemplates } from "@/actions/modules";
import { setCrmFeature } from "@/actions/settings";
import { MODULE_TEMPLATES } from "@/lib/module-templates";
import { moduleName, planModuleInstall, SENSITIVE_MODULES } from "@/lib/module-catalog";
import type { CrmFeature } from "@/lib/labels";

/**
 * Edição direta pelo superadmin: módulos e itens do CRM são adicionados e removidos no próprio menu e
 * nas páginas, sem passar pela aba Configurações. Só aparece para o superadmin (o servidor também confere).
 */

/** Remove um módulo de controle interno (com seus registros), depois de confirmar. */
export function useRemoveModule() {
  const { run, pending } = useAction();
  const router = useRouter();
  const remove = (m: { id: string; name: string }, after?: string) => {
    if (!confirm(`Remover o módulo "${m.name}" desta empresa? Todos os registros dele serão excluídos e esta ação não pode ser desfeita.`)) return;
    run(() => deleteModule(m.id), { onSuccess: () => after && router.push(after) });
  };
  return { remove, pending };
}

/** Liga ou desliga um item do CRM (Propostas, Pedidos, WhatsApp…) para a empresa atual. */
export function useCrmFeature() {
  const { run, pending } = useAction();
  const toggle = (key: CrmFeature, on: boolean, label: string) => {
    if (!on && !confirm(`Remover "${label}" do menu desta empresa? Os dados continuam guardados e o item pode ser adicionado de volta a qualquer momento.`)) return;
    run(() => setCrmFeature(key, on));
  };
  return { toggle, pending };
}

/** Botão pequeno de remover, mostrado ao lado de um item quando o superadmin está editando. */
export function RemoveButton({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={`Remover ${label}`}
      title={`Remover ${label}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      className={cn("inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-[color-mix(in_oklab,var(--err)_12%,transparent)] hover:text-err", className)}
    >
      <Trash2 className="size-3.5" />
    </button>
  );
}

const SWATCHES = ["#b48a4f", "#3c78c0", "#17905f", "#cf3a56", "#b7791f", "#7d5bbe", "#0f8b8d", "#7d828c"];

/** Janela para adicionar módulos: modelos prontos ainda não instalados ou um módulo criado do zero. */
export function AddModuleModal({ open, onClose, group }: { open: boolean; onClose: () => void; group?: string }) {
  const { modules } = useOrg();
  const router = useRouter();
  const { run, pending } = useAction();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [scratch, setScratch] = useState(false);
  const [color, setColor] = useState(SWATCHES[0]!);
  const [sensitiveReviewed, setSensitiveReviewed] = useState(false);
  const installed = new Set(modules.flatMap((m) => m.templateKey ? [m.templateKey] : []));
  const plan = planModuleInstall([...picked], installed);
  const sensitive = plan.missing.filter((key) => Object.hasOwn(SENSITIVE_MODULES, key));
  const available = MODULE_TEMPLATES.filter((t) => !installed.has(t.key));
  const close = () => {
    setPicked(new Set());
    setScratch(false);
    setSensitiveReviewed(false);
    onClose();
  };
  const toggle = (k: string) => {
    setSensitiveReviewed(false);
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  };

  return (
    <Modal open={open} onClose={close} title={scratch ? "Novo módulo do zero" : "Adicionar módulo"} description={group && !scratch ? `Grupo do menu: ${group}` : undefined} wide>
      {scratch ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            fd.set("color", color);
            run(() => createModule(fd), {
              onSuccess: (r) => {
                close();
                if (r.id) router.push(`/settings/modules/${r.id}`);
              },
            });
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome (plural) *"><Input name="name" required autoFocus placeholder="Ex.: Vistorias" /></Field>
            <Field label="Nome (singular) *"><Input name="singular" required placeholder="Ex.: Vistoria" /></Field>
          </div>
          <Field label="Descrição"><Textarea name="description" rows={2} placeholder="Para que serve este controle?" /></Field>
          <div className="flex flex-wrap items-center gap-1.5">
            {SWATCHES.map((c) => (
              <button key={c} type="button" aria-label={c} onClick={() => setColor(c)} className={cn("size-7 rounded-full border-2 transition", color === c ? "border-fg" : "border-transparent")} style={{ background: c }} />
            ))}
          </div>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="secondary" onClick={() => setScratch(false)}>Voltar</Button>
            <Button loading={pending}>Criar e adicionar campos</Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          {available.length ? (
            <div className="scroll-thin grid max-h-[55vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {available.map((t) => {
                const on = picked.has(t.key);
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => toggle(t.key)}
                    aria-pressed={on}
                    className={cn("flex items-start gap-3 rounded-[10px] border p-3 text-left transition", on ? "border-[var(--accent)] bg-tint" : "border-line hover:border-line-strong")}
                  >
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[8px] border border-line bg-surface-2" style={{ color: t.color }}>
                      <ModuleIcon name={t.icon} className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{t.name}</span>
                      <span className="line-clamp-2 block text-xs text-muted">{t.description}</span>
                    </span>
                    <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", on ? "border-transparent bg-[var(--accent)] text-white" : "border-line")}>{on && <Check className="size-3" />}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted">Todos os modelos prontos já estão instalados nesta empresa. Crie um módulo do zero.</p>
          )}
          {plan.dependencies.length > 0 && <p className="text-sm"><strong>Dependências obrigatórias incluídas:</strong> {plan.dependencies.map(moduleName).join(" · ")}</p>}
          {sensitive.map((k) => <p className="text-xs text-fg-2" key={k}><strong>{moduleName(k)}:</strong> {SENSITIVE_MODULES[k]}</p>)}
          {sensitive.length > 0 && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={sensitiveReviewed} onChange={(event) => setSensitiveReviewed(event.target.checked)} /> Li os pré-requisitos e entendo que instalar o modelo não autoriza o uso com dados reais.</label>}
          <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-4">
            <Button type="button" variant="secondary" trail={<Plus className="size-3.5" />} onClick={() => setScratch(true)}>Criar do zero</Button>
            <Button loading={pending} disabled={!plan.missing.length || (sensitive.length > 0 && !sensitiveReviewed)} onClick={() => run(() => installModuleTemplates([...picked], plan.missing, sensitiveReviewed), { onSuccess: close })}>
              {plan.missing.length ? `Adicionar ${plan.missing.length} módulo(s)` : "Selecione os módulos"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** Botão "Adicionar módulo" para usar dentro das páginas (painel, páginas de módulos). */
export function AddModuleButton({ group, label = "Adicionar módulo", variant = "secondary" }: { group?: string; label?: string; variant?: "secondary" | "primary" }) {
  const { superadmin } = useOrg();
  const [open, setOpen] = useState(false);
  if (!superadmin) return null;
  return (
    <>
      <Button variant={variant} size="sm" trail={<Plus className="size-3.5" />} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <AddModuleModal open={open} onClose={() => setOpen(false)} group={group} />
    </>
  );
}

/** Lixeira sobre o cartão de um módulo (painel) ou no topo da página do módulo. */
export function RemoveModuleButton({ id, name, after, asButton }: { id: string; name: string; after?: string; asButton?: boolean }) {
  const { superadmin } = useOrg();
  const { remove, pending } = useRemoveModule();
  if (!superadmin) return null;
  if (asButton)
    return (
      <Button variant="secondary" loading={pending} trail={<Trash2 className="size-3.5" />} onClick={() => remove({ id, name }, after)}>
        Remover módulo
      </Button>
    );
  return <RemoveButton label={name} onClick={() => remove({ id, name }, after)} className="bg-surface-1/80 backdrop-blur" />;
}
