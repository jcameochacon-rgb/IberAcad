-- 14: filtros docentes y planilla de calificaciones. Ejecutar después de 13.
-- No borra notas ni actividades; conserva RLS, auditoría y cierre trimestral.
begin;
alter table public.calificaciones_trimestrales
 add column if not exists planilla_ser numeric(5,2) check(planilla_ser between 0 and 10),
 add column if not exists planilla_saber numeric(5,2) check(planilla_saber between 0 and 45),
 add column if not exists planilla_hacer numeric(5,2) check(planilla_hacer between 0 and 40);
create or replace function private.resumen_nota(m uuid,a uuid,t uuid)
returns table(ser numeric,saber numeric,hacer numeric,completa boolean)
language sql stable security definer set search_path='' as $$
 with original as (
 select round(avg(n.puntaje) filter(where k.dimension='SER'),0) s,
 round(avg(n.puntaje) filter(where k.dimension='SABER'),0) sa,
 round(avg(n.puntaje) filter(where k.dimension='HACER'),0) h,
 count(distinct k.dimension)=3 and count(n.id)=count(k.id) ok
 from public.criterios_evaluacion k left join public.notas_criterios n on n.criterio_id=k.id and n.matricula_id=m
 where k.asignacion_docente_id=a and k.trimestre_id=t)
 select coalesce(c.planilla_ser,o.s),coalesce(c.planilla_saber,o.sa),coalesce(c.planilla_hacer,o.h),
 (c.planilla_ser is not null and c.planilla_saber is not null and c.planilla_hacer is not null) or o.ok
 from original o left join public.calificaciones_trimestrales c on c.matricula_id=m and c.asignacion_docente_id=a and c.trimestre_id=t
$$;
create or replace view public.v_calificaciones with (security_invoker=true) as
with dimensiones as (
 select c.id,
 coalesce(c.planilla_ser,round(avg(n.puntaje) filter(where k.dimension='SER'),0)) as ser,
 coalesce(c.planilla_saber,round(avg(n.puntaje) filter(where k.dimension='SABER'),0)) as saber,
 coalesce(c.planilla_hacer,round(avg(n.puntaje) filter(where k.dimension='HACER'),0)) as hacer,
 ((c.planilla_ser is not null and c.planilla_saber is not null and c.planilla_hacer is not null) or (count(distinct k.dimension)=3 and count(n.id)=count(k.id))) and c.autoevaluacion is not null as completa
 from public.calificaciones_trimestrales c
 left join public.criterios_evaluacion k on k.asignacion_docente_id=c.asignacion_docente_id and k.trimestre_id=c.trimestre_id
 left join public.notas_criterios n on n.criterio_id=k.id and n.matricula_id=c.matricula_id
 group by c.id
), resultados as (
 select c.id,c.asignacion_docente_id,c.matricula_id,c.curso_id,c.gestion_id,c.trimestre_id,c.autoevaluacion,c.puntos_extra,c.motivo_extra,c.estado,c.publicada_at,c.updated_at, d.ser,d.saber,d.hacer,d.completa,
 case when d.completa then least(100,round(d.ser+d.saber+d.hacer+c.autoevaluacion+c.puntos_extra,0)) end as nota_final
 from public.calificaciones_trimestrales c join dimensiones d on d.id=c.id
)
select r.*, case when not completa then 'PENDIENTE' when nota_final>=51 then 'APROBADO' else 'REPROBADO' end as situacion
from resultados r;
create or replace function public.guardar_docente_academico(
 p_id uuid,p_persona_id uuid,p_persona jsonb,p_especialidad text,p_activo boolean,
 p_version timestamptz,p_persona_version timestamptz
) returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid; v_persona uuid; v_version timestamptz; v_persona_version timestamptz;
begin
 if not private.admin() then raise exception 'Solo Dirección y Secretaría pueden gestionar registros' using errcode='42501'; end if;
 if p_activo is null or length(coalesce(p_especialidad,''))>200 then raise exception 'Revisa los datos del docente' using errcode='23514'; end if;
 if p_id is null and p_persona_id is not null then
   -- Reutilizar conserva los datos personales. Nunca acepta un rol o una cuenta Auth.
   select id into v_persona from public.personas where id=p_persona_id;
   if not found then raise exception 'Selecciona una ficha personal existente' using errcode='23514'; end if;
 else
   if jsonb_typeof(p_persona) is distinct from 'object' or nullif(btrim(p_persona->>'nombres'),'') is null
     or length(p_persona->>'nombres')>120 or length(coalesce(p_persona->>'apellido_paterno',''))>120
     or length(coalesce(p_persona->>'apellido_materno',''))>120 or length(coalesce(p_persona->>'ci',''))>40
     or length(coalesce(p_persona->>'telefono',''))>40 or length(coalesce(p_persona->>'direccion',''))>500
   then raise exception 'Revisa los datos de la ficha personal' using errcode='23514'; end if;
   if p_id is null then
     insert into public.personas(nombres,apellido_paterno,apellido_materno,ci,telefono,direccion)
     values(btrim(p_persona->>'nombres'),btrim(coalesce(p_persona->>'apellido_paterno','')),btrim(coalesce(p_persona->>'apellido_materno','')),
       nullif(btrim(p_persona->>'ci'),''),nullif(btrim(p_persona->>'telefono'),''),nullif(btrim(p_persona->>'direccion'),'')) returning id into v_persona;
   else
     select persona_id,updated_at into v_persona,v_version from public.docentes where id=p_id for update;
     if not found then raise exception 'El registro ya no está disponible' using errcode='23514'; end if;
     if p_persona_id is not null and p_persona_id<>v_persona then raise exception 'El docente conserva su ficha personal' using errcode='23514'; end if;
     select updated_at into v_persona_version from public.personas where id=v_persona for update;
     if not found then raise exception 'Tu cuenta no puede editar esta ficha personal' using errcode='42501'; end if;
     if p_version is null or p_persona_version is null or v_version is distinct from p_version or v_persona_version is distinct from p_persona_version then
       raise exception 'Otra persona modificó la ficha. Recarga antes de guardar' using errcode='23514'; end if;
     update public.personas set nombres=btrim(p_persona->>'nombres'),apellido_paterno=btrim(coalesce(p_persona->>'apellido_paterno','')),
       apellido_materno=btrim(coalesce(p_persona->>'apellido_materno','')),ci=nullif(btrim(p_persona->>'ci'),''),
       telefono=nullif(btrim(p_persona->>'telefono'),''),direccion=nullif(btrim(p_persona->>'direccion'),'') where id=v_persona;
   end if;
 end if;
 if p_id is null then
   insert into public.docentes(persona_id,especialidad,activo) values(v_persona,nullif(btrim(p_especialidad),''),p_activo) returning id into v_id;
 else
   update public.docentes set especialidad=nullif(btrim(p_especialidad),'') where id=p_id returning id into v_id;
 end if;
 return v_id;
