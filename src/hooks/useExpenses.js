import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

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
});

const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const fetchExpenses = () =>
  supabase.from('expenses').select('*').order('date_added', { ascending: true });

export function useExpenses() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const apply = useCallback(({ data, error: err }) => {
    if (err) setError(err.message);
    else {
      setError(null);
      setExpenses(data.map(fromRow));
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

  const insert = useCallback(async (row) => {
    let { error: err } = await supabase.from('expenses').insert([row]);
    if (err && /created_by/.test(err.message)) {
      // Migração 002 ainda não aplicada: grava sem o autor.
      const { created_by: _ignored, ...legacy } = row;
      ({ error: err } = await supabase.from('expenses').insert([legacy]));
    }
    if (err) return err.message;
    setExpenses((prev) => [...prev, fromRow(row)]);
    return null;
  }, []);

  const addExpense = useCallback(
    ({ title, amount, payer, dueDate, involved, createdBy }) =>
      insert({
        id: newId(),
        title: title.trim(),
        amount,
        payer,
        due_date: dueDate || null,
        involved,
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

  const updateExpense = useCallback(async (id, { title, amount, payer, dueDate, involved }) => {
    const patch = { title: title.trim(), amount, payer, due_date: dueDate || null, involved };
    const { error: err } = await supabase.from('expenses').update(patch).eq('id', id);
    if (err) return err.message;
    setExpenses((prev) =>
      prev.map((e) =>
        e.id === id ? { ...e, title: patch.title, amount, payer, dueDate: dueDate || '', involved } : e,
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
