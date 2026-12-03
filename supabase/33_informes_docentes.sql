-- IberAcad 33. Solo concede a DOCENTE guardar/editar sus propios parámetros de informes.
-- Ejecutar después de las migraciones anteriores. No cambia calificaciones ni asistencia.
begin;
alter table public.reportes_guardados enable row level security;
drop policy if exists reportes_docente_insert on public.reportes_guardados;
drop policy if exists reportes_docente_update on public.reportes_guardados;
-- Los parámetros son una referencia, nunca una copia de datos académicos.
-- La aplicación escribe los parámetros en este orden canónico.
create policy reportes_docente_insert on public.reportes_guardados
 for insert to authenticated with check (
 propietario_id = (select auth.uid()) and (select private.rol()) = 'DOCENTE'
 and parametros ~ '^tipo=(calificaciones|asistencia)&vista=(materia|curso|estudiante)&asignacion=[0-9a-fA-F-]{36}&trimestre=[0-9a-fA-F-]{36}(&estudiante=[0-9a-fA-F-]{36})?$'
 and (parametros not like 'tipo=asistencia&vista=estudiante&%')
 and exists (select 1 from public.asignaciones_docente a join public.trimestres t on t.gestion_id=a.gestion_id
   where a.id::text=split_part(split_part(parametros,'&',3),'=',2)
   and t.id::text=split_part(split_part(parametros,'&',4),'=',2)
   and a.docente_id=(select private.mi_docente()))
 );
create policy reportes_docente_update on public.reportes_guardados
 for update to authenticated using (propietario_id=(select auth.uid()) and (select private.rol())='DOCENTE')
 with check (
 propietario_id = (select auth.uid()) and (select private.rol()) = 'DOCENTE'
 and parametros ~ '^tipo=(calificaciones|asistencia)&vista=(materia|curso|estudiante)&asignacion=[0-9a-fA-F-]{36}&trimestre=[0-9a-fA-F-]{36}(&estudiante=[0-9a-fA-F-]{36})?$'
 and (parametros not like 'tipo=asistencia&vista=estudiante&%')
 and exists (select 1 from public.asignaciones_docente a join public.trimestres t on t.gestion_id=a.gestion_id
   where a.id::text=split_part(split_part(parametros,'&',3),'=',2)
   and t.id::text=split_part(split_part(parametros,'&',4),'=',2)
   and a.docente_id=(select private.mi_docente()))
 );
commit;
