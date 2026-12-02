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

/**
 * Calcula as dívidas líquidas entre cada par de pessoas.
 * - Trabalha em centavos inteiros (sem erro de ponto flutuante).
 * - O par é guardado como objeto { a, b } — nomes com hífen/qualquer caractere são seguros.
 * - `sharesCents` (opcional, paralelo a `involved`) define uma divisão desigual; sem ele a divisão é igual.
 * - Pagamentos (isSettlement) entram como uma despesa em que `payer` quitou a parte de `involved[0]`.
 *
 * @returns {Array<{id, from, to, cents, amount, maxDueDate, details}>} ordenado do maior p/ menor.
 */
export function computeDebts(expenses) {
  const pairs = new Map(); // chave: `${a}\u0000${b}` com a < b

  for (const exp of expenses) {
    const custom =
      Array.isArray(exp.sharesCents) && exp.sharesCents.length === (exp.involved ?? []).length
        ? new Map(exp.involved.map((name, i) => [name, exp.sharesCents[i]]))
        : null;
    const involved = [...new Set(exp.involved ?? [])].sort((x, y) => x.localeCompare(y, 'pt-BR'));
    if (involved.length === 0) continue;

    // Divisão desigual (sharesCents paralelo a involved) ou igual entre todos.
    const shares = custom
      ? involved.map((name) => custom.get(name))
      : splitCents(toCents(exp.amount), involved.length);

    involved.forEach((debtor, i) => {
      if (debtor === exp.payer) return;

      const [a, b] = debtor < exp.payer ? [debtor, exp.payer] : [exp.payer, debtor];
      const key = `${a}\u0000${b}`;
      if (!pairs.has(key)) pairs.set(key, { a, b, balance: 0, details: [] });
      const pair = pairs.get(key);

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
