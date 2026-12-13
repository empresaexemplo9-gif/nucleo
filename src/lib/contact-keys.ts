import { phoneKey } from "./whatsapp/phone";

/**
 * Chaves que identificam a mesma pessoa em cadastros diferentes: e-mail (sem maiúsculas) e telefone
 * (tolerante a DDI, máscara e nono dígito). Dois contatos com qualquer chave em comum são possíveis duplicados.
 */
export function contactKeys(c: { email?: string | null; phone?: string | null; whatsapp?: string | null }) {
  const keys = new Set<string>();
  const email = c.email?.trim().toLowerCase();
  if (email && email.includes("@")) keys.add(`e:${email}`);
  for (const p of [c.phone, c.whatsapp]) {
    const k = phoneKey(p);
    if (k) keys.add(`t:${k}`);
  }
  return [...keys];
}

/** Agrupa registros que compartilham alguma chave, direta ou indiretamente (A~B e B~C formam um grupo só). */
export function groupByKeys<T extends { id: string }>(items: T[], keysOf: (item: T) => string[]): T[][] {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(x, r);
    return r;
  };
  const byKey = new Map<string, string>();
  for (const it of items) {
    parent.set(it.id, it.id);
    for (const k of keysOf(it)) {
      const other = byKey.get(k);
      if (other) parent.set(find(it.id), find(other));
      else byKey.set(k, it.id);
    }
  }
  const groups = new Map<string, T[]>();
  for (const it of items) {
    const root = find(it.id);
    groups.set(root, [...(groups.get(root) ?? []), it]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}