end $$;

create or replace function public.consultar_docentes_filtros() returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if not coalesce(private.admin(),false) then raise exception 'Acceso restringido' using errcode='42501'; end if;
 return jsonb_build_object(
 'years',(select coalesce(jsonb_agg(to_jsonb(g) order by anio desc),'[]') from public.gestiones g),
 'periods',(select coalesce(jsonb_agg(to_jsonb(p) order by numero),'[]') from public.periodos p),
 'teachers',(select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'name',concat_ws(' ',p.apellido_paterno,p.apellido_materno,p.nombres),
 'ci',p.ci,'phone',p.telefono,'specialty',d.especialidad,'active',d.activo) order by p.apellido_paterno,p.apellido_materno,p.nombres),'[]') from public.docentes d join public.personas p on p.id=d.persona_id),
 'assignments',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'teacher',a.docente_id,'year',a.gestion_id,'level',c.grado_id,'course',c.grado_id::text||':'||c.gestion_id::text,'parallel',c.paralelo,'subject',s.nombre)),'[]') from public.asignaciones_docente a join public.cursos c on c.id=a.curso_id join public.asignaturas s on s.id=a.asignatura_id where a.activo and c.activo),
 'schedule',(select coalesce(jsonb_agg(jsonb_build_object('teacher',h.docente_id,'year',h.gestion_id,'day',h.dia_semana,'period',h.periodo_id)),'[]') from public.horarios h join public.asignaciones_docente a on a.id=h.asignacion_docente_id where a.activo));
end $$;

