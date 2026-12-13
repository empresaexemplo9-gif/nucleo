# ADR-001 · Manter o monólito modular em Next.js

- **Situação:** aceita (13/12/2026)
- **Contexto:** o sistema é um único aplicativo Next.js com Prisma e Postgres, com cerca de 25 mil linhas. A missão pede escala global, o que costuma levar à ideia de separar serviços.
- **Decisão:** manter um único aplicativo, organizado por módulos (`src/actions`, `src/lib`, `src/app`), e acrescentar peças de infraestrutura (fila, armazenamento, auditoria) como serviços gerenciados.
- **Por quê:** não há volume medido que exija separação; a equipe é pequena; um só deploy mantém a entrega rápida. Os problemas reais encontrados (migrações, fila, arquivos, testes) não se resolvem separando serviços.
- **Consequências:** toda a escrita continua nas Server Actions. O primeiro candidato a virar serviço próprio é a mensageria do WhatsApp, quando o volume de webhooks competir com o uso interativo.
- **Quando rever:** acima de 10.000 usuários ativos por dia, ou quando o tempo de build passar de 10 minutos.
