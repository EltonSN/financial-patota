import { toCents } from './format';

/**
 * Divide `totalCents` em `n` partes inteiras sem perder centavos:
 * as primeiras `resto` partes recebem 1 centavo a mais.
 */
export function splitCents(totalCents, n) {
  if (n <= 0) return [];
  const base = Math.floor(totalCents / n);
  const remainder = totalCents - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}

/** Parte de cada envolvido em um lançamento: [{ name, cents }] (desigual por `sharesCents`, senão igual). */
function sharesOf(exp) {
  const custom =
    Array.isArray(exp.sharesCents) && exp.sharesCents.length === (exp.involved ?? []).length
      ? new Map(exp.involved.map((name, i) => [name, exp.sharesCents[i]]))
      : null;
  const involved = [...new Set(exp.involved ?? [])].sort((x, y) => x.localeCompare(y, 'pt-BR'));
  const cents = custom
    ? involved.map((name) => custom.get(name))
    : splitCents(toCents(exp.amount), involved.length);
  return involved.map((name, i) => ({ name, cents: cents[i] }));
}

/**
 * Extrato do par `from` → `to` até um lançamento (inclusive), na ordem recebida,
 * a partir da última vez em que o saldo do par chegou a zero.
 * Serve para mostrar, num pagamento, o que estava em aberto e quanto sobrou depois dele.
 * `restCents` > 0: `from` ainda deve; < 0: pagou a mais.
 */
export function pairStatement(expenses, from, to, untilId) {
  const end = expenses.findIndex((e) => e.id === untilId);
  let details = [];
  let balance = 0; // > 0: `from` deve a `to`
  for (const exp of end < 0 ? expenses : expenses.slice(0, end + 1)) {
    for (const { name: debtor, cents } of sharesOf(exp)) {
      if (debtor === exp.payer) continue;
      const between = (debtor === from && exp.payer === to) || (debtor === to && exp.payer === from);
      if (!between) continue;
      // Dívida anterior já zerada: começa um novo ciclo e o que já foi quitado sai do extrato.
      if (balance === 0) details = [];
      balance += debtor === from ? cents : -cents;
      details.push({ ...exp, splitCents: cents, splitValue: cents / 100, whoOwes: debtor, whoPaid: exp.payer });
    }
  }
  const isCharge = (d) => d.whoOwes === from && !d.isSettlement;
  const chargeCents = details.filter(isCharge).reduce((s, d) => s + d.splitCents, 0);
  const creditCents = details.filter((d) => !isCharge(d)).reduce((s, d) => s + d.splitCents, 0);
  return { details, chargeCents, creditCents, restCents: chargeCents - creditCents };
}

/**
 * Calcula as dívidas líquidas entre cada par de pessoas.
 * - Trabalha em centavos inteiros (sem erro de ponto flutuante).
 * - O par é guardado como objeto { a, b } — nomes com hífen/qualquer caractere são seguros.
 * - `sharesCents` (opcional, paralelo a `involved`) define uma divisão desigual; sem ele a divisão é igual.
 * - Pagamentos (isSettlement) entram como uma despesa em que `payer` quitou a parte de `involved[0]`.
 * - `details` traz só o ciclo atual: lançamentos posteriores à última vez que o saldo do par zerou.
 *
 * @returns {Array<{id, from, to, cents, amount, maxDueDate, details}>} ordenado do maior p/ menor.
 */
export function computeDebts(expenses) {
  const pairs = new Map(); // chave: `${a}\u0000${b}` com a < b

  for (const exp of expenses) {
    const parts = sharesOf(exp);
    if (parts.length === 0) continue;
    const shares = parts.map((p) => p.cents);
    const involved = parts.map((p) => p.name);

    involved.forEach((debtor, i) => {
      if (debtor === exp.payer) return;

      const [a, b] = debtor < exp.payer ? [debtor, exp.payer] : [exp.payer, debtor];
      const key = `${a}\u0000${b}`;
      if (!pairs.has(key)) pairs.set(key, { a, b, balance: 0, details: [] });
      const pair = pairs.get(key);
      // Saldo zerado = dívida anterior quitada: o extrato recomeça e só mostra o que está em aberto.
      if (pair.balance === 0) pair.details = [];

      // balance > 0  => a deve a b
      pair.balance += debtor === a ? shares[i] : -shares[i];
      pair.details.push({
        ...exp,
        splitCents: shares[i],
        splitValue: shares[i] / 100,
        whoOwes: debtor,
        whoPaid: exp.payer,
      });
    });
  }

  const debts = [];
  for (const { a, b, balance, details } of pairs.values()) {
    if (balance === 0) continue;
    const from = balance > 0 ? a : b;
    const to = balance > 0 ? b : a;

    // Maior vencimento entre os lançamentos em que `from` realmente deve algo.
    const dueDates = details
      .filter((d) => !d.isSettlement && d.whoOwes === from && d.dueDate)
      .map((d) => d.dueDate)
      .sort();

    debts.push({
      id: JSON.stringify([a, b]),
      from,
      to,
      cents: Math.abs(balance),
      amount: Math.abs(balance) / 100,
      maxDueDate: dueDates.length ? dueDates[dueDates.length - 1] : null,
      details,
    });
  }

  debts.sort((x, y) => y.cents - x.cents || x.from.localeCompare(y.from, 'pt-BR'));
  return debts;
}

/** Totais de uma pessoa: quanto deve, quanto tem a receber e o saldo. */
export function totalsFor(debts, name) {
  let owe = 0;
  let receive = 0;
  for (const d of debts) {
    if (d.from === name) owe += d.cents;
    else if (d.to === name) receive += d.cents;
  }
  return { owe: owe / 100, receive: receive / 100, net: (receive - owe) / 100 };
}

/** Saldo de cada nome (para a visão geral). */
export function balancesFor(debts, names) {
  return names
    .map((name) => ({ name, ...totalsFor(debts, name) }))
    .sort((x, y) => y.net - x.net);
}
