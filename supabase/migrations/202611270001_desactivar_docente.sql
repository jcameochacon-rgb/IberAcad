-- Equivalente a la segunda transacción de 13_avatares.sql; no requiere Storage.
begin;
create or replace function public.desactivar_docente(p_id uuid) returns void language plpgsql security invoker set search_path='' as $$
declare persona uuid; cuenta record;
begin
 if not private.admin() then raise exception 'Sin permiso' using errcode='42501'; end if;
 select persona_id into persona from public.docentes where id=p_id for update;
 if persona is null then raise exception 'Docente no encontrado'; end if;
 update public.docentes set activo=false where id=p_id;
 for cuenta in select id from public.perfiles where persona_id=persona and rol='DOCENTE' loop
  perform public.administrar_cuenta(cuenta.id,null,'DOCENTE',false,false);
 end loop;
end $$;
revoke all on function public.desactivar_docente(uuid) from public,anon;
grant execute on function public.desactivar_docente(uuid) to authenticated;
grant delete on public.estudiante_tutor to authenticated;
drop policy if exists estudiante_tutor_desvincular_admin on public.estudiante_tutor;
create policy estudiante_tutor_desvincular_admin on public.estudiante_tutor for delete to authenticated using(private.admin());
commit;
