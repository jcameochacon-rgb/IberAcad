-- Catálogos oficiales, plazos efectivos, reactivación y planillas. Conserva historiales.
begin;
alter table public.trimestres add column if not exists dias_gracia integer not null default 7 check(dias_gracia between 0 and 30);
alter table public.trimestres add column if not exists reapertura_hasta timestamptz;
alter table public.trimestres add column if not exists motivo_reapertura text;
create or replace function private.plazo_notas(t public.trimestres) returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce(t.estado='ABIERTO' and t.fecha_inicio is not null and (current_timestamp at time zone 'America/La_Paz')::date>=t.fecha_inicio and ((current_timestamp at time zone 'America/La_Paz')::date<=t.fecha_fin+t.dias_gracia or current_timestamp<=t.reapertura_hasta),false)
$$;
revoke all on function private.plazo_notas(public.trimestres) from public,anon;
grant execute on function private.plazo_notas(public.trimestres) to authenticated,service_role;
create or replace function public.configurar_plazo_notas(p_trimestre uuid,p_dias integer,p_hasta timestamptz,p_motivo text) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not coalesce(private.director(),false) then raise exception 'Solo Administrador puede modificar plazos' using errcode='42501'; end if;
 if p_dias is null or p_dias not between 0 and 30 or length(btrim(coalesce(p_motivo,''))) not between 10 and 500 then raise exception 'Indica un motivo de 10 a 500 caracteres y un plazo de 0 a 30 días' using errcode='23514'; end if;
 if p_hasta is not null and (p_hasta<=now() or p_hasta>now()+interval '30 days') then raise exception 'La reapertura debe vencer dentro de los próximos 30 días' using errcode='23514'; end if;
 update public.trimestres set dias_gracia=p_dias,reapertura_hasta=p_hasta,motivo_reapertura=btrim(p_motivo),estado=case when p_hasta is not null then 'ABIERTO'::public.estado_trimestre else estado end where id=p_trimestre;
 if not found then raise exception 'Trimestre no disponible' using errcode='23514';end if;
end $$;
create or replace function private.proteger_plazo() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is not null and not private.director() and (new.dias_gracia,new.reapertura_hasta,new.motivo_reapertura,new.fecha_fin,new.estado) is distinct from (old.dias_gracia,old.reapertura_hasta,old.motivo_reapertura,old.fecha_fin,old.estado) then raise exception 'Solo Administrador puede modificar plazos' using errcode='42501';end if;
 return new;
end $$;
drop trigger if exists proteger_plazo on public.trimestres;
create trigger proteger_plazo before update on public.trimestres for each row execute function private.proteger_plazo();
-- Solo el nombre del docente de asignaciones autorizadas para la cuenta.
create or replace function private.nombre_docente_planilla(p_asignacion uuid) returns text language sql stable security definer set search_path='' as $$
 select concat_ws(' ',p.apellido_paterno,p.apellido_materno,p.nombres) from public.asignaciones_docente a join public.docentes d on d.id=a.docente_id join public.personas p on p.id=d.persona_id where a.id=p_asignacion and private.ver_asignacion(a.id)
