# CLAUDE.md

Guia para trabalhar neste repositório. Veja o `README.md` para visão geral e setup.

## Visão rápida

SPA React 19 + Vite 8 + Tailwind 4 que divide despesas entre amigos, usando Supabase (`expenses`, `members`, `app_settings` + Auth) direto do browser. UI em **português (pt-BR)**, responsiva (mobile = principal, desktop com sidebar), tema escuro com glassmorphism e gradientes suaves. JavaScript puro, sem TypeScript. Testes (Vitest) só da lib pura.

## Comandos

```bash
npm run dev      # dev server
npm run build    # build → dist/
npm run lint     # ESLint (rodar antes de concluir qualquer mudança)
npm test         # Vitest (src/lib/*.test.js)
```

Valide com `npm run lint` + `npm test` + `npm run build` e, para UI, com `npm run dev` (Playwright CLI para screenshots mobile/desktop; no WSL o wrapper `playwright-cli` falha, use `cmd.exe /c C:\usr\local\playwright-cli.cmd`, e para não escrever no banco mocke `**/rest/v1/**` com `run-code`). Atenção: no WSL sobre `/mnt/c`, o `npm` do PATH pode ser o do Windows; o `node_modules` precisa ser instalado pelo mesmo ambiente que roda o projeto.

## Arquitetura

- `src/App.jsx`: orquestra hooks, perfil atual, rotas e toasts.
- `src/lib/debts.js`: **cálculo de dívidas** (puro, em centavos, par = objeto `{a,b}`). Qualquer mudança de regra financeira vai aqui.
- `src/lib/export.js`: CSV do extrato.
- Divisão desigual: `expenses.shares_cents` (int[] paralelo a `involved`; `null` = igual). Em `computeDebts` vira `sharesCents`; a soma tem que fechar com o valor (validado no form).
- Renomear membro: RPC `rename_member` (migração 004, atômica, inclui `created_by`).
- **PatoTrip** (espaço de viagens, migração `005`): rotas `#/viagens[/<id>]` e `#/parcelas`; o alternador de espaço fica no `AppShell` (espaço = `TRIP_ROUTES.includes(route)`); `useTrips` só carrega e escuta o realtime nessas rotas; regras puras em `lib/trips.js` (parcelas, status, resumo; testadas); UI em `components/trips/` (helpers/constantes em `tripHelpers.js`, para respeitar o lint do fast refresh). Custo = `trip_costs` (centavos, `payer` = responsável, `installments`, `first_due`, `link` opcional só p/ Estadia — migração `009`) + `trip_cost_shares` (parte de cada um antes de parcelar) + `trip_installment_payments` (ausência = pendente; `claimed` = a pessoa marcou, `paid` = o responsável confirmou). O responsável conta como pago; quem marcou como pago não fica "em atraso". Membros de viagem referenciam nomes (Patota ou convidado); `rename_member` propaga. Perfil só vê viagens em que é membro; editar/apagar custo = responsável ou quem lançou; editar/arquivar/apagar viagem = quem criou; marcar/confirmar parcela = a própria pessoa / o responsável (tudo regra de front-end, RLS aberta). A divisão do custo é sempre igual; o campo de parcelas guarda o texto digitado e normaliza (1–24) ao sair.
- PWA: `public/manifest.webmanifest` + `public/sw.js` (rede primeiro; só GET do mesmo domínio, nunca dados do Supabase).
- `src/lib/format.js`: moeda/data pt-BR, `parseMoney`, `toCents`. Datas `YYYY-MM-DD` são tratadas como locais.
- `src/hooks/`: `useExpenses` (CRUD + mapeamento snake↔camel), `useMembers` (membros + configurações), `useAuth` (Supabase Auth, só admin), `useTrips` (PatoTrip), `useRoute` (hash `#/dividas|lancar|historico|admin|viagens[/<id>]|parcelas`; retorna `{route, param}`), `useLiveReload` (Realtime + refetch ao focar a aba; falha em recarga não derruba a tela).
- `src/components/`: telas e UI. Classes utilitárias de design (`.glass`, `.btn`, `.input`, `.label`, `.chip`) ficam em `src/index.css`.
- Banco: `supabase/migrations/*.sql` (versionar toda alteração de schema aqui). 001–006 foram reconstruídas a partir do código (as originais nunca entraram no git): conferir com o banco real. `003` ligou RLS em `expenses` aberta; a `006` a substitui por política real (PIN/admin).
- Pagamento de dívida = linha em `expenses` com `is_settlement: true`, `payer` = devedor, `involved: [credor]`.
- **Acesso por espaço** (migração `006`): tela inicial `#/inicio` escolhe Patota (privada, PIN) ou PatoTrip (pública, sem PIN). PIN de 4–12 dígitos, hash bcrypt em `member_pins` (sem política; só as RPCs `pin_*` SECURITY DEFINER tocam). O PIN identifica o membro sozinho (por isso é único entre membros). Sessão = login **anônimo** do Supabase Auth ligado a um membro em `pin_sessions`; `usePin` cuida disso. RLS de `expenses` usa `is_patota()` (membro com PIN ou admin); escrita em `members`/`app_settings`/`rename_member` usa `is_admin()` (e-mail/senha, **não anônimo**). O membro troca o próprio PIN em `#/conta` (RPC `pin_change`, exige o PIN atual e conta erros no limite); se esquecer, o admin reseta em Administração (`pin_admin_reset`) e a pessoa cria outro no próximo acesso (migração `008`). Erros de PIN voltam como `jsonb {ok,error}` (exceção desfaria o contador anti força bruta: 5 erros/10 min por sessão, 30 global). Requer "Allow anonymous sign-ins" ligado e, de preferência, "Allow new users to sign up" desligado no Supabase. No PatoTrip, membros ativos da Patota (cadeado na lista) só entram com o PIN deles (`PinGate` com `expected`; `usePin.login(pin, expected)` desfaz a sessão se o PIN for de outra pessoa); convidados (`trip_members.is_guest`, nome que não é de membro) escolhem o nome sem PIN — checagem só de UI, as tabelas de viagem são abertas. Quem não tem PIN escolhe um nome (`localStorage['patotrip_user']`, sem autenticação; tabelas de viagem seguem abertas por requisito). `members.pix_key` continua legível por anon (o PatoTrip usa).
- **Notificações push** (migração `010`, só membros com PIN; convidados não registram aparelho): `push_subscriptions` (sem política; RPCs `push_subscribe/unsubscribe/status`), ligar/desligar em `#/conta` (`usePush`, `lib/push.js`); sair da conta remove o aparelho. Envio = Edge Function `supabase/functions/notify` (web-push, secrets VAPID; chave pública em `VITE_VAPID_PUBLIC_KEY`): o app chama `sendNotify({type:'expense'|'installment',…})` e a função monta texto/destinatários a partir do banco e só aceita eventos de até 10 min. Cobre nova cobrança, pagamento de dívida, parcela marcada/confirmada. `sw.js` trata `push`/`notificationclick`. Só funciona no build publicado (SW só em PROD). Ver README.
- **Configurações do membro** (`#/conta`, migração `007`, só com PIN): nome, Pix, foto e tema. Nome/Pix via RPC `member_update_profile` (renomeia via `_rename_member`, mesma propagação do admin); foto = bucket público `avatars` (`<member_id>.jpg`, 256px JPEG recortado no browser por `lib/image.js`) + RPC `member_set_avatar`; `members.avatar_url` chega pelo `useMembers` e o `Avatar` lê via `AvatarContext` (nome → URL). Tema claro/escuro (`useTheme`, `localStorage['patota_theme']`, por aparelho): `html[data-theme=light]` em `index.css` troca `--color-white/black` e inverte a escala `slate`, então os componentes não mudam; cores novas devem usar os tokens (`--app-bg`, utilidades slate/white).
- Só a área admin usa login real por e-mail; a **Visão geral** (todas as dívidas) existe apenas dentro da Administração.
- Lançamentos guardam `created_by` (nome do membro; migração `002`). Editar/excluir: o autor (ou o pagador, em registros antigos) e o admin logado (`auth.session`). **Essa regra é só no front-end**: o banco só exige PIN/admin, não checa autoria. Pagamentos (`is_settlement`) só podem ser excluídos, não editados.
- Composição do valor de cada dívida lista **todos** os lançamentos do par (extrato completo), agrupados por mês, do mais recente ao mais antigo; o resumo abaixo (cobrado, abatido, resta) sempre bate com o valor da dívida.
- Membros e chaves Pix vêm do banco (tabela `members`); nada de dados pessoais no código ou em env.

