import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../supabaseClient';
import { useLiveReload } from './useLiveReload';

const TABLES = ['trips', 'trip_members', 'trip_costs', 'trip_cost_shares', 'trip_installment_payments'];

const fetchRaw = () => Promise.all(TABLES.map((t) => supabase.from(t).select('*')));

const memberRow = (m) => ({ id: m.id, name: m.name, isGuest: m.is_guest, pixKey: m.pix_key ?? '' });

/** Junta as 5 tabelas em viagens → { members, costs[ { shares, payments } ] }. */
export function buildTrips(raw) {
  const [trips, members, costs, shares, payments] = raw;
  const sharesByCost = {};
  for (const s of shares) (sharesByCost[s.cost_id] ??= {})[s.member] = s.cents;
  const paymentsByCost = {};
  for (const p of payments) {
    (paymentsByCost[p.cost_id] ??= {})[`${p.member}:${p.number}`] = {
      status: p.status,
      claimedAt: p.claimed_at,
      confirmedAt: p.confirmed_at,
    };
  }
  return trips.map((t) => ({
    id: t.id,
    name: t.name,
    destination: t.destination ?? '',
    startDate: t.start_date ?? '',
    endDate: t.end_date ?? '',
    archived: t.archived,
    createdBy: t.created_by,
    members: members.filter((m) => m.trip_id === t.id).map(memberRow),
    costs: costs
      .filter((c) => c.trip_id === t.id)
      .map((c) => ({
        id: c.id,
        tripId: c.trip_id,
        title: c.title,
        description: c.description ?? '',
        link: c.link ?? '',
        category: c.category,
        amountCents: c.amount_cents,
        payer: c.payer,
        installments: c.installments,
        firstDue: c.first_due ?? '',
        createdBy: c.created_by,
        createdAt: c.created_at,
        shares: sharesByCost[c.id] ?? {},
        payments: paymentsByCost[c.id] ?? {},
      })),
  }));
}

const newId = () => globalThis.crypto.randomUUID();

/** Espaço PatoTrip. Só carrega (e escuta o realtime) quando `enabled`. */
export function useTrips(enabled) {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const loaded = useRef(false);

  const apply = useCallback((res) => {
    const failed = res.find((r) => r.error);
    if (failed) {
      if (!loaded.current) setError(failed.error.message);
    } else {
      loaded.current = true;
      setError(null);
      const byCreated = (a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''));
      const [t, members, costs, shares, payments] = res.map((r) => r.data);
      setTrips(buildTrips([[...t].sort(byCreated), members, [...costs].sort(byCreated), shares, payments]));
    }
    setLoading(false);
  }, []);

  const load = useCallback(async () => apply(await fetchRaw()), [apply]);

  useEffect(() => {
    if (!enabled || loaded.current) return undefined;
    let active = true;
    fetchRaw().then((res) => active && apply(res));
    return () => {
      active = false;
    };
  }, [enabled, apply]);

  useLiveReload('trips', load, enabled);
  useLiveReload('trip_members', load, enabled);
  useLiveReload('trip_costs', load, enabled);
  useLiveReload('trip_cost_shares', load, enabled);
  useLiveReload('trip_installment_payments', load, enabled);

  const run = useCallback(
    async (fn) => {
      const { error: err } = await fn();
      if (err) return err.message;
      await load();
      return null;
    },
    [load],
  );

  const actions = useMemo(
    () => ({
      async createTrip({ name, destination, startDate, endDate, members, createdBy }) {
        const id = newId();
        const { error: e1 } = await supabase.from('trips').insert({
          id,
          name: name.trim(),
          destination: destination.trim() || null,
          start_date: startDate || null,
          end_date: endDate || null,
          created_by: createdBy || null,
        });
        if (e1) return { error: e1.message };
        const rows = members.map((m) => ({ trip_id: id, name: m.name, is_guest: Boolean(m.isGuest) }));
        const { error: e2 } = await supabase.from('trip_members').insert(rows);
        if (e2) {
          await supabase.from('trips').delete().eq('id', id);
          return { error: e2.message };
        }
        await load();
        return { id };
      },
      updateTrip: (id, { name, destination, startDate, endDate }) =>
        run(() =>
          supabase
            .from('trips')
            .update({ name: name.trim(), destination: destination.trim() || null, start_date: startDate || null, end_date: endDate || null })
            .eq('id', id),
        ),
      setArchived: (id, archived) => run(() => supabase.from('trips').update({ archived }).eq('id', id)),
      deleteTrip: (id) => run(() => supabase.from('trips').delete().eq('id', id)),

      addMember: (tripId, { name, isGuest, pixKey }) =>
        run(() =>
          supabase.from('trip_members').insert({ trip_id: tripId, name: name.trim(), is_guest: Boolean(isGuest), pix_key: pixKey?.trim() || null }),
        ),
      removeMember: (id) => run(() => supabase.from('trip_members').delete().eq('id', id)),

      async saveCost(tripId, costId, c) {
        const row = {
          title: c.title.trim(),
          description: c.description.trim() || null,
          link: c.category === 'estadia' ? c.link?.trim() || null : null,
          category: c.category,
          amount_cents: c.amountCents,
          payer: c.payer,
          installments: c.installments,
          first_due: c.firstDue || null,
        };
        const id = costId ?? newId();
        const { error: e1 } = costId
          ? await supabase.from('trip_costs').update(row).eq('id', id)
          : await supabase.from('trip_costs').insert({ ...row, id, trip_id: tripId, created_by: c.createdBy || null });
        if (e1) return e1.message;
        if (costId) {
          await supabase.from('trip_cost_shares').delete().eq('cost_id', id);
          await supabase.from('trip_installment_payments').delete().eq('cost_id', id).gt('number', c.installments);
        }
        const shares = Object.entries(c.shares).map(([member, cents]) => ({ cost_id: id, member, cents }));
        const { error: e2 } = await supabase.from('trip_cost_shares').insert(shares);
        if (e2) {
          if (!costId) await supabase.from('trip_costs').delete().eq('id', id);
          return e2.message;
        }
        await load();
        return null;
      },
      deleteCost: (id) => run(() => supabase.from('trip_costs').delete().eq('id', id)),

      /** status: 'claimed' | 'paid' | null (volta para pendente). */
      setInstallment: (costId, member, number, status) =>
        run(() => {
          if (!status) {
            return supabase.from('trip_installment_payments').delete().match({ cost_id: costId, member, number });
          }
          const now = new Date().toISOString();
          return supabase.from('trip_installment_payments').upsert({
            cost_id: costId,
            member,
            number,
            status,
            claimed_at: now,
            confirmed_at: status === 'paid' ? now : null,
          });
        }),
    }),
    [load, run],
  );

  return { trips, loading, error, reload: load, ...actions };
}
