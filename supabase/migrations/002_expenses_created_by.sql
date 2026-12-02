-- Autor do lançamento (nome do membro). Usado só na regra de editar/excluir no front-end.
alter table public.expenses add column if not exists created_by text;