create or replace function public.consultar_planilla_contexto() returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if private.rol() is null then raise exception 'Acceso restringido' using errcode='42501'; end if;
 return jsonb_build_object(
 'years',(select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'anio',g.anio,'activo',g.activo) order by anio desc),'[]') from public.gestiones g),
 'terms',(select coalesce(jsonb_agg(to_jsonb(t) order by numero),'[]') from public.trimestres t),
 'assignments',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'course',a.curso_id,'year',a.gestion_id,'level',c.grado_id,'parallel',c.paralelo,
 'subject',s.nombre,'teacher',a.docente_id,'teacherName',case when private.admin() then concat_ws(' ',p.apellido_paterno,p.apellido_materno,p.nombres) else null end,
 'active',a.activo and c.activo,'editable',private.editar_asignacion(a.id)) order by c.grado_id,c.paralelo,s.nombre),'[]')
 from public.asignaciones_docente a join public.cursos c on c.id=a.curso_id join public.asignaturas s on s.id=a.asignatura_id
 left join public.docentes d on d.id=a.docente_id left join public.personas p on p.id=d.persona_id));
end $$;

create or replace function public.consultar_planilla(p_asignacion uuid,p_trimestre uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare a public.asignaciones_docente; t public.trimestres; editable boolean; rows_json jsonb;
begin
 select * into a from public.asignaciones_docente where id=p_asignacion;
 select * into t from public.trimestres where id=p_trimestre and gestion_id=a.gestion_id;
 if a.id is null or t.id is null then raise exception 'Selecciona una materia y trimestre autorizados' using errcode='42501'; end if;
 editable:=coalesce(private.editar_asignacion(a.id),false);
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',m.id,'name',concat_ws(' ',p.apellido_paterno,p.apellido_materno,p.nombres),'ci',p.ci,'rude',e.rude,
 'version',case when editable then public.consultar_registro_calificaciones(a.id,t.id,m.id)->>'version' else null end,
 'gradeId',v.id,'status',coalesce(v.estado::text,'SIN REGISTRO'),'ser',v.ser,'saber',v.saber,'hacer',v.hacer,'auto',v.autoevaluacion,
 'extra',coalesce(v.puntos_extra,0),'reason',v.motivo_extra,'total',v.nota_final,'situation',coalesce(v.situacion,'PENDIENTE'),
 'source',case when ct.planilla_ser is not null then 'PLANILLA' else 'ACTIVIDADES' end
 ) order by p.apellido_paterno,p.apellido_materno,p.nombres,m.id),'[]') into rows_json
 from public.matriculas m join public.estudiantes e on e.id=m.estudiante_id join public.personas p on p.id=e.persona_id
 left join public.v_calificaciones v on v.matricula_id=m.id and v.asignacion_docente_id=a.id and v.trimestre_id=t.id
 left join public.calificaciones_trimestrales ct on ct.id=v.id
 where m.curso_id=a.curso_id and m.fecha_ingreso<=t.fecha_fin and coalesce(m.fecha_salida,t.fecha_fin)>=t.fecha_inicio;
 return jsonb_build_object('rows',rows_json,'editable',editable,
 'locked',t.estado<>'ABIERTO' or t.fecha_inicio is null or not a.activo or not exists(select 1 from public.cursos c join public.gestiones g on g.id=c.gestion_id where c.id=a.curso_id and c.activo and g.activo));
end $$;

-- Una sola transacción: valida versiones antes de escribir; ningún guardado parcial.
create or replace function public.guardar_planilla(p_asignacion uuid,p_trimestre uuid,p_modo text,p_filas jsonb,p_motivo text)
returns integer language plpgsql security invoker set search_path='' as $$
declare a public.asignaciones_docente; f jsonb; s jsonb; m uuid; cid uuid; n integer:=0;
 ser numeric; saber numeric; hacer numeric; auto numeric;
