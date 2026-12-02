# 💸 Financeiro Patota

Aplicativo web (mobile-first) para dividir despesas de um grupo de amigos ("a Patota") e acertar as contas: quem pagou, quem deve a quem, quanto falta e qual a chave Pix para pagar.

## Funcionalidades

- **Seleção de perfil** – ao abrir, a pessoa escolhe quem é. A escolha fica salva no `localStorage` (`patota_user`). Não há login para usar o app (por enquanto).
- **Administração** (`#/admin`) – login com e-mail e senha (Supabase Auth) para ver a **visão geral** de todas as dívidas, editar o nome do grupo, adicionar/renomear/ativar/desativar/excluir membros e cadastrar chaves Pix. Renomear um membro atualiza também o histórico.
- **Dívidas (dashboard)** – no perfil individual mostra o **total que a pessoa deve** e o **total que vai receber**; e o saldo líquido. Cada dívida (saldo líquido entre um par) traz:
  - composição do valor (cada lançamento soma ou abate);
  - data limite (maior vencimento entre os lançamentos do par);
  - chave Pix do credor com botão "Copiar";
  - botão **Registrar pagamento** (total ou parcial).
- **Lançar despesa** – valor, descrição, quem pagou, vencimento opcional e entre quem dividir (divisão igual ou com **valores diferentes** por pessoa, com atalhos "Todos" / "Só quem pagou").
- **Histórico (extrato)** – todos os lançamentos e pagamentos, do mais recente ao mais antigo. Quem fez o lançamento (e o administrador logado) pode **editar** ou **apagar**; pagamentos só podem ser apagados.
- **Exportar CSV** do extrato (respeita o filtro; abre no Excel pt-BR).
- **Tempo real** – mudanças feitas em outro dispositivo aparecem sozinhas (Supabase Realtime) e a aba recarrega ao voltar ao foco.
- **PWA** – instalável na tela inicial (manifest + service worker simples; dados nunca são cacheados).
- Perfil individual vê apenas as dívidas em que está envolvido; a visão geral fica na Administração.

## Stack

| Camada | Tecnologia |
| --- | --- |
| UI | React 19 (JavaScript/JSX), layout responsivo mobile + desktop, glassmorphism |
| Build/dev | Vite 8 + `@vitejs/plugin-react` |
| Estilo | Tailwind CSS 4 (`@tailwindcss/vite`), tema escuro (fundo preto, glow carmim) |
| Fonte / ícones | Plus Jakarta Sans (Google Fonts) / `lucide-react` |
| Backend/DB/Auth | Supabase (Postgres + Auth, acesso direto do browser com a anon key) |
| Lint | ESLint 9 (flat config, react-hooks, react-refresh) |
| Deploy | Vercel |

## Estrutura

```
financeiro-patota/
├── index.html
├── supabase/migrations/       # 001–004 (schema, RLS, rename_member, realtime)
└── src/
    ├── main.jsx
    ├── App.jsx               # orquestra hooks, rotas (hash) e telas
    ├── supabaseClient.js
    ├── index.css             # tokens, glassmorphism e componentes utilitários
    ├── lib/
    │   ├── debts.js          # cálculo de dívidas (centavos inteiros, puro e testável)
    │   ├── format.js         # moeda, datas e parse de valores (pt-BR)
    │   └── export.js         # CSV do extrato
    ├── hooks/                # useAuth, useMembers, useExpenses, useRoute, useLiveReload
    └── components/           # AppShell, ProfilePicker, DebtsView, ExpenseForm,
                              # HistoryView, SettlementModal, AdminView, ui
```

## Como as dívidas são calculadas

1. Tudo é calculado em **centavos inteiros**. Cada despesa é dividida igualmente entre os `involved` (sem duplicatas); a sobra de centavos vai 1 a 1 para os primeiros da lista em ordem alfabética, então a soma das partes é sempre exata. Quem pagou não deve a si mesmo.
2. Para cada **par** de pessoas soma-se o saldo líquido entre elas (lançamentos em ambos os sentidos se compensam).
3. Pagamentos (`is_settlement = true`) são gravados como uma despesa em que `payer` é quem paga e `involved = [credor]`, abatendo o saldo do par.
4. Pares com saldo zero somem; o resultado é ordenado do maior para o menor valor. O par é guardado como `{a, b}` (nomes com hífen ou qualquer caractere funcionam).

## Modelo de dados (Supabase)

Tabela `expenses`:

| Coluna | Descrição |
| --- | --- |
| `id` | texto, gerado no cliente (UUID) |
| `title` | descrição |
| `amount` | valor total |
| `payer` | nome de quem pagou |
| `due_date` | data limite (opcional) |
| `involved` | lista de nomes que dividem o valor |
| `date_added` | timestamp ISO |
| `is_settlement` | `true` quando é pagamento de dívida |
| `created_by` | nome de quem lançou |
| `shares_cents` | partes em centavos, na mesma ordem de `involved` (`null` = divisão igual) |

Migrações em `supabase/migrations/` (rodar em ordem): `001` membros/configurações, `002` `created_by`, `003` baseline + RLS de `expenses` (políticas ainda abertas), `004` `shares_cents`, função `rename_member` (renomear atômico) e publicação Realtime.

Tabelas novas (001):

- `members` – `id`, `name` (único), `pix_key`, `active`, `position`.
- `app_settings` – linha única com `group_name`.

RLS: leitura aberta (anon) e escrita só para usuários autenticados (admin).

## Configuração

Pré-requisitos: Node.js 20+ e um projeto Supabase.

1. `npm install`
2. No Supabase (SQL Editor), rode em ordem `supabase/migrations/001` a `004`.
3. Em *Authentication > Users*, crie o usuário administrador (e-mail + senha) e desative *Allow new users to sign up*.
4. Crie `.env.local` (ignorado pelo git via `*.local`):

```env
VITE_SUPABASE_URL=https://SEU_PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua_anon_key
```

5. `npm run dev`, abra `#/admin`, entre e cadastre as chaves Pix de cada membro.

> `VITE_MEMBERS` e `VITE_PIX_KEYS` não são mais usadas — membros e Pix agora ficam no banco.

## Scripts

```bash
npm run dev       # servidor de desenvolvimento
npm run build     # build de produção em dist/
npm run preview   # serve o build localmente
npm run lint      # ESLint
npm test          # testes (Vitest)
```

## Deploy

Hospedado na Vercel. Defina `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` nas Environment Variables do projeto (ficam visíveis no bundle, como é normal para a anon key).

## Pontos de atenção conhecidos

Veja a seção de melhorias em [`CLAUDE.md`](./CLAUDE.md) (RLS da tabela `expenses`, testes, histórico do git com dados antigos, etc.).
