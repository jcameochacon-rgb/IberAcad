-- Solo datos ficticios para pruebas locales. No instalar en producción.
do $$
declare g uuid; c uuid; d uuid; a uuid; t uuid; p uuid; st uuid; m uuid; per uuid; n integer;
begin
 select id into g from public.gestiones where anio=2026;
 select id into t from public.trimestres where gestion_id=g and numero=1;
 select id into d from public.docentes limit 1;
 insert into public.cursos(gestion_id,grado_id,paralelo) values(g,3,'A') returning id into c;
 insert into public.asignaciones_docente(gestion_id,curso_id,docente_id,asignatura_id) select g,c,d,id from public.asignaturas where nombre='Matemática' returning id into a;
 for n in 1..12 loop
 insert into public.personas(nombres,apellido_paterno,apellido_materno,ci) values('Estudiante '||n,chr(64+n)||'pellido','Prueba','QA-'||n) returning id into p;
 insert into public.estudiantes(persona_id,rude) values(p,'QA-RUDE-'||n) returning id into st;
 insert into public.matriculas(estudiante_id,curso_id,gestion_id,fecha_ingreso) values(st,c,g,'2026-02-01') returning id into m;
 end loop;
 for n in 1..12 loop
 insert into public.personas(nombres,apellido_paterno,ci) values('Docente '||n,'Apellido '||n,'DOCQA-'||n) returning id into p;
 insert into public.docentes(persona_id,activo) values(p,n<>12);
 end loop;
 update public.periodos set hora_inicio='14:00',hora_fin='14:40' where gestion_id=g and numero=1 returning id into per;
 insert into public.horarios(curso_id,gestion_id,asignacion_docente_id,docente_id,dia_semana,periodo_id) values(c,g,a,d,1,per);
end $$;