begin
 perform private.bloquear_evaluacion(p_asignacion,p_trimestre);
 if p_modo is null or p_modo not in ('registrar','editar') or jsonb_typeof(p_filas) is distinct from 'array' then raise exception 'Solicitud inválida' using errcode='23514'; end if;
 if jsonb_array_length(p_filas) not between 1 and 200 or (select count(distinct x->>'id') from jsonb_array_elements(p_filas) x)<>jsonb_array_length(p_filas) then raise exception 'Selecciona entre 1 y 200 estudiantes sin duplicados' using errcode='23514'; end if;
 if p_modo='editar' and (length(btrim(coalesce(p_motivo,'')))<5 or length(p_motivo)>500) then raise exception 'Describe el motivo de la corrección (5 a 500 caracteres)' using errcode='23514'; end if;
 select * into a from public.asignaciones_docente where id=p_asignacion;
 for f in select value from jsonb_array_elements(p_filas) order by value->>'id' loop
  m:=(f->>'id')::uuid;
  perform private.bloquear_matricula_evaluacion(a.id,m);
  s:=public.consultar_registro_calificaciones(a.id,p_trimestre,m);
  if f->>'version' is distinct from s->>'version' then raise exception 'Otra persona modificó una nota. Recarga la planilla antes de guardar' using errcode='23514'; end if;
  cid:=(s->'calificacion'->>'id')::uuid;
  if p_modo='registrar' and cid is not null then raise exception 'Este estudiante ya tiene una nota. Usa Editar calificaciones' using errcode='23514'; end if;
  if p_modo='editar' and cid is null then raise exception 'Este estudiante no tiene nota. Usa Registrar calificaciones' using errcode='23514'; end if;
  ser:=(f->>'ser')::numeric; saber:=(f->>'saber')::numeric; hacer:=(f->>'hacer')::numeric; auto:=(f->>'auto')::numeric;
  if ser is null or saber is null or hacer is null or auto is null or ser not between 0 and 10 or saber not between 0 and 45 or hacer not between 0 and 40 or auto not between 0 and 5 or ser<>round(ser,2) or saber<>round(saber,2) or hacer<>round(hacer,2) or auto<>round(auto,2) then raise exception 'Completa las cuatro notas dentro de sus rangos, con hasta dos decimales' using errcode='23514'; end if;
 end loop;
 for f in select value from jsonb_array_elements(p_filas) order by value->>'id' loop
  m:=(f->>'id')::uuid;
  select id into cid from public.calificaciones_trimestrales where asignacion_docente_id=a.id and trimestre_id=p_trimestre and matricula_id=m;
  if cid is not null then
   update public.calificaciones_trimestrales set estado='BORRADOR' where id=cid and estado='PUBLICADO';
   update public.calificaciones_trimestrales set planilla_ser=(f->>'ser')::numeric,planilla_saber=(f->>'saber')::numeric,planilla_hacer=(f->>'hacer')::numeric,autoevaluacion=(f->>'auto')::numeric where id=cid;
  else
   insert into public.calificaciones_trimestrales(asignacion_docente_id,matricula_id,curso_id,gestion_id,trimestre_id,planilla_ser,planilla_saber,planilla_hacer,autoevaluacion)
   values(a.id,m,a.curso_id,a.gestion_id,p_trimestre,(f->>'ser')::numeric,(f->>'saber')::numeric,(f->>'hacer')::numeric,(f->>'auto')::numeric) returning id into cid;
  end if;
  update public.calificaciones_trimestrales set estado='PUBLICADO' where id=cid;
  -- La auditoría automática conserva valores anteriores/nuevos; añade el motivo autorizado.
  perform private.auditar_motivo_planilla(cid,p_motivo);
  n:=n+1;
 end loop;
 return n;
end $$;

create or replace function private.auditar_motivo_planilla(p_id uuid,p_motivo text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.calificaciones_trimestrales c where c.id=p_id and private.editar_asignacion(c.asignacion_docente_id)) then raise exception 'Acceso restringido' using errcode='42501'; end if;
 insert into public.auditoria(actor_id,tabla,operacion,registro_id,nuevo)
 values(auth.uid(),'calificaciones_trimestrales','UPDATE',p_id::text,jsonb_build_object('origen','PLANILLA','motivo',coalesce(nullif(btrim(p_motivo),''),'Registro desde planilla')));