$$;
revoke all on function private.nombre_docente_planilla(uuid) from public,anon;
grant execute on function private.nombre_docente_planilla(uuid) to authenticated;
-- Reutiliza las comprobaciones existentes añadiendo el vencimiento real en cada escritura.
do $$ declare def text;begin
 select pg_get_functiondef('public.consultar_planilla_contexto()'::regprocedure) into def;
 def:=replace(def,'case when private.admin() then concat_ws('' '',p.apellido_paterno,p.apellido_materno,p.nombres) else null end','private.nombre_docente_planilla(a.id)');execute def;
 select pg_get_functiondef('private.bloquear_evaluacion(uuid,uuid)'::regprocedure) into def;
 def:=replace(def,'t.estado<>''ABIERTO''','not private.plazo_notas(t)');execute def;
 select pg_get_functiondef('private.validar_evaluacion()'::regprocedure) into def;
 def:=replace(def,'tr record','tr public.trimestres%rowtype');def:=replace(def,'tr.estado<>''ABIERTO''','not private.plazo_notas(tr)');execute def;
 select pg_get_functiondef('public.consultar_planilla(uuid,uuid)'::regprocedure) into def;
 def:=replace(def,'t.estado<>''ABIERTO''','not private.plazo_notas(t)');
 def:=replace(def,'''gradeId'',v.id','''notes'',coalesce(n.data,''[]''::jsonb),''gradeId'',v.id');
 def:=replace(def,'''rows'',rows_json,''editable'',editable','''criteria'',criteria_json,''rows'',rows_json,''editable'',editable');execute def;
 select pg_get_functiondef('public.consultar_registro_calificaciones(uuid,uuid,uuid)'::regprocedure) into def;
 def:=replace(def,'t.estado<>''ABIERTO''','not private.plazo_notas(t)');execute def;
end $$;
create or replace function public.reactivar_docente(p_id uuid) returns void language plpgsql security invoker set search_path='' as $$
declare persona uuid; cuenta record;begin
 if not coalesce(private.admin(),false) then raise exception 'Sin permiso' using errcode='42501';end if;
 select persona_id into persona from public.docentes where id=p_id and not activo for update;
 if persona is null then raise exception 'El docente ya está activo o no está disponible' using errcode='23514';end if;
 update public.docentes set activo=true where id=p_id;
 for cuenta in select id from public.perfiles where persona_id=persona and rol='DOCENTE' loop perform public.administrar_cuenta(cuenta.id,null,'DOCENTE',true,false);end loop;
end $$;
create or replace function public.desactivar_docente(p_id uuid) returns void language plpgsql security invoker set search_path='' as $$
declare persona uuid; cuenta record;begin
 if not coalesce(private.admin(),false) then raise exception 'Sin permiso' using errcode='42501';end if;
 select persona_id into persona from public.docentes where id=p_id and activo for update;
 if persona is null then raise exception 'El docente ya está inactivo o no está disponible' using errcode='23514';end if;
 update public.docentes set activo=false where id=p_id;
 for cuenta in select id from public.perfiles where persona_id=persona and rol='DOCENTE' loop perform public.administrar_cuenta(cuenta.id,null,'DOCENTE',false,false);end loop;
end $$;
-- Actualiza Valores a Religión conservando su UUID y referencias.
update public.asignaturas set nombre='Religión' where nombre='Valores' and not exists(select 1 from public.asignaturas where nombre='Religión');
insert into public.asignaturas(nombre) select n from unnest(array['Matemática','Lenguaje','Ciencias Naturales','Ciencias Sociales','Artes Plásticas','Religión','Educación Física','Educación Musical','Técnica Vocacional']) n on conflict(nombre) do nothing;
update public.asignaturas set activo=nombre=any(array['Matemática','Lenguaje','Ciencias Naturales','Ciencias Sociales','Artes Plásticas','Religión','Educación Física','Educación Musical','Técnica Vocacional']);
-- Cambio conjunto de horas: la validación fila a fila no puede comparar las
-- horas nuevas con las antiguas de las filas que aún no se actualizaron.
-- Bloqueo exclusivo hasta COMMIT; solo se suspende este validador, conservando
-- las claves foráneas, CHECK, auditoría y UUID. Ante un error, BEGIN revierte todo.
lock table public.periodos in access exclusive mode;
alter table public.periodos disable trigger b_validar;
update public.periodos set hora_inicio=time '14:00'+(numero-1)*interval '40 minutes'+case when numero>3 then interval '5 minutes' else interval '0' end,hora_fin=time '14:00'+numero*interval '40 minutes'+case when numero>3 then interval '5 minutes' else interval '0' end;
-- Valida el conjunto definitivo antes de restaurar la validación normal.
do $$
begin
 if exists(select 1 from public.periodos a join public.periodos b
   on a.gestion_id=b.gestion_id and a.id<>b.id
   where a.hora_inicio<b.hora_fin and b.hora_inicio<a.hora_fin) then
   raise exception 'La actualización dejaría periodos superpuestos';
 end if;
 if exists(select 1 from public.periodos where hora_inicio is null or hora_fin is null
   or hora_fin-hora_inicio<>interval '40 minutes'
   or hora_inicio<time '14:00' or hora_fin>time '18:05') then
   raise exception 'La actualización dejaría periodos con horas no válidas';
 end if;
end $$;
alter table public.periodos enable trigger b_validar;
create or replace function private.catalogo_fijo() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if (pg_trigger_depth()=1 and auth.uid() is not null) or current_user in ('authenticated','anon') then raise exception 'El catálogo institucional es fijo y no admite cambios' using errcode='42501';end if;
 return coalesce(new,old);
end $$;
drop trigger if exists catalogo_fijo on public.asignaturas;
create trigger catalogo_fijo before insert or update or delete on public.asignaturas for each row execute function private.catalogo_fijo();
drop trigger if exists catalogo_fijo on public.periodos;
create trigger catalogo_fijo before insert or update or delete on public.periodos for each row execute function private.catalogo_fijo();
create or replace function private.periodos_oficiales() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.periodos(gestion_id,numero,hora_inicio,hora_fin) select new.id,n,time '14:00'+(n-1)*interval '40 minutes'+case when n>3 then interval '5 minutes' else interval '0' end,time '14:00'+n*interval '40 minutes'+case when n>3 then interval '5 minutes' else interval '0' end from generate_series(1,6) n on conflict(gestion_id,numero) do nothing;
 update public.periodos set hora_inicio=time '14:00'+(numero-1)*interval '40 minutes'+case when numero>3 then interval '5 minutes' else interval '0' end,hora_fin=time '14:00'+numero*interval '40 minutes'+case when numero>3 then interval '5 minutes' else interval '0' end where gestion_id=new.id;
 return new;
end $$;
-- Cada nueva gestión recibe automáticamente seis periodos oficiales.
drop trigger if exists z_periodos_oficiales on public.gestiones;
create trigger z_periodos_oficiales after insert on public.gestiones for each row execute function private.periodos_oficiales();

create or replace function public.agregar_columna_planilla(p_asignacion uuid,p_trimestre uuid,p_dimension text,p_nombre text) returns uuid language plpgsql security invoker set search_path='' as $$
declare orden integer; result uuid;begin
 perform private.bloquear_evaluacion(p_asignacion,p_trimestre);
 -- Añadir una actividad afecta el promedio. Despublicar conserva datos y permite completar la nueva columna.
 update public.calificaciones_trimestrales set estado='BORRADOR' where asignacion_docente_id=p_asignacion and trimestre_id=p_trimestre and estado='PUBLICADO';
 select coalesce(max(k.orden),0)+1 into orden from public.criterios_evaluacion k where asignacion_docente_id=p_asignacion and trimestre_id=p_trimestre and dimension::text=p_dimension;
 result:=public.gestionar_criterio_calificacion(p_asignacion,p_trimestre,null,null,p_dimension,p_nombre,orden,false);
 return result;
end $$;
create or replace function public.guardar_actividades_planilla(p_asignacion uuid,p_trimestre uuid,p_modo text,p_filas jsonb,p_motivo text) returns integer language plpgsql security invoker set search_path='' as $$
declare f jsonb;s jsonb;n integer:=0;begin
 perform private.bloquear_evaluacion(p_asignacion,p_trimestre);
 if p_modo is null or p_modo not in ('registrar','editar') or jsonb_typeof(p_filas) is distinct from 'array' or jsonb_array_length(p_filas) not between 1 and 200 or (select count(distinct value->>'id') from jsonb_array_elements(p_filas))<>jsonb_array_length(p_filas) then raise exception 'Revisa las filas seleccionadas' using errcode='23514';end if;
 if p_modo='editar' and length(btrim(coalesce(p_motivo,''))) not between 5 and 500 then raise exception 'Escribe el motivo de la corrección' using errcode='23514';end if;
 for f in select value from jsonb_array_elements(p_filas) order by value->>'id' loop
  perform private.bloquear_matricula_evaluacion(p_asignacion,(f->>'id')::uuid);
  s:=public.consultar_registro_calificaciones(p_asignacion,p_trimestre,(f->>'id')::uuid);
  if s->>'version' is distinct from f->>'version' then raise exception 'Otra persona modificó la planilla. Recarga antes de guardar' using errcode='23514';end if;
  if p_modo='registrar' and s->'calificacion'->>'estado'='PUBLICADO' then raise exception 'La nota ya está publicada; utiliza Editar' using errcode='23514';end if;
  if p_modo='editar' and s->'calificacion'->>'id' is null then raise exception 'Primero registra la calificación' using errcode='23514';end if;
  if s->'calificacion'->>'estado'='PUBLICADO' then
   update public.calificaciones_trimestrales set estado='BORRADOR' where id=(s->'calificacion'->>'id')::uuid;
   s:=public.consultar_registro_calificaciones(p_asignacion,p_trimestre,(f->>'id')::uuid);
  end if;
  perform public.guardar_calificacion_estudiante(p_asignacion,p_trimestre,(f->>'id')::uuid,s->>'version',f->'notes',(f->>'auto')::numeric,(f->>'extra')::numeric,f->>'reason','publicar');
  perform private.auditar_motivo_planilla((select id from public.calificaciones_trimestrales where asignacion_docente_id=p_asignacion and trimestre_id=p_trimestre and matricula_id=(f->>'id')::uuid),p_motivo);
  n:=n+1;
 end loop;return n;
end $$;

create or replace function public.consultar_planilla_mensual(p_curso uuid,p_mes date) returns jsonb language plpgsql security invoker set search_path='' as $$
declare c record;rows_json jsonb; marks jsonb; days jsonb;data jsonb;begin
 if private.rol() is null then raise exception 'Acceso restringido' using errcode='42501';end if;
 select cu.*,g.anio into c from public.cursos cu join public.gestiones g on g.id=cu.gestion_id where cu.id=p_curso;
 if c.id is null or p_mes is null or extract(year from p_mes)<>c.anio then raise exception 'Selecciona un curso y un mes de su gestión' using errcode='23514';end if;
 p_mes:=date_trunc('month',p_mes)::date;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'name',concat_ws(' ',p.apellido_paterno,p.apellido_materno,p.nombres),'ci',p.ci,'tutors',coalesce((select jsonb_agg(jsonb_build_object('name',concat_ws(' ',tp.apellido_paterno,tp.apellido_materno,tp.nombres),'relation',et.parentesco,'phone',tp.telefono) order by et.contacto_principal desc,tp.apellido_paterno) from public.estudiante_tutor et join public.tutores tu on tu.id=et.tutor_id join public.personas tp on tp.id=tu.persona_id where et.estudiante_id=e.id),'[]'::jsonb),'rude',e.rude,'gender',e.genero,'birth',e.fecha_nacimiento,'phone',p.telefono,'address',p.direccion,'from',m.fecha_ingreso,'until',m.fecha_salida,'version',m.updated_at) order by p.apellido_paterno,p.apellido_materno,p.nombres,m.id),'[]') into rows_json from public.matriculas m join public.estudiantes e on e.id=m.estudiante_id join public.personas p on p.id=e.persona_id where m.curso_id=c.id and m.fecha_ingreso<(p_mes+interval '1 month') and coalesce(m.fecha_salida,p_mes)>=p_mes;
 select coalesce(jsonb_agg(to_jsonb(j) order by j.fecha),'[]') into days from public.jornadas_asistencia j where curso_id=c.id and fecha>=p_mes and fecha<p_mes+interval '1 month';
 select coalesce(jsonb_agg(jsonb_build_object('student',a.matricula_id,'date',j.fecha,'state',a.estado,'version',a.updated_at) order by j.fecha,a.matricula_id),'[]') into marks from public.asistencias a join public.jornadas_asistencia j on j.id=a.jornada_id where j.curso_id=c.id and j.fecha>=p_mes and j.fecha<p_mes+interval '1 month';
 data:=jsonb_build_object('course',to_jsonb(c)||jsonb_build_object('teachers',(select string_agg(distinct private.nombre_docente_planilla(a.id),', ') from public.asignaciones_docente a where a.curso_id=c.id and a.activo)),'rows',rows_json,'marks',marks,'days',days,'editable',coalesce(private.admin() or private.docente_curso(c.id),false));
 return data||jsonb_build_object('version',md5(data::text));
