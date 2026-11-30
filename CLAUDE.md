# CLAUDE.md

Guia para trabalhar neste repositório. Veja o `README.md` para visão geral e setup.

## Visão rápida

SPA React 19 + Vite 8 + Tailwind 4 que divide despesas entre amigos, usando Supabase (`expenses`, `members`, `app_settings` + Auth) direto do browser. UI em **português (pt-BR)**, responsiva (mobile = principal, desktop com sidebar), tema escuro com glassmorphism e gradientes suaves. JavaScript puro, sem TypeScript, sem testes.

## Comandos

```bash
npm run dev      # dev server
npm run build    # build → dist/
npm run lint     # ESLint (rodar antes de concluir qualquer mudança)
```

Sem suíte de testes: valide com `npm run lint` + `npm run build` e, para UI, com `npm run dev` (Playwright CLI para screenshots mobile/desktop). Atenção: no WSL sobre `/mnt/c`, o `npm` do PATH pode ser o do Windows; o `node_modules` precisa ser instalado pelo mesmo ambiente que roda o projeto.

## Arquitetura

- `src/App.jsx`: orquestra hooks, perfil atual, rotas e toasts.
- `src/lib/debts.js`: **cálculo de dívidas** (puro, em centavos, par = objeto `{a,b}`). Qualquer mudança de regra financeira vai aqui.
- `src/lib/format.js`: moeda/data pt-BR, `parseMoney`, `toCents`. Datas `YYYY-MM-DD` são tratadas como locais.
- `src/hooks/`: `useExpenses` (CRUD + mapeamento snake↔camel), `useMembers` (membros + configurações), `useAuth` (Supabase Auth, só admin), `useRoute` (hash `#/dividas|lancar|historico|admin`).
- `src/components/`: telas e UI. Classes utilitárias de design (`.glass`, `.btn`, `.input`, `.label`, `.chip`) ficam em `src/index.css`.
- Banco: `supabase/migrations/*.sql` (versionar toda alteração de schema aqui).
- Pagamento de dívida = linha em `expenses` com `is_settlement: true`, `payer` = devedor, `involved: [credor]`.
- Perfil atual em `localStorage['patota_user']`. Não é autenticação. Só a área admin usa login real; a **Visão geral** (todas as dívidas) existe apenas dentro da Administração.
- Lançamentos guardam `created_by` (nome do membro; migração `002`). Editar/excluir: o autor (ou o pagador, em registros antigos) e o admin logado (`auth.session`). **Essa regra é só no front-end** — enquanto `expenses` estiver aberto (sem RLS), não é segurança de verdade. Pagamentos (`is_settlement`) só podem ser excluídos, não editados.
- Composição do valor de cada dívida lista só os lançamentos do mês atual; os anteriores viram uma linha agregada.
- Membros e chaves Pix vêm do banco (tabela `members`); nada de dados pessoais no código ou em env.

## Convenções

- Textos de UI e commits em português; títulos/labels seguem as Web Interface Guidelines (labels visíveis, `…` em placeholders, foco visível, `prefers-reduced-motion`, `tabular-nums` em valores).
- Estilo: Tailwind inline + componentes em `index.css`; visual inspirado em app fintech escuro: fundo preto `#050304` com glow vinho/carmim no topo, cards glass (`.glass`, `.glass-red`), acento carmim só em ações/ativos, verde só para valores a receber, resto neutro (avatares cinza). Sem neon e sem texto em gradiente.
- Dinheiro sempre em centavos inteiros nos cálculos; exibir com `formatBRL`.
- Nunca commitar `.env.local`. Não colocar chaves Pix/CPF/e-mails em código, SQL ou docs.
- `tailwind.config.js` é legado (Tailwind 4 não usa) e aparece modificado só por fim de linha.

## Backlog

1. **RLS de `expenses`** e proteção do app (hoje link aberto; decisão do dono: tratar depois). Hoje qualquer pessoa com o link lê/altera despesas.
2. **Histórico do git** ainda contém chaves Pix antigas (já removidas do código): avaliar reescrever o histórico e trocar as chaves se necessário.
3. **Testes** (Vitest) para `lib/debts.js`: compensação entre pares, liquidação parcial, nomes com hífen, divisão com centavos, pagador fora dos envolvidos.
4. Realtime/refetch entre dispositivos (`supabase.channel`).
5. Divisão desigual, editar despesa, exportar extrato, PWA.
6. Limpeza: assets do template (`src/assets`, `public/icons.svg`), devDependencies inúteis (`init`, `npx`, `autoprefixer`, `postcss`), `tailwind.config.js`.

## Fluxo de trabalho sugerido

1. Escolher um item do backlog acima (ou pedido do usuário) e confirmar escopo.
2. Mudanças pequenas e focadas; manter o idioma e estilo existentes.
3. `npm run lint && npm run build` antes de finalizar.
4. Atualizar este arquivo/README quando uma decisão de arquitetura ou um item do backlog mudar.