end $$;
revoke all on function private.auditar_motivo_planilla(uuid,text) from public,anon;
grant execute on function private.auditar_motivo_planilla(uuid,text) to authenticated;
revoke all on function public.consultar_docentes_filtros(),public.consultar_planilla_contexto(),public.consultar_planilla(uuid,uuid),public.guardar_planilla(uuid,uuid,text,jsonb,text) from public,anon;
grant execute on function public.consultar_docentes_filtros(),public.consultar_planilla_contexto(),public.consultar_planilla(uuid,uuid),public.guardar_planilla(uuid,uuid,text,jsonb,text) to authenticated;
create or replace function public.consultar_registro_calificaciones(p_asignacion uuid,p_trimestre uuid,p_matricula uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare a record; t public.trimestres; m public.matriculas; v jsonb; k jsonb; n jsonb; c jsonb; alumnos jsonb;
begin
 if not coalesce(private.editar_asignacion(p_asignacion),false) then
  raise exception 'Tu cuenta no puede registrar calificaciones en esta materia' using errcode='42501'; end if;
 select x.*,cu.activo curso_activo,g.activo gestion_activa into a from public.asignaciones_docente x
 join public.cursos cu on cu.id=x.curso_id join public.gestiones g on g.id=x.gestion_id where x.id=p_asignacion;
 select * into t from public.trimestres where id=p_trimestre and gestion_id=a.gestion_id;
 if t.id is null then raise exception 'Selecciona un trimestre de la gestión' using errcode='23514'; end if;
 if p_matricula is not null then
  select * into m from public.matriculas where id=p_matricula and curso_id=a.curso_id
   and fecha_ingreso<=t.fecha_fin and coalesce(fecha_salida,t.fecha_fin)>=t.fecha_inicio;
  if m.id is null then raise exception 'La matrícula no corresponde al curso y trimestre' using errcode='23514'; end if;
 end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.dimension,x.orden,x.id),'[]'::jsonb) into k
 from public.criterios_evaluacion x where asignacion_docente_id=a.id and trimestre_id=t.id;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.criterio_id),'[]'::jsonb) into n
 from public.notas_criterios x join public.criterios_evaluacion cr on cr.id=x.criterio_id
 where x.matricula_id=m.id and cr.asignacion_docente_id=a.id and cr.trimestre_id=t.id;
 select to_jsonb(x) into c from public.v_calificaciones x where asignacion_docente_id=a.id and trimestre_id=t.id and matricula_id=m.id;
 select coalesce(jsonb_agg(jsonb_build_object('id',ma.id,'nombre',concat_ws(' ',p.apellido_paterno,p.apellido_materno,p.nombres),
 'estado',coalesce(ca.estado::text,'SIN REGISTRO'),'nota_final',ca.nota_final) order by p.apellido_paterno,p.apellido_materno,p.nombres,ma.id),'[]'::jsonb) into alumnos
 from public.matriculas ma join public.estudiantes e on e.id=ma.estudiante_id join public.personas p on p.id=e.persona_id
 left join public.v_calificaciones ca on ca.matricula_id=ma.id and ca.asignacion_docente_id=a.id and ca.trimestre_id=t.id
 where ma.curso_id=a.curso_id and ma.fecha_ingreso<=t.fecha_fin and coalesce(ma.fecha_salida,t.fecha_fin)>=t.fecha_inicio;
 v:=jsonb_build_object('asignacion',to_jsonb(a),'trimestre',to_jsonb(t),'matricula',case when m.id is null then null else to_jsonb(m) end,'criterios',k,'notas',n,'calificacion',c);
 return v||jsonb_build_object('captura_planilla',exists(select 1 from public.calificaciones_trimestrales where asignacion_docente_id=a.id and trimestre_id=t.id and matricula_id=m.id and planilla_ser is not null),'version',md5(v::text),'alumnos',alumnos,
 'criterios_bloqueados',exists(select 1 from public.calificaciones_trimestrales where asignacion_docente_id=a.id and trimestre_id=t.id and estado='PUBLICADO'),
 'bloqueo',case when not a.activo or not a.curso_activo or not a.gestion_activa or t.estado<>'ABIERTO'
 then 'La asignación, el curso y la gestión deben estar activos y el trimestre abierto.' else null end);
end $$;


