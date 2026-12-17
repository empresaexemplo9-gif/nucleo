@AGENTS.md

# Memória do projeto

Antes de qualquer trabalho, leia `docs/crm/00-visao-geral.md`. Ele aponta para o estado atual (`20-progresso.md`), o que fazer em seguida (`21-proximos-passos.md`) e o backlog priorizado (`15-backlog.md`).

Regras deste repositório:

- Trabalhe direto no branch `principal` (o padrão do repositório; chamava-se `main` até 17/12/2026), sem criar branches nem PRs. Cada envio publica em produção.
- Antes de enviar: `npm run check`, `npm run test:integration` (exige Postgres local; ver `docs/crm/19-ferramentas.md`) e `npm run build`.
- Mudanças no banco só aditivas (colunas opcionais, tabelas novas). Nunca use `--accept-data-loss`.
- Só declare algo como pronto depois de testar no navegador; registre em `docs/crm/20-progresso.md` o que foi testado e o que não foi.
- Interface, comentários e documentação em português do Brasil.
- Não coloque segredos nem dados reais de clientes em código, testes ou documentação.
