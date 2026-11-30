import { useState } from 'react';
import { PlusCircle, Check, Save } from 'lucide-react';
import { Field } from './ui';
import { formatBRL, parseMoney, toCents } from '../lib/format';
import { splitCents } from '../lib/debts';

/**
 * Formulário de despesa. Sem `initial` cria um lançamento; com `initial` edita um existente
 * (renderizado dentro de um Modal, com `onCancel`).
 */
export default function ExpenseForm({ members, defaultPayer, onSubmit, initial = null, onCancel }) {
  const editing = Boolean(initial);
  const names = members.map((m) => m.name);
  const [amount, setAmount] = useState(initial ? initial.amount.toFixed(2).replace('.', ',') : '');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [payer, setPayer] = useState(
    initial?.payer ?? (defaultPayer && names.includes(defaultPayer) ? defaultPayer : names[0] ?? ''),
  );
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? '');
  const [involved, setInvolved] = useState(initial ? initial.involved : names);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const value = parseMoney(amount);
  const validValue = value > 0;
  const shares = validValue && involved.length ? splitCents(toCents(value), involved.length) : [];
  const hasRemainder = shares.length > 1 && shares[0] !== shares[shares.length - 1];

  const toggle = (name) =>
    setInvolved((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]));

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!validValue) next.amount = 'Informe um valor maior que zero. Ex.: 45,90';
    if (!title.trim()) next.title = 'Descreva o gasto. Ex.: Churrasco de sábado';
    if (!payer) next.payer = 'Selecione quem pagou.';
    if (involved.length === 0) next.involved = 'Selecione pelo menos uma pessoa para dividir.';
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) {
      document.getElementById(`exp-${first}`)?.focus();
      return;
    }
    setSaving(true);
    const err = await onSubmit({
      title,
      amount: toCents(value) / 100,
      payer,
      dueDate,
      involved: names.filter((n) => involved.includes(n)),
    });
    setSaving(false);
    if (err) setErrors({ form: 'Não foi possível salvar a despesa. Verifique a conexão e tente novamente.' });
  };

  const form = (
    <form
      onSubmit={submit}
      noValidate
      className={editing ? 'space-y-5' : 'glass animate-rise space-y-5 rounded-3xl p-5 sm:p-6'}
    >
      <div className={`grid gap-5 ${editing ? '' : 'sm:grid-cols-2'}`}>
        <Field label="Valor (R$)" htmlFor="exp-amount" error={errors.amount}>
          <input
            id="exp-amount"
            name="valor"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00…"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={Boolean(errors.amount)}
            aria-describedby={errors.amount ? 'exp-amount-error' : undefined}
            className="input tnum text-xl font-bold"
          />
        </Field>
        <Field label="O que foi?" htmlFor="exp-title" error={errors.title}>
          <input
            id="exp-title"
            name="descricao"
            autoComplete="off"
            placeholder="Ex.: Fardo de cerveja…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'exp-title-error' : undefined}
            className="input"
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <Field label="Quem pagou?" htmlFor="exp-payer" error={errors.payer}>
          <select
            id="exp-payer"
            name="pagador"
            value={payer}
            onChange={(e) => setPayer(e.target.value)}
            className="input min-w-0 appearance-none bg-slate-900/60 !px-3"
          >
            {names.map((n) => (
              <option key={n} value={n} className="bg-slate-900 text-slate-100">
                {n}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Pagar até" htmlFor="exp-due">
          <input
            id="exp-due"
            name="vencimento"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="input min-w-0 !px-3 text-sm"
          />
        </Field>
      </div>

      <fieldset>
        <legend className="label flex w-full items-center justify-between">
          <span>Dividir entre</span>
          <span className="chip normal-case tracking-normal text-rose-200">{involved.length} selecionados</span>
        </legend>
        <div className="mb-3 flex gap-2">
          <button type="button" className="btn btn-ghost min-h-9 flex-1 text-xs" onClick={() => setInvolved(names)}>
            Todos
          </button>
          <button type="button" className="btn btn-ghost min-h-9 flex-1 text-xs" onClick={() => setInvolved(payer ? [payer] : [])}>
            Só quem pagou
          </button>
        </div>
        <div id="exp-involved" tabIndex={-1} className="grid grid-cols-2 gap-2 outline-none sm:grid-cols-3">
          {members.map((m) => {
            const on = involved.includes(m.name);
            return (
              <label
                key={m.id}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-sm font-medium transition-[background-color,border-color,color] duration-200 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-rose-300 ${
                  on
                    ? 'border-rose-300/50 bg-rose-400/15 text-rose-100'
                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/25'
                }`}
              >
                <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(m.name)} />
                <span className="truncate" translate="no">{m.name}</span>
                <Check aria-hidden="true" className={`size-4 shrink-0 transition-opacity duration-200 ${on ? 'opacity-100' : 'opacity-0'}`} />
              </label>
            );
          })}
        </div>
        {errors.involved && <p className="mt-2 text-xs font-medium text-rose-300">{errors.involved}</p>}
        {shares.length > 0 && (
          <p className="tnum mt-4 border-t border-white/10 pt-4 text-center text-sm text-slate-300" aria-live="polite">
            {hasRemainder
              ? `≈ ${formatBRL(shares[shares.length - 1] / 100)} a ${formatBRL(shares[0] / 100)} por pessoa`
              : `${formatBRL(shares[0] / 100)} por pessoa`}
          </p>
        )}
      </fieldset>

      <div role="alert" className="text-sm font-medium text-rose-300 empty:hidden">{errors.form}</div>

      {editing ? (
        <div className="flex gap-3">
          <button type="button" onClick={onCancel} className="btn btn-ghost flex-1">Cancelar</button>
          <button type="submit" disabled={saving} className="btn btn-primary flex-1">
            <Save className="size-4" aria-hidden="true" /> {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      ) : (
        <button type="submit" disabled={saving} className="btn btn-primary w-full py-4 text-base">
          <PlusCircle className="size-5" aria-hidden="true" /> {saving ? 'Salvando…' : 'Lançar despesa'}
        </button>
      )}
    </form>
  );

  if (editing) return form;

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Lançar despesa</h1>
        <p className="mt-1 text-sm text-slate-400">Registre um gasto e escolha quem divide a conta.</p>
      </header>
      {form}
    </div>
  );
}
