-- 17: puntos extra en modo normal y lectura restringida de auditoría de calificaciones.
-- Ejecutar después de la actualización 16. No elimina ni modifica registros existentes.
begin;
create or replace function public.guardar_planilla(p_asignacion uuid,p_trimestre uuid,p_modo text,p_filas jsonb,p_motivo text)
returns integer language plpgsql security invoker set search_path='' as $$
declare a public.asignaciones_docente; f jsonb; s jsonb; versions jsonb; m uuid; cid uuid; n integer:=0;
 ser numeric; saber numeric; hacer numeric; auto numeric; extra numeric; extra_reason text;
begin
 perform private.bloquear_evaluacion(p_asignacion,p_trimestre);
 if p_modo is null or p_modo not in ('registrar','editar') or jsonb_typeof(p_filas) is distinct from 'array' then raise exception 'Solicitud inválida' using errcode='23514'; end if;
 if jsonb_array_length(p_filas) not between 1 and 200 or (select count(distinct x->>'id') from jsonb_array_elements(p_filas) x)<>jsonb_array_length(p_filas) then raise exception 'Selecciona entre 1 y 200 estudiantes sin duplicados' using errcode='23514'; end if;
 if p_modo='editar' and (length(btrim(coalesce(p_motivo,'')))<5 or length(p_motivo)>500) then raise exception 'Describe el motivo de la corrección (5 a 500 caracteres)' using errcode='23514'; end if;
 select * into a from public.asignaciones_docente where id=p_asignacion;
 -- Adquirir todos los bloqueos antes de obtener una única instantánea del lote.
 for f in select value from jsonb_array_elements(p_filas) order by value->>'id' loop
  perform private.bloquear_matricula_evaluacion(a.id,(f->>'id')::uuid);
 end loop;
 select coalesce(jsonb_object_agg(x->>'id',x),'{}'::jsonb) into versions
 from jsonb_array_elements(public.consultar_planilla(a.id,p_trimestre)->'rows') x;
 for f in select value from jsonb_array_elements(p_filas) order by value->>'id' loop
  m:=(f->>'id')::uuid;
  s:=versions->m::text;
  if s is null then raise exception 'La matrícula no corresponde al curso y trimestre' using errcode='23514'; end if;
  if f->>'version' is distinct from s->>'version' then raise exception 'Otra persona modificó una nota. Recarga la planilla antes de guardar' using errcode='23514'; end if;
  cid:=(s->>'gradeId')::uuid;
  if p_modo='registrar' and cid is not null then raise exception 'Este estudiante ya tiene una nota. Usa Editar calificaciones' using errcode='23514'; end if;
  if p_modo='editar' and cid is null then raise exception 'Este estudiante no tiene nota. Usa Registrar calificaciones' using errcode='23514'; end if;
  ser:=(f->>'ser')::numeric; saber:=(f->>'saber')::numeric; hacer:=(f->>'hacer')::numeric; auto:=(f->>'auto')::numeric;
  if ser is null or saber is null or hacer is null or auto is null or ser not between 0 and 10 or saber not between 0 and 45 or hacer not between 0 and 40 or auto not between 0 and 5 or ser<>round(ser,2) or saber<>round(saber,2) or hacer<>round(hacer,2) or auto<>round(auto,2) then raise exception 'Completa las cuatro notas dentro de sus rangos, con hasta dos decimales' using errcode='23514'; end if;
  if f ? 'extra' then
   extra:=(f->>'extra')::numeric; extra_reason:=nullif(btrim(f->>'extraReason'),'');
   if extra is null or extra not between 0 and 100 or extra<>round(extra,2) or (extra>0 and extra_reason is null) or length(extra_reason)>500 then raise exception 'Revisa los puntos extra y su motivo' using errcode='23514'; end if;
  end if;
 end loop;
 for f in select value from jsonb_array_elements(p_filas) order by value->>'id' loop
  m:=(f->>'id')::uuid;
  select id into cid from public.calificaciones_trimestrales where asignacion_docente_id=a.id and trimestre_id=p_trimestre and matricula_id=m;
  if cid is not null then
   update public.calificaciones_trimestrales set estado='BORRADOR' where id=cid and estado='PUBLICADO';
   update public.calificaciones_trimestrales set planilla_ser=(f->>'ser')::numeric,planilla_saber=(f->>'saber')::numeric,planilla_hacer=(f->>'hacer')::numeric,autoevaluacion=(f->>'auto')::numeric,puntos_extra=case when f ? 'extra' then (f->>'extra')::numeric else puntos_extra end,motivo_extra=case when f ? 'extra' then nullif(btrim(f->>'extraReason'),'') else motivo_extra end where id=cid;
  else
   insert into public.calificaciones_trimestrales(asignacion_docente_id,matricula_id,curso_id,gestion_id,trimestre_id,planilla_ser,planilla_saber,planilla_hacer,autoevaluacion,puntos_extra,motivo_extra)
   values(a.id,m,a.curso_id,a.gestion_id,p_trimestre,(f->>'ser')::numeric,(f->>'saber')::numeric,(f->>'hacer')::numeric,(f->>'auto')::numeric,coalesce((f->>'extra')::numeric,0),nullif(btrim(f->>'extraReason'),'')) returning id into cid;
  end if;
  update public.calificaciones_trimestrales set estado='PUBLICADO' where id=cid;
  -- La auditoría automática conserva valores anteriores/nuevos; añade el motivo autorizado.
  perform private.auditar_motivo_planilla(cid,p_motivo);
  n:=n+1;
 end loop;
 return n;
