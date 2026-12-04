
begin;

create or replace function public.consultar_asistencia_curso(
  p_curso uuid,
  p_fecha date
)
returns jsonb
language plpgsql
security invoker
set search_path=''
as $$
declare
  c record;
  j public.jornadas_asistencia;
  v_filas jsonb;
  v_bloqueo text;
  v_clases jsonb;
  v_docente_id uuid;
begin

  if not (
    private.director()
    or private.docente_curso(p_curso)
  ) then
    raise exception 'Tu cuenta no puede registrar asistencia en este curso'
      using errcode='42501';
  end if;

  if p_fecha is null then
    raise exception 'Selecciona una fecha válida'
      using errcode='23514';
  end if;

  -- Identificar al docente que inició sesión.
  if not coalesce(private.director(), false) then
    select d.id
    into v_docente_id
    from public.perfiles pf
    join public.docentes d
      on d.persona_id = pf.persona_id
    where pf.id = auth.uid()
      and pf.activo
      and d.activo
    limit 1;

    if v_docente_id is null then
      raise exception 'No se encontró una ficha activa de docente para tu cuenta'
        using errcode='42501';
    end if;
  end if;

  select x.*, g.anio, g.activo gestion_activa
  into c
  from public.cursos x
  join public.gestiones g on g.id=x.gestion_id
  where x.id=p_curso;

  if not found then
    raise exception 'El curso ya no está disponible'
      using errcode='23514';
  end if;

  -- Consultar únicamente las clases del docente en la fecha seleccionada.
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', h.id,
        'materia', s.nombre,
        'dia_semana', h.dia_semana,
        'periodo', pe.numero,
        'hora_inicio', to_char(pe.hora_inicio, 'HH24:MI'),
        'hora_fin', to_char(pe.hora_fin, 'HH24:MI')
      )
      order by pe.numero
    ),
    '[]'::jsonb
  )
  into v_clases
  from public.horarios h
  join public.asignaciones_docente ad
    on ad.id=h.asignacion_docente_id
    and ad.curso_id=h.curso_id
    and ad.docente_id=h.docente_id
  join public.docentes d
    on d.id=h.docente_id
    and d.activo
  join public.asignaturas s
    on s.id=ad.asignatura_id
    and s.activo
  join public.periodos pe
    on pe.id=h.periodo_id
  where h.curso_id=p_curso
    and h.dia_semana=extract(isodow from p_fecha)::integer
    and ad.activo
    and (
      coalesce(private.director(), false)
      or h.docente_id=v_docente_id
    );

  select *
  into j
  from public.jornadas_asistencia
  where curso_id=p_curso
    and fecha=p_fecha;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'matricula_id',m.id,
        'matricula_version',m.updated_at,
        'nombre',concat_ws(
          ' ',
          nullif(p.apellido_paterno,''),
          nullif(p.apellido_materno,''),
          p.nombres
        ),
        'estado',a.estado,
        'observacion',coalesce(a.observacion,''),
        'asistencia_version',a.updated_at
      )
      order by p.apellido_paterno,p.apellido_materno,p.nombres,m.id
    ),
    '[]'::jsonb
  )
  into v_filas
  from public.matriculas m
  join public.estudiantes e on e.id=m.estudiante_id
  join public.personas p on p.id=e.persona_id
  left join public.asistencias a
    on a.matricula_id=m.id
    and a.jornada_id=j.id
  where m.curso_id=p_curso
    and p_fecha between m.fecha_ingreso
    and coalesce(m.fecha_salida,p_fecha);

  v_bloqueo:=case
    when not c.activo or not c.gestion_activa
      then 'El curso o su gestión están inactivos. Solo puedes consultar.'
    when extract(year from p_fecha)<>c.anio
      then 'La fecha debe pertenecer a la gestión del curso.'
    when p_fecha>(current_timestamp at time zone 'America/La_Paz')::date
      then 'No se puede registrar asistencia de una fecha futura.'
    when not exists(
      select 1
      from public.trimestres t
      where t.gestion_id=c.gestion_id
        and t.estado='ABIERTO'
        and p_fecha between t.fecha_inicio and t.fecha_fin
    )
      then 'La fecha necesita un trimestre abierto con fechas configuradas por Dirección.'
    when jsonb_array_length(v_filas)=0
      then 'No hay estudiantes con matrícula vigente en esta fecha.'
    when jsonb_array_length(v_filas)>500
      then 'El curso supera el límite de 500 matrículas de esta vista. Solo puedes consultar.'
    else null
  end;

  return jsonb_build_object(
    'curso',jsonb_build_object(
      'id',c.id,
      'gestion_id',c.gestion_id,
      'grado_id',c.grado_id,
      'paralelo',c.paralelo,
      'anio',c.anio
    ),
    'jornada',case when j.id is null then null else to_jsonb(j) end,
    'filas',v_filas,
    'clases',v_clases,
    'bloqueo',v_bloqueo
  );

end $$;

revoke all on function
  public.consultar_asistencia_curso(uuid,date)
from public,anon;

grant execute on function
  public.consultar_asistencia_curso(uuid,date)
to authenticated;

notify pgrst,'reload schema';

commit;
