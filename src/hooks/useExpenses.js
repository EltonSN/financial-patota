import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../supabaseClient';
import { sendNotify } from '../lib/push';
import { useLiveReload } from './useLiveReload';

// snake_case (banco) -> camelCase (app)
const fromRow = (row) => ({
  id: row.id,
  title: row.title,
  amount: parseFloat(row.amount),
  payer: row.payer,
  dueDate: row.due_date || '',
  involved: row.involved ?? [],
  dateAdded: row.date_added,
  isSettlement: Boolean(row.is_settlement),
  createdBy: row.created_by ?? null,
  sharesCents: row.shares_cents ?? null,
});

const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const fetchExpenses = () =>
  supabase.from('expenses').select('*').order('date_added', { ascending: true });

export function useExpenses() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loaded = useRef(false);

  const apply = useCallback(({ data, error: err }) => {
    if (!err) {
      loaded.current = true;
      setError(null);
      setExpenses(data.map(fromRow));
    } else if (!loaded.current) {
      // Falha em recarga depois de já ter dados não derruba a tela: mantém o que há.
      setError(err.message);
    }
    setLoading(false);
  }, []);

  const load = useCallback(async () => apply(await fetchExpenses()), [apply]);

  useEffect(() => {
    let active = true;
    fetchExpenses().then((res) => active && apply(res));
    return () => {
      active = false;
    };
  }, [apply]);

  useLiveReload('expenses', load);

  const insert = useCallback(async (row) => {
    const { error: err } = await supabase.from('expenses').insert([row]);
    if (err) return err.message;
    setExpenses((prev) => [...prev, fromRow(row)]);
    sendNotify({ type: 'expense', id: row.id });
    return null;
  }, []);

  const addExpense = useCallback(
    ({ title, amount, payer, dueDate, involved, sharesCents, createdBy }) =>
      insert({
        id: newId(),
        title: title.trim(),
        amount,
        payer,
        due_date: dueDate || null,
        involved,
        shares_cents: sharesCents ?? null,
        date_added: new Date().toISOString(),
        is_settlement: false,
        created_by: createdBy || null,
      }),
    [insert],
  );

  const addSettlement = useCallback(
    ({ from, to, amount, createdBy }) =>
      insert({
        id: newId(),
        title: 'Pagamento de Dívida',
        amount,
        payer: from,
        due_date: null,
        involved: [to],
        date_added: new Date().toISOString(),
        is_settlement: true,
        created_by: createdBy || null,
      }),
    [insert],
  );

  const updateExpense = useCallback(async (id, { title, amount, payer, dueDate, involved, sharesCents }) => {
    const patch = {
      title: title.trim(),
      amount,
      payer,
      due_date: dueDate || null,
      involved,
      shares_cents: sharesCents ?? null,
    };
    const { error: err } = await supabase.from('expenses').update(patch).eq('id', id);
    if (err) return err.message;
    setExpenses((prev) =>
      prev.map((e) =>
        e.id === id
          ? { ...e, title: patch.title, amount, payer, dueDate: dueDate || '', involved, sharesCents: patch.shares_cents }
          : e,
      ),
    );
    return null;
  }, []);

  const removeExpense = useCallback(async (id) => {
    const { error: err } = await supabase.from('expenses').delete().eq('id', id);
    if (err) return err.message;
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    return null;
  }, []);

  return { expenses, loading, error, reload: load, addExpense, addSettlement, updateExpense, removeExpense };
}
