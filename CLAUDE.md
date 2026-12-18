@AGENTS.md

# Memória do projeto

Antes de qualquer trabalho, leia `docs/crm/00-visao-geral.md`. Ele aponta para o estado atual (`20-progresso.md`), o que fazer em seguida (`21-proximos-passos.md`) e o backlog priorizado (`15-backlog.md`).

Regras deste repositório:

- Trabalhe direto no branch `main` (o único do repositório e o padrão do GitHub), sem criar branches nem PRs. Cada envio publica em produção.
- Antes de enviar: `npm run check`, `npm run test:integration` (exige Postgres local; ver `docs/crm/19-ferramentas.md`) e `npm run build`.
- Mudanças no banco só aditivas (colunas opcionais, tabelas novas). Nunca use `--accept-data-loss`.
- O build não altera o banco. Mudança de estrutura: `npm run db:plano`, depois `npm run db:aplicar -- --confirmar=<banco@servidor>`, sempre antes de publicar o código que depende dela (ver `docs/crm/23-publicacao-e-banco.md`).
- Só declare algo como pronto depois de testar no navegador; registre em `docs/crm/20-progresso.md` o que foi testado e o que não foi.
- Interface, comentários e documentação em português do Brasil.
- Não coloque segredos nem dados reais de clientes em código, testes ou documentação.