## Convenções

- Título do app (`font-brand`, classe do Tailwind) usa a fonte **Sprite Graffiti** (`public/fonts/sprite-graffiti.otf`), sempre em maiúsculas. Licença: grátis só para uso pessoal (Arsek & Erase); trocar por outra fonte se o app virar comercial/público.
- Textos de UI e commits em português; títulos/labels seguem as Web Interface Guidelines (labels visíveis, `…` em placeholders, foco visível, `prefers-reduced-motion`, `tabular-nums` em valores).
- Estilo: Tailwind inline + componentes em `index.css`; visual inspirado em app fintech escuro: fundo preto `#050304` com glow vinho/carmim no topo, cards glass (`.glass`, `.glass-red`), acento carmim só em ações/ativos, verde só para valores a receber, resto neutro (avatares cinza). Sem neon e sem texto em gradiente.
- Dinheiro sempre em centavos inteiros nos cálculos; exibir com `formatBRL`.
- Nunca commitar `.env.local`. Não colocar chaves Pix/CPF/e-mails em código, SQL ou docs.

## Backlog

1. **RLS**: `expenses` já exige PIN/admin (006), mas qualquer membro com PIN altera lançamentos de outro (regra de autor é só front-end) e as tabelas do PatoTrip + `members.pix_key` seguem abertas (PatoTrip é público por decisão).
2. **Histórico do git** ainda contém chaves Pix antigas (já removidas do código): avaliar reescrever o histórico e trocar as chaves se necessário.
3. Testes de hooks/componentes, se valer a pena (a lib pura já tem cobertura).
4. Ícones PWA em 192/512 e maskable (hoje usa `img/logo.png` 500×500).
5. PatoTrip: divisão desigual de custos, orçamento previsto × gasto, comprovante, moeda estrangeira, aviso de parcela vencendo.
6. Histórico por mês no extrato e paginação de `expenses` (hoje baixa tudo).

## Fluxo de trabalho sugerido

1. Escolher um item do backlog acima (ou pedido do usuário) e confirmar escopo.
2. Mudanças pequenas e focadas; manter o idioma e estilo existentes.
3. `npm run lint && npm test && npm run build` antes de finalizar.
4. Atualizar este arquivo/README quando uma decisão de arquitetura ou um item do backlog mudar.
