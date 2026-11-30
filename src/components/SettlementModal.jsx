import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Modal } from './ui';
import { formatBRL, parseMoney, toCents } from '../lib/format';

export default function SettlementModal({ debt, onClose, onConfirm }) {
  const [value, setValue] = useState(debt.amount.toFixed(2).replace('.', ','));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const amount = parseMoney(value);
    if (!(amount > 0)) return setError('Informe um valor maior que zero. Ex.: 25,50');
    if (toCents(amount) > debt.cents) {
      return setError(`O valor não pode passar do total em aberto (${formatBRL(debt.amount)}).`);
    }
    setSaving(true);
    const err = await onConfirm({ from: debt.from, to: debt.to, amount: toCents(amount) / 100 });
    setSaving(false);
    if (err) setError('Não foi possível registrar o pagamento. Tente novamente.');
  };

  return (
    <Modal title="Registrar pagamento" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="mb-5 text-center">
          <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-emerald-400/10 ring-1 ring-emerald-300/20">
            <CheckCircle2 className="size-6 text-emerald-300" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold">Registrar pagamento</h2>
          <p className="mt-1 text-sm text-slate-400" translate="no">
            <strong className="font-semibold text-rose-200">{debt.from}</strong> paga a{' '}
            <strong className="font-semibold text-emerald-200">{debt.to}</strong>
          </p>
        </div>

        <label htmlFor="settle-amount" className="label">Valor pago (R$)</label>
        <input
          id="settle-amount"
          name="valor"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError('');
          }}
          aria-invalid={Boolean(error)}
          aria-describedby="settle-amount-error"
          className="input tnum text-center text-2xl font-bold"
        />
        <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
          <span>Total em aberto: <span className="tnum font-semibold text-slate-200">{formatBRL(debt.amount)}</span></span>
          <span className="flex gap-2">
            <button type="button" className="chip hover:bg-white/10" onClick={() => setValue((debt.amount / 2).toFixed(2).replace('.', ','))}>
              Metade
            </button>
            <button type="button" className="chip hover:bg-white/10" onClick={() => setValue(debt.amount.toFixed(2).replace('.', ','))}>
              Total
            </button>
          </span>
        </div>
        <p id="settle-amount-error" role="alert" className="mt-2 min-h-5 text-xs font-medium text-rose-300">
          {error}
        </p>

        <div className="mt-3 flex gap-3">
          <button type="button" onClick={onClose} className="btn btn-ghost flex-1">Cancelar</button>
          <button type="submit" disabled={saving} className="btn btn-primary flex-1">
            {saving ? 'Salvando…' : 'Confirmar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