create or replace function public.guardar_calificacion_estudiante(p_asignacion uuid,p_trimestre uuid,p_matricula uuid,p_version text,p_notas jsonb,p_autoevaluacion numeric,p_extra numeric,p_motivo text,p_accion text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare a public.asignaciones_docente; s jsonb; r record; v_id uuid;
begin
 perform private.bloquear_evaluacion(p_asignacion,p_trimestre);
 if p_matricula is null then raise exception 'Selecciona una matrícula' using errcode='23514'; end if;
 -- La matrícula se bloquea con la misma autorización del contexto; las RLS de
 -- matrícula no dan UPDATE al docente, por eso este bloqueo vive en el helper privado.
 perform private.bloquear_matricula_evaluacion(p_asignacion,p_matricula);
 s:=public.consultar_registro_calificaciones(p_asignacion,p_trimestre,p_matricula);
 if p_version is distinct from s->>'version' then raise exception 'Otra persona modificó las notas, actividades o matrícula. Recarga antes de guardar' using errcode='23514'; end if;
 if p_accion is null or p_accion not in ('guardar','publicar','despublicar') then raise exception 'Selecciona una acción válida' using errcode='23514'; end if;
 select * into a from public.asignaciones_docente where id=p_asignacion;
 v_id:=(s->'calificacion'->>'id')::uuid;
 if p_accion='despublicar' then
  if v_id is null or s->'calificacion'->>'estado'<>'PUBLICADO' then raise exception 'La calificación no está publicada' using errcode='23514'; end if;
  update public.calificaciones_trimestrales set estado='BORRADOR' where id=v_id;
  return v_id;
 end if;
 if s->'calificacion'->>'estado'='PUBLICADO' then raise exception 'Despublica la calificación antes de corregirla' using errcode='23514'; end if;
 if p_autoevaluacion<0 or p_autoevaluacion>5 or p_autoevaluacion<>round(p_autoevaluacion,2)
  or p_extra is null or p_extra<0 or p_extra>100 or p_extra<>round(p_extra,2) or length(coalesce(p_motivo,''))>500
  or (p_extra>0 and nullif(btrim(p_motivo),'') is null) then raise exception 'Revisa autoevaluación, puntos extra y su motivo' using errcode='23514'; end if;
 if jsonb_typeof(p_notas) is distinct from 'array' then raise exception 'Revisa la lista de notas' using errcode='23514'; end if;
 if jsonb_array_length(p_notas)>100 or exists(select 1 from jsonb_to_recordset(p_notas) f(criterio_id uuid,puntaje numeric) where criterio_id is null)
 or (select count(distinct criterio_id) from jsonb_to_recordset(p_notas) f(criterio_id uuid))<>jsonb_array_length(p_notas)
 or exists(
 (select id from public.criterios_evaluacion where asignacion_docente_id=a.id and trimestre_id=p_trimestre except select criterio_id from jsonb_to_recordset(p_notas) f(criterio_id uuid))
 union all
 (select criterio_id from jsonb_to_recordset(p_notas) f(criterio_id uuid) except select id from public.criterios_evaluacion where asignacion_docente_id=a.id and trimestre_id=p_trimestre)
 ) then raise exception 'La lista de actividades cambió. Recarga antes de guardar' using errcode='23514'; end if;
 for r in select f.*,k.puntaje_maximo from jsonb_to_recordset(p_notas) f(criterio_id uuid,puntaje numeric) join public.criterios_evaluacion k on k.id=f.criterio_id loop
  if r.puntaje<0 or r.puntaje>r.puntaje_maximo or r.puntaje<>round(r.puntaje,2) then raise exception 'Revisa el puntaje: fuera de rango o más de dos decimales' using errcode='23514'; end if;
  if r.puntaje is null then
   delete from public.notas_criterios where criterio_id=r.criterio_id and matricula_id=p_matricula;
  else
   insert into public.notas_criterios(criterio_id,matricula_id,curso_id,gestion_id,puntaje) values(r.criterio_id,p_matricula,a.curso_id,a.gestion_id,r.puntaje)
   on conflict(criterio_id,matricula_id) do update set puntaje=excluded.puntaje;
  end if;
 end loop;
 if v_id is null then
  insert into public.calificaciones_trimestrales(asignacion_docente_id,matricula_id,curso_id,gestion_id,trimestre_id,autoevaluacion,puntos_extra,motivo_extra)
   values(a.id,p_matricula,a.curso_id,a.gestion_id,p_trimestre,p_autoevaluacion,p_extra,nullif(btrim(p_motivo),'')) returning id into v_id;
 else
  update public.calificaciones_trimestrales set planilla_ser=null,planilla_saber=null,planilla_hacer=null,autoevaluacion=p_autoevaluacion,puntos_extra=p_extra,motivo_extra=nullif(btrim(p_motivo),'') where id=v_id;
 end if;
 if p_accion='publicar' then update public.calificaciones_trimestrales set estado='PUBLICADO' where id=v_id; end if;
 return v_id;
end $$;


notify pgrst,'reload schema';
commit;
