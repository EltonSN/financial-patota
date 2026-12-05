import { formatBRL, formatDate, formatDay } from '../lib/format';

const monthOf = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const monthTitle = (key) => {
  if (!key) return 'Sem data';
  const [y, m] = key.split('-').map(Number);
  const text = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/**
 * Composição do valor entre duas pessoas: lançamentos do mais recente ao mais antigo, agrupados por mês,
 * e o resumo (cobrado, abatido, resta). `from` é quem deve. O resumo padrão usa `labels`/`restValue`;
 * `summary` ([{ label, value, tone, strong }]) o substitui por linhas personalizadas.
 */
export default function DebtStatement({ details, from, labels, restValue, summary, highlightId }) {
  const isCharge = (d) => d.whoOwes === from && !d.isSettlement;

  const months = [];
  [...details]
    .sort((x, y) => String(y.dateAdded).localeCompare(String(x.dateAdded)))
    .forEach((det) => {
      const key = monthOf(det.dateAdded);
      let group = months[months.length - 1];
      if (!group || group.key !== key) {
        group = { key, items: [] };
        months.push(group);
      }
      group.items.push(det);
    });

  // Resumo considera todos os lançamentos, para sempre bater com o valor da dívida.
  const sumCents = (list) => list.reduce((s, d) => s + d.splitCents, 0);
  const chargeTotal = sumCents(details.filter(isCharge)) / 100;
  const creditTotal = sumCents(details.filter((d) => !isCharge(d))) / 100;

  const rows = summary ?? [
    { label: labels.charge, value: chargeTotal, tone: 'owe' },
    { label: labels.credit, value: -creditTotal, tone: 'paid' },
    { label: labels.rest, value: restValue, strong: true },
  ];

  const renderItem = (det, i) => {
    const adds = isCharge(det);
    return (
      <li
        key={`${det.id}-${i}`}
        className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm ${det.id === highlightId ? 'bg-emerald-400/10 ring-1 ring-emerald-300/25' : 'bg-white/[0.05]'}`}
      >
        <div className="min-w-0">
          <p className={`truncate ${det.isSettlement ? 'font-semibold text-emerald-300' : 'text-slate-100'}`}>{det.title}</p>
          <p className="tnum text-xs text-slate-500">
            {formatDay(det.dateAdded)} ·{' '}
            {det.isSettlement
              ? 'Pagamento abatido'
              : `${formatBRL(det.amount)} · ${det.sharesCents ? 'divisão personalizada' : `dividido entre ${det.involved.length} ${det.involved.length === 1 ? 'pessoa' : 'pessoas'}`}`}
            {det.dueDate && !det.isSettlement && ` · vence ${formatDate(det.dueDate)}`}
          </p>
        </div>
        <span className={`tnum shrink-0 font-semibold ${adds ? 'text-red-400' : 'text-emerald-300'}`}>
          {adds ? '+' : '−'} {formatBRL(det.splitValue)}
        </span>
      </li>
    );
  };

  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Composição do valor</h3>
      <div className="space-y-4">
        {months.map((g) => (
          <section key={g.key || 'sem-data'} aria-label={monthTitle(g.key)}>
            <h4 className="mb-1.5 px-1 text-xs font-medium text-slate-500">{monthTitle(g.key)}</h4>
            <ul className="space-y-1.5">{g.items.map(renderItem)}</ul>
          </section>
        ))}
      </div>

      <dl className="tnum mt-3 space-y-1.5 rounded-2xl border border-white/10 bg-black/20 p-3 text-sm">
        {rows.map((r) => (
          <div key={r.label} className={`flex justify-between gap-3 ${r.strong ? 'border-t border-white/10 pt-2 text-base' : ''}`}>
            <dt className={r.strong ? 'font-semibold' : 'text-slate-300'}>{r.label}</dt>
            <dd className={r.strong ? 'font-extrabold' : `font-semibold ${r.tone === 'owe' ? 'text-red-400' : 'text-emerald-300'}`}>
              {r.value < 0 ? '− ' : ''}{formatBRL(Math.abs(r.value))}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
