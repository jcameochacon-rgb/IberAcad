-- 15: carga por lote de planillas y estado del docente. Ejecutar después de 14.
-- Mantiene RLS, versiones compatibles, bloqueos y auditoría. No modifica notas.
begin;
create or replace function public.consultar_planilla_contexto() returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if private.rol() is null then raise exception 'Acceso restringido' using errcode='42501'; end if;
 return jsonb_build_object(
 'years',(select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'anio',g.anio,'activo',g.activo) order by anio desc),'[]') from public.gestiones g),
 'terms',(select coalesce(jsonb_agg(to_jsonb(t) order by numero),'[]') from public.trimestres t),
 'assignments',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'course',a.curso_id,'year',a.gestion_id,'level',c.grado_id,'parallel',c.paralelo,
 'subject',s.nombre,'teacher',a.docente_id,'teacherName',case when private.admin() then concat_ws(' ',p.apellido_paterno,p.apellido_materno,p.nombres) else null end,
 'teacherActive',case when private.admin() then d.activo else null end,
 'active',a.activo and c.activo,'editable',private.editar_asignacion(a.id)) order by c.grado_id,c.paralelo,s.nombre),'[]')
 from public.asignaciones_docente a join public.cursos c on c.id=a.curso_id join public.asignaturas s on s.id=a.asignatura_id
 left join public.docentes d on d.id=a.docente_id left join public.personas p on p.id=d.persona_id));
end $$;

create or replace function public.consultar_planilla(p_asignacion uuid,p_trimestre uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare a public.asignaciones_docente; t public.trimestres; editable boolean; rows_json jsonb; assignment_json jsonb; criteria_json jsonb;
begin
 select * into a from public.asignaciones_docente where id=p_asignacion;
 select * into t from public.trimestres where id=p_trimestre and gestion_id=a.gestion_id;
 if a.id is null or t.id is null then raise exception 'Selecciona una materia y trimestre autorizados' using errcode='42501'; end if;
 editable:=coalesce(private.editar_asignacion(a.id),false);
 -- Los datos compartidos se leen una vez; la versión conserva el contrato del registro individual.
 select to_jsonb(x) into assignment_json from (
   select a.*,cu.activo curso_activo,g.activo gestion_activa
   from public.cursos cu join public.gestiones g on g.id=cu.gestion_id where cu.id=a.curso_id
 ) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.dimension,x.orden,x.id),'[]'::jsonb) into criteria_json
 from public.criterios_evaluacion x where x.asignacion_docente_id=a.id and x.trimestre_id=t.id;
 with grades as materialized (
   select * from public.v_calificaciones where asignacion_docente_id=a.id and trimestre_id=t.id
 ), notes as materialized (
   select x.matricula_id,jsonb_agg(to_jsonb(x) order by x.criterio_id) data
   from public.notas_criterios x join public.criterios_evaluacion cr on cr.id=x.criterio_id
   where cr.asignacion_docente_id=a.id and cr.trimestre_id=t.id group by x.matricula_id
 )
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',m.id,'name',concat_ws(' ',p.apellido_paterno,p.apellido_materno,p.nombres),'ci',p.ci,'rude',e.rude,
 'version',case when editable then md5(jsonb_build_object('asignacion',assignment_json,'trimestre',to_jsonb(t),
 'matricula',to_jsonb(m),'criterios',criteria_json,'notas',coalesce(n.data,'[]'::jsonb),
 'calificacion',case when v.id is null then null else to_jsonb(v) end)::text) else null end,
 'gradeId',v.id,'status',coalesce(v.estado::text,'SIN REGISTRO'),'ser',v.ser,'saber',v.saber,'hacer',v.hacer,'auto',v.autoevaluacion,
 'extra',coalesce(v.puntos_extra,0),'reason',v.motivo_extra,'total',v.nota_final,'situation',coalesce(v.situacion,'PENDIENTE'),
 'source',case when ct.planilla_ser is not null then 'PLANILLA' else 'ACTIVIDADES' end
 ) order by p.apellido_paterno,p.apellido_materno,p.nombres,m.id),'[]') into rows_json
 from public.matriculas m join public.estudiantes e on e.id=m.estudiante_id join public.personas p on p.id=e.persona_id
 left join notes n on n.matricula_id=m.id
 left join grades v on v.matricula_id=m.id and v.asignacion_docente_id=a.id and v.trimestre_id=t.id
 left join public.calificaciones_trimestrales ct on ct.id=v.id
 where m.curso_id=a.curso_id and m.fecha_ingreso<=t.fecha_fin and coalesce(m.fecha_salida,t.fecha_fin)>=t.fecha_inicio;
 return jsonb_build_object('rows',rows_json,'editable',editable,
 'locked',t.estado<>'ABIERTO' or t.fecha_inicio is null or not a.activo or not exists(select 1 from public.cursos c join public.gestiones g on g.id=c.gestion_id where c.id=a.curso_id and c.activo and g.activo));
end $$;

create or replace function public.guardar_planilla(p_asignacion uuid,p_trimestre uuid,p_modo text,p_filas jsonb,p_motivo text)
returns integer language plpgsql security invoker set search_path='' as $$
declare a public.asignaciones_docente; f jsonb; s jsonb; versions jsonb; m uuid; cid uuid; n integer:=0;
 ser numeric; saber numeric; hacer numeric; auto numeric;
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


notify pgrst, 'reload schema';
commit;
