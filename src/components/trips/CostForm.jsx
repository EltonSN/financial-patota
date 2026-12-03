import { useState } from 'react';
import { Check, Save } from 'lucide-react';
import { Field } from '../ui';
import { CATEGORIES, addMonths, equalShares, todayISO } from '../../lib/trips';
import { formatCents, parseMoney, toCents } from '../../lib/format';
import { splitCents } from '../../lib/debts';
import { CATEGORY_ICONS } from './tripHelpers';

const MAX_INSTALLMENTS = 24;

/** Formulário de custo da viagem (cria ou edita). Divisão igual entre os selecionados. */
export default function CostForm({ trip, user, initial = null, onSubmit, onCancel }) {
  const names = trip.members.map((m) => m.name);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [category, setCategory] = useState(initial?.category ?? 'estadia');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [link, setLink] = useState(initial?.link ?? '');
  const [amount, setAmount] = useState(initial ? (initial.amountCents / 100).toFixed(2).replace('.', ',') : '');
  const [payer, setPayer] = useState(initial?.payer ?? (names.includes(user) ? user : names[0] ?? ''));
  const [involved, setInvolved] = useState(initial ? Object.keys(initial.shares) : names);
  // Texto digitado: permite apagar o campo e digitar um novo número; é normalizado ao sair (onBlur).
  const [installmentsText, setInstallmentsText] = useState(String(initial?.installments ?? 1));
  const [firstDue, setFirstDue] = useState(initial?.firstDue ?? '');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const value = parseMoney(amount);
  const cents = value > 0 ? toCents(value) : 0;
  const selected = names.filter((n) => involved.includes(n));
  const perPerson = cents && selected.length ? splitCents(cents, selected.length) : [];
  const installments = Math.min(MAX_INSTALLMENTS, Math.max(1, parseInt(installmentsText, 10) || 1));
  const monthly = perPerson.length ? splitCents(perPerson[0], installments) : [];
  const parcelled = installments > 1;

  const toggle = (n) => setInvolved((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]));

  const changeInstallments = (text) => {
    const digits = text.replace(/\D/g, '').slice(0, 2);
    setInstallmentsText(digits);
    // Sugere o primeiro vencimento (mês que vem) ao parcelar pela primeira vez.
    if ((parseInt(digits, 10) || 1) > 1 && !firstDue) setFirstDue(addMonths(todayISO(), 1));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!title.trim()) next.title = 'Dê um título ao custo. Ex.: Hotel em Floripa';
    if (!(cents > 0)) next.amount = 'Informe um valor maior que zero. Ex.: 1.200,00';
    if (!payer) next.payer = 'Selecione quem pagou.';
    if (selected.length === 0) next.involved = 'Selecione pelo menos uma pessoa para dividir.';
    if (parcelled && !firstDue) next.firstDue = 'Informe o vencimento da primeira parcela.';
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) {
      document.getElementById(`cost-${first}`)?.focus();
      return;
    }
    const trimmedLink = link.trim();
    if (category === 'estadia' && trimmedLink && !/^https?:\/\/\S+\.\S+/i.test(trimmedLink)) {
      setErrors({ link: 'Informe um link completo. Ex.: https://www.airbnb.com.br/…' });
      document.getElementById('cost-link')?.focus();
      return;
    }
    setSaving(true);
    const err = await onSubmit({
      title,
      description,
      link: trimmedLink,
      category,
      amountCents: cents,
      payer,
      installments,
      firstDue,
      shares: equalShares(cents, selected),
      createdBy: user,
    });
    setSaving(false);
    if (err) setErrors({ form: 'Não foi possível salvar o custo. Verifique a conexão e tente novamente.' });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field label="Título" htmlFor="cost-title" error={errors.title}>
        <input
          id="cost-title"
          name="titulo"
          autoComplete="off"
          placeholder="Ex.: Hotel em Floripa…"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'cost-title-error' : undefined}
          className="input"
        />
      </Field>

      <fieldset>
        <legend className="label">Categoria</legend>
        <div className="grid grid-cols-3 gap-2">
          {CATEGORIES.map((c) => {
            const Icon = CATEGORY_ICONS[c.id];
            const on = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setCategory(c.id)}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-semibold transition-[background-color,border-color,color] duration-200 ${
                  on ? 'border-rose-300/50 bg-rose-400/15 text-rose-100' : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/25'
                }`}
              >
                <Icon className="size-4" aria-hidden="true" />
                {c.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <Field label="Descrição (opcional)" htmlFor="cost-description" hint="Detalhes como datas, reserva ou combinados.">
        <textarea
          id="cost-description"
          name="descricao"
          rows={3}
          placeholder="Ex.: 3 diárias, reserva no nome do Caio…"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="input min-h-24 resize-y py-3"
        />
      </Field>

      {category === 'estadia' && (
        <Field label="Link da estadia (opcional)" htmlFor="cost-link" error={errors.link} hint="Site da hospedagem, anúncio ou reserva.">
          <input
            id="cost-link"
            name="link"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://…"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            aria-invalid={Boolean(errors.link)}
            aria-describedby={errors.link ? 'cost-link-error' : undefined}
            className="input"
          />
        </Field>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <Field label="Valor total (R$)" htmlFor="cost-amount" error={errors.amount}>
          <input
            id="cost-amount"
            name="valor"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00…"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={Boolean(errors.amount)}
            aria-describedby={errors.amount ? 'cost-amount-error' : undefined}
            className="input tnum text-lg font-bold"
          />
        </Field>
        <Field label="Quem pagou?" htmlFor="cost-payer" error={errors.payer}>
          <select id="cost-payer" name="pagador" value={payer} onChange={(e) => setPayer(e.target.value)} className="input min-w-0 appearance-none bg-slate-900/60 !px-3">
            {names.map((n) => (
              <option key={n} value={n} className="bg-slate-900 text-slate-100">{n}</option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset>
        <legend className="label flex w-full items-center justify-between">
          <span>Dividir entre</span>
          <span className="chip normal-case tracking-normal text-rose-200">{selected.length} selecionados</span>
        </legend>
        <div className="mb-3 flex gap-2">
          <button type="button" className="btn btn-ghost min-h-11 flex-1 text-xs" onClick={() => setInvolved(names)}>Todos</button>
          <button type="button" className="btn btn-ghost min-h-11 flex-1 text-xs" onClick={() => setInvolved(payer ? [payer] : [])}>Só quem pagou</button>
        </div>
        <div id="cost-involved" tabIndex={-1} className="grid grid-cols-2 gap-2 outline-none">
          {trip.members.map((m) => {
            const on = involved.includes(m.name);
            return (
              <label
                key={m.id}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-sm font-medium transition-[background-color,border-color,color] duration-200 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-rose-300 ${
                  on ? 'border-rose-300/50 bg-rose-400/15 text-rose-100' : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/25'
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
      </fieldset>

      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <Field label="Parcelas" htmlFor="cost-installments" hint="1 = à vista">
          <input
            id="cost-installments"
            name="parcelas"
            inputMode="numeric"
            autoComplete="off"
            placeholder="1"
            value={installmentsText}
            onChange={(e) => changeInstallments(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={() => setInstallmentsText(String(installments))}
            className="input tnum"
          />
        </Field>
        <Field label={parcelled ? '1º vencimento' : 'Vencimento'} htmlFor="cost-firstDue" error={errors.firstDue}>
          <input
            id="cost-firstDue"
            name="vencimento"
            type="date"
            value={firstDue}
            onChange={(e) => setFirstDue(e.target.value)}
            aria-invalid={Boolean(errors.firstDue)}
            aria-describedby={errors.firstDue ? 'cost-firstDue-error' : undefined}
            className="input min-w-0 !px-3 text-sm"
          />
        </Field>
      </div>

      {perPerson.length > 0 && (
        <div className="tnum rounded-2xl border border-white/10 bg-black/20 p-4 text-center" aria-live="polite">
          <p className="text-xs text-slate-400">Cada pessoa paga</p>
          <p className="mt-1 text-xl font-extrabold">{formatCents(perPerson[0])}</p>
          {parcelled && (
            <p className="mt-1 text-sm text-slate-300">
              em {installments}x de {formatCents(monthly[0])}
              {monthly[0] !== monthly[monthly.length - 1] && ' (a 1ª parcela leva os centavos)'}
            </p>
          )}
        </div>
      )}

      <div role="alert" className="text-sm font-medium text-rose-300 empty:hidden">{errors.form}</div>

      <div className="flex gap-3">
        <button type="button" onClick={onCancel} className="btn btn-ghost flex-1">Cancelar</button>
        <button type="submit" disabled={saving} className="btn btn-primary flex-1">
          <Save className="size-4" aria-hidden="true" /> {saving ? 'Salvando…' : initial ? 'Salvar' : 'Adicionar custo'}
        </button>
      </div>
    </form>
  );
}
