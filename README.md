# 💸 Financeiro Patota

Aplicativo web (mobile-first) para dividir despesas de um grupo de amigos ("a Patota") e acertar as contas: quem pagou, quem deve a quem, quanto falta e qual a chave Pix para pagar.

## Funcionalidades

- **Escolha do espaço** – a tela inicial oferece **Patota** (privada, entra com PIN; o PIN identifica o membro, primeiro acesso cria o PIN, o membro troca o PIN em Configurações e o admin reseta se esquecer) e **PatoTrip** (aberto a convidados, sem PIN). Requer a migração `006` e login anônimo habilitado no Supabase.
- **Administração** (`#/admin`) – login com e-mail e senha (Supabase Auth) para ver a **visão geral** de todas as dívidas, editar o nome do grupo, adicionar/renomear/ativar/desativar/excluir membros e cadastrar chaves Pix. Renomear um membro atualiza também o histórico.
- **Dívidas (dashboard)** – no perfil individual mostra o **total que a pessoa deve** e o **total que vai receber**; e o saldo líquido. Cada dívida (saldo líquido entre um par) traz:
  - composição do valor (cada lançamento soma ou abate);
  - data limite (maior vencimento entre os lançamentos do par);
  - chave Pix do credor com botão "Copiar";
  - botão **Registrar pagamento** (total ou parcial).
- **Lançar despesa** – valor, descrição, quem pagou, vencimento opcional e entre quem dividir (divisão igual ou com **valores diferentes** por pessoa, com atalhos "Todos" / "Só quem pagou").
- **Histórico (extrato)** – todos os lançamentos e pagamentos, do mais recente ao mais antigo. Quem fez o lançamento (e o administrador logado) pode **editar** ou **apagar**; pagamentos só podem ser apagados.
- **PatoTrip** – segundo espaço, alternado por `Patota | PatoTrip` no topo (mobile) e na sidebar (desktop). Cada pessoa vê só as viagens em que é membro.
  - **Viagens** (`#/viagens`): nome, destino, período, membros (da Patota ou convidados só daquela viagem), arquivar e apagar. O card mostra total, progresso e o seu saldo.
  - **Detalhe da viagem** (`#/viagens/<id>`): resumo (total, quitado, aguardando, falta), "Você deve" / "Você vai receber" e três abas: **Custos**, **Minha parte** e **Membros**.
  - **Custos**: título, descrição, categoria (Estadia, Transporte, Gasolina, Alimentação, Passeios, Outros), valor, responsável pelo pagamento, divisão igual entre os membros e **parcelas** (1 a 24, com 1º vencimento). Mostra o valor mensal por pessoa e quem já pagou.
  - **Status da parcela**: a pessoa marca "Marquei como pago" e o responsável confirma ("Confirmar recebido"). Estados: Pendente, Aguardando confirmação, Pago, Em atraso, Parcial; o responsável conta como pago.
  - **Minhas parcelas** (`#/parcelas`): tudo o que você deve em todas as viagens, agrupado por mês, com o valor do mês, próximo vencimento e botão de copiar Pix.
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
├── supabase/migrations/       # 001–006 (schema, RLS, rename_member, realtime, PIN)
└── src/
    ├── main.jsx
    ├── App.jsx               # orquestra hooks, rotas (hash) e telas
    ├── supabaseClient.js
    ├── index.css             # tokens, glassmorphism e componentes utilitários
    ├── lib/
    │   ├── debts.js          # cálculo de dívidas (centavos inteiros, puro e testável)
    │   ├── format.js         # moeda, datas e parse de valores (pt-BR)
    │   ├── export.js         # CSV do extrato
    │   └── trips.js          # PatoTrip: parcelas, status e resumos (puro e testado)
    ├── hooks/                # useAuth, useMembers, useExpenses, useTrips, useRoute, useLiveReload
    └── components/           # AppShell, ProfilePicker, DebtsView, ExpenseForm,
        │                     # HistoryView, SettlementModal, AdminView, ui
        └── trips/            # TripsView, TripDetail, CostCard, CostForm,
                              # InstallmentList, MyInstallmentsView, shared, tripHelpers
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

Tabelas do PatoTrip (migração 005):

| Tabela | Descrição |
| --- | --- |
| `trips` | viagem: `name`, `destination`, `start_date`, `end_date`, `archived`, `created_by` |
| `trip_members` | membros da viagem: `trip_id`, `name`, `is_guest`, `pix_key` (convidados) |
| `trip_costs` | custo: `title`, `description`, `category`, `amount_cents`, `payer` (responsável), `installments`, `first_due` |
| `trip_cost_shares` | parte de cada pessoa no custo, em centavos (antes de parcelar) |
| `trip_installment_payments` | parcelas marcadas (`claimed` ou `paid`); ausência de linha = pendente |

Migrações em `supabase/migrations/` (rodar em ordem): `001` membros/configurações, `002` `created_by`, `003` baseline + RLS de `expenses` (políticas ainda abertas), `004` `shares_cents`, função `rename_member` (renomear atômico) e publicação Realtime, `005` PatoTrip (`trips`, `trip_members`, `trip_costs`, `trip_cost_shares`, `trip_installment_payments`; RLS aberta como `expenses`).

Tabelas de membros e configurações (001):

- `members` – `id`, `name` (único), `pix_key`, `active`, `position`.
- `app_settings` – linha única com `group_name`.

RLS: `members` e `app_settings` têm leitura aberta (anon) e escrita só para usuários autenticados (admin). `expenses` e as tabelas do PatoTrip ainda têm políticas abertas (veja o backlog em `CLAUDE.md`).

## Configuração

Pré-requisitos: Node.js 20+ e um projeto Supabase.

1. `npm install`
2. No Supabase (SQL Editor), rode em ordem `supabase/migrations/001` a `005`.
3. Em *Authentication > Users*, crie o usuário administrador (e-mail + senha) e desative *Allow new users to sign up*.
4. Crie `.env.local` (ignorado pelo git via `*.local`):

```env
VITE_SUPABASE_URL=https://SEU_PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua_anon_key
```

5. `npm run dev`, abra `#/admin`, entre e cadastre as chaves Pix de cada membro.

> `VITE_MEMBERS` e `VITE_PIX_KEYS` não são mais usadas — membros e Pix agora ficam no banco.

### Notificações push (opcional)

Só para membros com PIN (ativam em *Configurações*). Passos:

1. Rode `supabase/migrations/010_push_notifications.sql`.
2. Gere as chaves VAPID: `npx web-push generate-vapid-keys`.
3. Coloque a **pública** no `.env.local` / variáveis do deploy: `VITE_VAPID_PUBLIC_KEY=...`.
4. Publique a função com a **privada** como secret (nunca no código):
   `supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:seu@email`
   e `supabase functions deploy notify`.

No iPhone o app precisa estar instalado pela Tela de Início (iOS 16.4+). Só funciona no build publicado (HTTPS), não no `npm run dev`.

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

Veja o backlog em [`CLAUDE.md`](./CLAUDE.md): RLS de `expenses` e do PatoTrip (hoje abertas, e as regras de quem edita/confirma são só no front-end), histórico do git com dados antigos, ícones PWA e melhorias do PatoTrip.
