-- Ejecutar después de las actualizaciones 16 y 17. No elimina ni altera las notas históricas.
begin;
create or replace function public.inicializar_ser_planilla(p_asignacion uuid,p_trimestre uuid) returns integer
language plpgsql security invoker set search_path='' as $$
declare nombre_criterio text; n integer:=0;
begin
 perform private.bloquear_evaluacion(p_asignacion,p_trimestre);
 foreach nombre_criterio in array array['Asiste puntualmente a clases','Demuestra responsabilidad en sus tareas','Demuestra respeto en aula'] loop
  if not exists(select 1 from public.criterios_evaluacion c where c.asignacion_docente_id=p_asignacion and c.trimestre_id=p_trimestre and c.dimension::text='SER' and c.nombre=nombre_criterio) then
   perform public.agregar_columna_planilla(p_asignacion,p_trimestre,'SER',nombre_criterio);
   n:=n+1;
  end if;
 end loop;
 return n;
end $$;
revoke all on function public.inicializar_ser_planilla(uuid,uuid) from public,anon;
grant execute on function public.inicializar_ser_planilla(uuid,uuid) to authenticated;
commit;