end $$;
create or replace function public.guardar_planilla_mensual(p_curso uuid,p_mes date,p_version text,p_dias jsonb) returns integer language plpgsql security invoker set search_path='' as $$
declare d jsonb;s jsonb;rows_json jsonb;j uuid;version timestamptz;n integer:=0;begin
 if not coalesce(private.admin() or private.docente_curso(p_curso),false) then raise exception 'Sin permiso' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_curso::text||date_trunc('month',p_mes)::text,0));
 perform 1 from public.jornadas_asistencia where curso_id=p_curso and fecha>=date_trunc('month',p_mes)::date and fecha<date_trunc('month',p_mes)+interval '1 month' order by fecha for update;
 if public.consultar_planilla_mensual(p_curso,p_mes)->>'version' is distinct from p_version then raise exception 'La asistencia cambió. Recarga antes de guardar' using errcode='23514';end if;
 if jsonb_typeof(p_dias) is distinct from 'array' or jsonb_array_length(p_dias) not between 1 and 31 then raise exception 'Selecciona días para guardar' using errcode='23514';end if;
 for d in select value from jsonb_array_elements(p_dias) order by value->>'date' loop
  if date_trunc('month',(d->>'date')::date)<>date_trunc('month',p_mes) or extract(isodow from (d->>'date')::date)>5 then raise exception 'Selecciona días lectivos del mes' using errcode='23514';end if;
  s:=public.consultar_asistencia_curso(p_curso,(d->>'date')::date);
  if s->'jornada'->>'estado'='PUBLICADO' then perform public.cambiar_publicacion_asistencia((s->'jornada'->>'id')::uuid,(s->'jornada'->>'updated_at')::timestamptz,false);s:=public.consultar_asistencia_curso(p_curso,(d->>'date')::date);end if;
  select jsonb_agg(x||jsonb_build_object('estado',coalesce(d->'marks'->>(x->>'matricula_id'),x->>'estado'))) into rows_json from jsonb_array_elements(s->'filas') x;
  j:=public.guardar_asistencia_curso(p_curso,(d->>'date')::date,(s->'jornada'->>'id')::uuid,(s->'jornada'->>'updated_at')::timestamptz,rows_json,coalesce(s->'jornada'->>'observacion',''));
  select updated_at into version from public.jornadas_asistencia where id=j;
  perform public.cambiar_publicacion_asistencia(j,version,true);n:=n+1;
 end loop;return n;
end $$;
revoke all on function public.configurar_plazo_notas(uuid,integer,timestamptz,text),public.reactivar_docente(uuid),public.agregar_columna_planilla(uuid,uuid,text,text),public.guardar_actividades_planilla(uuid,uuid,text,jsonb,text),public.consultar_planilla_mensual(uuid,date),public.guardar_planilla_mensual(uuid,date,text,jsonb) from public,anon;
grant execute on function public.configurar_plazo_notas(uuid,integer,timestamptz,text),public.reactivar_docente(uuid),public.agregar_columna_planilla(uuid,uuid,text,text),public.guardar_actividades_planilla(uuid,uuid,text,jsonb,text),public.consultar_planilla_mensual(uuid,date),public.guardar_planilla_mensual(uuid,date,text,jsonb) to authenticated;
revoke all on function private.periodos_oficiales(), private.catalogo_fijo(), private.proteger_plazo() from public,anon;
notify pgrst,'reload schema';
commit;
