-- ----------------------------------------------------------------------------
-- Story 7.2 — RPC `claim_device(p_serial)` (SECURITY DEFINER)
--
-- Por qué RPC y no UPDATE directo (ver Dev Notes de la Story 7.2):
-- La RLS de la Épica 0 (Story 0.7) hace que el inventario SIN dueño
-- (`user_id IS NULL`) NO sea visible/escribible por usuarios finales. Un
-- UPDATE directo desde el cliente fallaría. Esta función, con `security
-- definer`, centraliza la regla: verifica que el serial exista y esté libre,
-- y setea `user_id = auth.uid()` sin exponer el inventario.
--
-- Coordinar su creación con el dueño de la BD (Épica 0).
-- ----------------------------------------------------------------------------

create or replace function public.claim_device(p_serial text)
returns table (id uuid, serial_number text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- Bloquea la fila objetivo para evitar carreras de doble-claim.
  select r.id, r.user_id
    into v_id, v_owner
  from public.routers r
  where r.serial_number = p_serial
  for update;

  if v_id is null then
    raise exception 'not_found';
  end if;

  if v_owner is not null then
    raise exception 'already_claimed';
  end if;

  update public.routers
     set user_id = v_uid
   where routers.id = v_id;

  return query
    select r.id, r.serial_number
    from public.routers r
    where r.id = v_id;
end;
$$;

-- Permite invocarla a usuarios autenticados (la lógica interna valida la regla).
grant execute on function public.claim_device(text) to authenticated;