end $$;

-- RPC nueva: evita que una instalación sin la actualización 17 ignore puntos extra.
create or replace function public.guardar_planilla_con_extra(p_asignacion uuid,p_trimestre uuid,p_modo text,p_filas jsonb,p_motivo text) returns integer
language sql security invoker set search_path='' as $$ select public.guardar_planilla(p_asignacion,p_trimestre,p_modo,p_filas,p_motivo) $$;
revoke all on function public.guardar_planilla_con_extra(uuid,uuid,text,jsonb,text) from public,anon;
grant execute on function public.guardar_planilla_con_extra(uuid,uuid,text,jsonb,text) to authenticated;

create index if not exists auditoria_nota_registro_idx on public.auditoria(tabla,registro_id,id desc);
-- El acceso privilegiado queda en private; no se abre la tabla de auditoría a otros roles.
create or replace function private.historial_nota(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare c public.calificaciones_trimestrales; result jsonb;
begin
 if auth.uid() is null or private.rol() is null then raise exception 'Acceso restringido' using errcode='42501'; end if;
 select * into c from public.calificaciones_trimestrales where id=p_id;
 if c.id is null or not (private.admin() or private.editar_asignacion(c.asignacion_docente_id)) then raise exception 'Acceso restringido' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'fecha',x.fecha,'actor',x.actor,'title',x.title,'detail',x.detail) order by x.id desc),'[]'::jsonb) into result
 from (
  select a.id,a.fecha,coalesce(nullif(concat_ws(' ',p.apellido_paterno,p.apellido_materno,p.nombres),''),case when a.actor_id is null then 'Sistema / sin usuario registrado' else 'Usuario no disponible' end) actor,
   case when a.tabla='notas_criterios' then 'Actividad: '||coalesce(k.nombre,'Sin nombre')
    when a.operacion='INSERT' then 'Registro inicial'
    when a.nuevo->>'origen'='PLANILLA' then 'Motivo de registro o corrección'
    when a.nuevo->>'estado'='PUBLICADO' and a.anterior->>'estado' is distinct from 'PUBLICADO' then 'Publicado'
    when a.nuevo->>'estado'='BORRADOR' and a.anterior->>'estado' is distinct from 'BORRADOR' then 'En edición (borrador)'
    else 'Calificación actualizada' end title,
   case when a.tabla='notas_criterios' then concat(coalesce(a.anterior->>'puntaje','—'),' → ',coalesce(a.nuevo->>'puntaje','—'))
    when a.nuevo->>'origen'='PLANILLA' then a.nuevo->>'motivo'
    else nullif(concat_ws(' · ',
     case when a.anterior->>'planilla_ser' is distinct from a.nuevo->>'planilla_ser' then concat('SER ',coalesce(a.anterior->>'planilla_ser','—'),' → ',coalesce(a.nuevo->>'planilla_ser','—')) end,
     case when a.anterior->>'planilla_saber' is distinct from a.nuevo->>'planilla_saber' then concat('SABER ',coalesce(a.anterior->>'planilla_saber','—'),' → ',coalesce(a.nuevo->>'planilla_saber','—')) end,
     case when a.anterior->>'planilla_hacer' is distinct from a.nuevo->>'planilla_hacer' then concat('HACER ',coalesce(a.anterior->>'planilla_hacer','—'),' → ',coalesce(a.nuevo->>'planilla_hacer','—')) end,
     case when a.anterior->>'autoevaluacion' is distinct from a.nuevo->>'autoevaluacion' then concat('Autoevaluación ',coalesce(a.anterior->>'autoevaluacion','—'),' → ',coalesce(a.nuevo->>'autoevaluacion','—')) end,
     case when a.anterior->>'puntos_extra' is distinct from a.nuevo->>'puntos_extra' then concat('Puntos extra ',coalesce(a.anterior->>'puntos_extra','—'),' → ',coalesce(a.nuevo->>'puntos_extra','—')) end,
     case when a.anterior->>'motivo_extra' is distinct from a.nuevo->>'motivo_extra' then concat('Motivo extra: ',coalesce(a.nuevo->>'motivo_extra','—')) end
    ),'') end detail
  from public.auditoria a
  left join public.perfiles pf on pf.id=a.actor_id left join public.personas p on p.id=pf.persona_id
  left join public.criterios_evaluacion k on a.tabla='notas_criterios' and k.id::text=coalesce(a.nuevo->>'criterio_id',a.anterior->>'criterio_id')
  where (a.tabla='calificaciones_trimestrales' and a.registro_id=c.id::text)
     or (a.tabla='notas_criterios' and k.asignacion_docente_id=c.asignacion_docente_id and k.trimestre_id=c.trimestre_id and coalesce(a.nuevo->>'matricula_id',a.anterior->>'matricula_id')=c.matricula_id::text)
  order by a.id desc limit 200
 ) x;
 return result;
end $$;
revoke all on function private.historial_nota(uuid) from public,anon;
grant execute on function private.historial_nota(uuid) to authenticated;
create or replace function public.consultar_historial_nota(p_id uuid) returns jsonb
language sql stable security invoker set search_path='' as $$ select private.historial_nota(p_id) $$;
revoke all on function public.consultar_historial_nota(uuid) from public,anon;
grant execute on function public.consultar_historial_nota(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
