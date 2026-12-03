-- Link opcional do custo (ex.: site da estadia).
alter table public.trip_costs add column if not exists link text;
