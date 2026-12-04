/** Fase 6: calificaciones, actividades, permisos, cálculo y conflictos. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
let passed = 0;
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const scalar = async (sql, args = []) => (await db.query(sql, args)).rows[0];
const check = async (name, fn) => {
  await fn();
  console.log(`OK calificaciones ${++passed}: ${name}`);
};
async function role(n, fn, pgRole = "authenticated") {
  await db.exec(`set role ${pgRole}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    n ? uid(n) : "",
  ]);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub','',false)");
  }
}
async function rejects(fn, pattern) {
  await db.exec("begin");
  let error;
  try {
    await fn();
  } catch (e) {
    error = e;
  } finally {
    await db.exec("rollback");
  }
  assert.ok(error, "Debía rechazarse");
  if (pattern) assert.match(error.message, pattern);
}
const row = async (table, id) =>
  (
    await scalar(`select to_jsonb(x) r from public.${table} x where id=$1`, [
      id,
    ])
  ).r;

const course = uid(301),
  otherCourse = uid(302);
let g, term, assignment;
const read = async (m = uid(401), a = assignment) =>
  (
    await scalar(
      "select public.consultar_registro_calificaciones($1,$2,$3) r",
      [a, term, m],
    )
  ).r;
const criterion = async (d, name = d, order = 1, k = null, remove = false) =>
  (
    await scalar(
      "select public.gestionar_criterio_calificacion($1,$2,$3,$4,$5,$6,$7,$8) id",
      [
        assignment,
        term,
        k?.id || null,
        k?.updated_at || null,
        d,
        name,
        order,
        remove,
      ],
    )
  ).id;
const save = async (
  s,
  {
    notes = s.criterios.map((k) => ({
      criterio_id: k.id,
      puntaje: s.notas.find((n) => n.criterio_id === k.id)?.puntaje ?? null,
    })),
    auto = s.calificacion?.autoevaluacion ?? null,
    extra = s.calificacion?.puntos_extra ?? 0,
    motivo = s.calificacion?.motivo_extra || "",
    action = "guardar",
  } = {},
) =>
  (
    await scalar(
      "select public.guardar_calificacion_estudiante($1,$2,$3,$4,$5,$6,$7,$8,$9) id",
      [
        s.asignacion.id,
        term,
        s.matricula.id,
        s.version,
        notes,
        auto,
        extra,
        motivo,
        action,
      ],
    )
  ).id;
try {
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir)
    .filter((f) => f.endsWith(".sql") && !f.includes("planillas_institucionales") && !f.includes("historial_puntos_extra"))
    .sort())
    await db.exec(readFileSync(new URL(f, dir), "utf8"));
  for (let n = 1; n <= 9; n++) {
    await db.query("insert into auth.users(id) values($1)", [uid(n)]);
    await db.query(
      "insert into public.personas(id,nombres,apellido_paterno) values($1,$2,'Prueba')",
      [uid(100 + n), `Persona ${n}`],
    );
  }
  const roles = [
    "DIRECTOR",
    "SECRETARIA",
    "DOCENTE",
    "DOCENTE",
    "PADRE",
    "ESTUDIANTE",
    "DOCENTE",
  ];

  await db.query(
    "insert into public.docentes(id,persona_id) values($1,$2),($3,$4),($5,$6)",
    [uid(203), uid(103), uid(204), uid(104), uid(207), uid(107)],
  );
  await db.query("insert into public.tutores(id,persona_id) values($1,$2)", [
    uid(205),
    uid(105),
  ]);
  await db.query(
    "insert into public.estudiantes(id,persona_id) values($1,$2),($3,$4),($5,$6)",
    [uid(206), uid(106), uid(209), uid(109), uid(208), uid(108)],
  );
  for (let n = 1; n <= 7; n++)
    await db.query(
      "insert into public.perfiles(id,persona_id,rol,activo) values($1,$2,$3,$4)",
      [uid(n), uid(100 + n), roles[n - 1], n !== 7],
    );
  await db.query(
    "insert into public.estudiante_tutor(estudiante_id,tutor_id,parentesco) values($1,$2,'Tutor ficticio')",
    [uid(206), uid(205)],
  );
  g = (await scalar("select id from public.gestiones where anio=2026")).id;
  term = (
    await scalar(
      "select id from public.trimestres where gestion_id=$1 and numero=1",
      [g],
    )
  ).id;
  await db.query(
    "update public.trimestres set fecha_inicio='2026-01-01',fecha_fin='2026-04-30',estado='ABIERTO' where id=$1",
    [term],
  );
  await db.query(
    "insert into public.cursos(id,gestion_id,grado_id,paralelo) values($1,$3,1,'A'),($2,$3,1,'B')",
    [course, otherCourse, g],
  );
  const subject = (
    await scalar("select id from public.asignaturas order by nombre limit 1")
  ).id;
  await db.query(
    "insert into public.asignaciones_docente(docente_id,curso_id,gestion_id,asignatura_id) values($1,$2,$3,$4),($5,$6,$3,$4)",
    [uid(203), course, g, subject, uid(204), otherCourse],
  );
  await db.query(
    "insert into public.matriculas(id,estudiante_id,curso_id,gestion_id,fecha_ingreso,fecha_salida,estado) values($1,$2,$3,$4,'2026-01-01',null,'ACTIVA'),($5,$6,$3,$4,'2026-03-01','2026-03-31','RETIRADA'),($7,$8,$9,$4,'2026-01-01',null,'ACTIVA')",
    [
      uid(401),
      uid(206),
      course,
      g,
      uid(402),
      uid(209),
      uid(403),
      uid(208),
      otherCourse,
    ],
  );

  assignment = (
    await scalar(
      "select id from public.asignaciones_docente where curso_id=$1",
      [course],
    )
  ).id;
 await db.exec(readFileSync(new URL('../migrations/202611280001_planilla_docentes.sql',import.meta.url),'utf8'));
 await db.exec(readFileSync(new URL('../migrations/202611280002_planilla_rendimiento.sql',import.meta.url),'utf8'));
 const workbook=async()=> (await scalar('select public.consultar_planilla($1,$2) r',[assignment,term])).r;
 const submit=async(rows,mode='registrar',reason='Prueba de corrección')=>(await scalar('select public.guardar_planilla($1,$2,$3,$4,$5) n',[assignment,term,mode,JSON.stringify(rows),reason])).n;
 const filled=r=>({id:r.id,version:r.version,ser:'8',saber:'40',hacer:'35',auto:'5'});
 await check('RLS: docente propio, otro docente denegado, padre solo hijo',async()=>{
  await role(3,async()=>assert.equal((await workbook()).rows.length,2));
  await role(4,()=>rejects(workbook,/autorizados/));
  await role(5,async()=>{const w=await workbook();assert.equal(w.rows.length,1);assert.equal(w.rows[0].version,null);assert.equal(w.rows[0].gradeId,null);await rejects(()=>submit([]),/no puede/)});
  await role(6,async()=>assert.equal((await workbook()).rows.length,1));
 });
 await check('versión por lote compatible con registro individual y cambios de actividades',()=>role(3,async()=>{
  for(const r of (await workbook()).rows) assert.equal(r.version,(await read(r.id)).version);
  const before=(await workbook()).rows[0].version;
  await criterion('SER','Actividad inicial');
  assert.notEqual((await workbook()).rows[0].version,before);
  for(const r of (await workbook()).rows) assert.equal(r.version,(await read(r.id)).version);
  const s=await read();await criterion('SER','Actividad inicial',1,s.criterios[0],true);
 }));
 await check('contexto informa estado del docente solo a administración',async()=>{
  await role(1,async()=>{const c=(await scalar('select public.consultar_planilla_contexto() r')).r;assert.equal(c.assignments.find(a=>a.id===assignment).teacherActive,true)});
  await role(3,async()=>{const c=(await scalar('select public.consultar_planilla_contexto() r')).r;assert.ok(c.assignments.every(a=>a.teacherActive===null))});
 });
 await check('no acceso anónimo y funciones invoker',async()=>{
  const funcs=(await db.query("select proname,prosecdef,has_function_privilege('anon',oid,'execute') anon from pg_proc where proname in ('consultar_planilla','guardar_planilla','consultar_docentes_filtros','consultar_planilla_contexto')")).rows;
  assert.equal(funcs.length,4);assert.ok(funcs.every(f=>!f.prosecdef&&!f.anon));
 });
 await check('dos estudiantes publicados en una transacción y total correcto',()=>role(3,async()=>{
  const w=await workbook();assert.equal(await submit(w.rows.map(filled)),2);
  const after=await workbook();assert.ok(after.rows.every(r=>r.total===88&&r.status==='PUBLICADO'));
 }));
 await check('familia consulta publicación sin acceso al resto',()=>role(5,async()=>{const w=await workbook();assert.equal(w.rows.length,1);assert.equal(w.rows[0].total,88);assert.equal(w.editable,false)}));
 await check('registrar no sobrescribe notas',()=>role(3,async()=>{await rejects(async()=>submit((await workbook()).rows.map(filled)),/ya tiene/)}));
 await check('corrección publicada requiere motivo y conserva extras',async()=>{
  await role(3,async()=>{let w=await workbook();await rejects(()=>submit([filled(w.rows[0])],'editar',''),/motivo/);const f={...filled(w.rows[0]),saber:'45'};assert.equal(await submit([f],'editar'),1);assert.equal((await workbook()).rows[0].total,93)});
  assert.ok(Number((await scalar("select count(*) n from public.auditoria where nuevo->>'motivo'='Prueba de corrección'")).n)>0);
 });
 await check('conflicto o puntaje inválido revierte el lote completo',()=>role(3,async()=>{
  const w=await workbook(),rows=w.rows.map(filled);rows[0].saber='20';rows[1].version='invalid';await rejects(()=>submit(rows,'editar'),/Otra persona/);assert.equal((await workbook()).rows[0].total,93);
  rows[1].version=w.rows[1].version;rows[1].ser='11';await rejects(()=>submit(rows,'editar'),/rangos/);assert.equal((await workbook()).rows[0].total,93);
 }));
 await check('conserva notas de actividades al aplicar cierre de dimensiones',()=>role(3,async()=>{
  for(const r of (await workbook()).rows){const s=await read(r.id);await save(s,{action:'despublicar'})}
  for(const d of ['SER','SABER','HACER'])await criterion(d);
  const s=await read();await save(s,{notes:s.criterios.map(k=>({criterio_id:k.id,puntaje:2})),auto:1,extra:20,motivo:'Participación'});
  assert.equal((await read()).captura_planilla,false);
  const before=Number((await scalar('select count(*) n from public.notas_criterios')).n);
  const w=await workbook();await submit([{...filled(w.rows[0]),ser:'10',saber:'45',hacer:'40',auto:'5'}],'editar');
  assert.equal((await workbook()).rows[0].total,100);assert.equal((await workbook()).rows[0].extra,20);assert.equal(Number((await scalar('select count(*) n from public.notas_criterios')).n),before);
 }));
 await check('consulta docentes restringida a administración y estado no editable por ficha',async()=>{
  await role(3,()=>rejects(()=>scalar('select public.consultar_docentes_filtros()'),/restringido/));
  await role(1,async()=>{const d=(await scalar('select public.consultar_docentes_filtros() r')).r;assert.equal(d.teachers.length,3);
   const teacher=await row('docentes',uid(203)),person=await row('personas',uid(103));
   await scalar('select public.guardar_docente_academico($1,null,$2,$3,false,$4,$5)',[teacher.id,JSON.stringify(person),'Especialidad',teacher.updated_at,person.updated_at]);assert.equal((await row('docentes',uid(203))).activo,true);
  });
 });
 await check('trimestre cerrado bloquea guardado y sigue disponible para consulta',async()=>{
  const w=await role(3,workbook);await db.query("update public.trimestres set estado='CERRADO' where id=$1",[term]);
  await role(3,async()=>{assert.equal((await workbook()).locked,true);await rejects(()=>submit(w.rows.map(filled),'editar'),/trimestre abierto/)});
 });
 // Regresión: base con seis periodos ya configurados y un horario asignado.
 await db.query("update public.periodos set hora_inicio=time '14:00'+(numero-1)*interval '40 minutes',hora_fin=time '14:00'+numero*interval '40 minutes' where gestion_id=$1",[g]);
 const periodBefore=(await db.query('select id,numero from public.periodos where gestion_id=$1 order by numero',[g])).rows;
 await db.query('insert into public.horarios(id,curso_id,gestion_id,asignacion_docente_id,docente_id,dia_semana,periodo_id) values($1,$2,$3,$4,$5,1,$6)',[uid(990),course,g,assignment,uid(203),periodBefore[3].id]);
 const scheduleBefore=await row('horarios',uid(990));
 await db.exec(readFileSync(new URL('../16_planillas_institucionales.sql',import.meta.url),'utf8'));
 await check('migración de periodos configurados conserva UUID, horarios y validador',async()=>{
  const periods=(await db.query('select id,numero,hora_inicio,hora_fin from public.periodos where gestion_id=$1 order by numero',[g])).rows;
  assert.deepEqual(periods.map(({id,numero})=>({id,numero})),periodBefore);
  assert.deepEqual(periods.map(p=>[p.hora_inicio,p.hora_fin]),[['14:00:00','14:40:00'],['14:40:00','15:20:00'],['15:20:00','16:00:00'],['16:05:00','16:45:00'],['16:45:00','17:25:00'],['17:25:00','18:05:00']]);
  assert.deepEqual(await row('horarios',uid(990)),scheduleBefore);
  assert.equal((await scalar("select tgenabled from pg_trigger where tgrelid='public.periodos'::regclass and tgname='b_validar'")).tgenabled,'O');
  await rejects(()=>db.query("update public.periodos set hora_inicio='16:00',hora_fin='16:40' where gestion_id=$1 and numero=5",[g]),/Periodos superpuestos/);
 });

 await check('gracia de siete días inclusiva y cierre al octavo',async()=>{
 const result=await scalar("select private.plazo_notas(jsonb_populate_record(null::public.trimestres,jsonb_build_object('estado','ABIERTO','fecha_inicio',(now() at time zone 'America/La_Paz')::date-100,'fecha_fin',(now() at time zone 'America/La_Paz')::date-7,'dias_gracia',7))) abierto, private.plazo_notas(jsonb_populate_record(null::public.trimestres,jsonb_build_object('estado','ABIERTO','fecha_inicio',(now() at time zone 'America/La_Paz')::date-100,'fecha_fin',(now() at time zone 'America/La_Paz')::date-8,'dias_gracia',7))) cerrado");assert.equal(result.abierto,true);assert.equal(result.cerrado,false);
 });
 await check('vencimiento efectivo y reapertura solo por administrador',async()=>{
  await db.query("update public.trimestres set estado='ABIERTO' where id=$1",[term]);
  await role(3,async()=>{assert.equal((await workbook()).locked,true);await rejects(()=>criterion('SER','Fuera de plazo'),/abierto/)});
  await role(2,()=>rejects(()=>scalar("select public.configurar_plazo_notas($1,7,now()+interval '1 day','Prueba de emergencia')",[term]),/Administrador/));
  await role(1,()=>scalar("select public.configurar_plazo_notas($1,7,now()+interval '1 day','Prueba de emergencia')",[term]));
  await role(3,async()=>assert.equal((await workbook()).locked,false));
 });
 await check('catálogos fijos y horarios completos al crear gestión',async()=>{
  await role(1,()=>rejects(()=>scalar("update public.asignaturas set nombre='Cambio' where id=(select id from public.asignaturas limit 1)"),/fijo/));
  await role(1,()=>rejects(()=>scalar("update public.periodos set hora_inicio='13:00' where numero=1"),/fijo/));
  await role(1,()=>scalar("insert into public.gestiones(anio) values(2030)"));
  const periods=(await db.query("select numero,hora_inicio,hora_fin from public.periodos where gestion_id=(select id from public.gestiones where anio=2030) order by numero")).rows;
  assert.equal(periods.length,6);assert.equal(periods[3].hora_inicio,'16:05:00');assert.equal(periods[5].hora_fin,'18:05:00');
 });
 await check('desactivación no se repite y reactivación recupera acceso',async()=>{
  await role(1,()=>scalar('select public.desactivar_docente($1)',[uid(204)]));
  await role(1,()=>rejects(()=>scalar('select public.desactivar_docente($1)',[uid(204)]),/inactivo/));
  await role(1,()=>scalar('select public.reactivar_docente($1)',[uid(204)]));assert.equal((await row('perfiles',uid(4))).activo,true);
  await role(3,()=>rejects(()=>scalar('select public.reactivar_docente($1)',[uid(204)]),/permiso/));
 });
 await check('actividades por columna, publicación y versión por estudiante',()=>role(3,async()=>{
  await scalar("select public.agregar_columna_planilla($1,$2,'SER','Convivencia')",[assignment,term]);
  let w=await workbook();assert.equal(w.criteria.length,4);assert.ok(w.rows.every(r=>r.status!=='PUBLICADO'));assert.ok(w.rows.every(r=>Array.isArray(r.notes)));
  const r=w.rows[0],s=await read(r.id);assert.equal(r.version,s.version);
  const f={id:r.id,version:r.version,notes:w.criteria.map(k=>({criterio_id:k.id,puntaje:k.puntaje_maximo})),auto:5,extra:0,reason:''};
  const n=await scalar('select public.guardar_actividades_planilla($1,$2,$3,$4,$5) n',[assignment,term,'editar',JSON.stringify([f]),'Corrección de actividades']);assert.equal(n.n,1);
  w=await workbook();assert.equal(w.rows[0].source,'ACTIVIDADES');assert.equal(w.rows[0].total,100);assert.equal(w.rows[0].status,'PUBLICADO');
  await rejects(()=>scalar('select public.guardar_actividades_planilla($1,$2,$3,$4,$5)',[assignment,term,'editar',JSON.stringify([f]),'Corrección de actividades']),/Otra persona/);
 }));
 await db.exec(readFileSync(new URL('../17_historial_puntos_extra.sql',import.meta.url),'utf8'));
 let historyGrade;
 await check('puntos extra normales se guardan, validan y limitan el total a 100',()=>role(3,async()=>{
  const r=(await workbook()).rows[0]; historyGrade=r.gradeId;
  const f={...filled(r),ser:'10',saber:'45',hacer:'40',auto:'5',extra:'8',extraReason:'Participación'};
  await rejects(()=>submit([{...f,extraReason:''}],'editar'),/puntos extra/);
  const result=await scalar('select public.guardar_planilla_con_extra($1,$2,$3,$4,$5) n',[assignment,term,'editar',JSON.stringify([f]),'Corrección de prueba']);assert.equal(result.n,1);
  const saved=(await workbook()).rows[0];assert.equal(saved.extra,8);assert.equal(saved.reason,'Participación');assert.equal(saved.total,100);
 }));
 await check('historial usa auditoría real y restringe lectura a personal autorizado',async()=>{
  const getHistory=async()=> (await scalar('select public.consultar_historial_nota($1) r',[historyGrade])).r;
  for(const n of [1,2,3])await role(n,async()=>{const events=await getHistory();assert.ok(events.some(e=>e.actor.includes('Persona 3')&&e.detail?.includes('Puntos extra')));assert.ok(events.some(e=>e.title==='Publicado'));assert.ok(events.every(e=>e.fecha));});
  for(const n of [4,5,6])await role(n,()=>rejects(getHistory,/restringido/));
 });
 await check('planilla mensual conserva asistencia y limita familias a sus hijos',async()=>{
  const month=async()=> (await scalar('select public.consultar_planilla_mensual($1,$2) r',[course,'2026-03-01'])).r;
  await role(3,async()=>{let m=await month();assert.equal(m.rows.length,2);const days=[{date:'2026-03-02',marks:Object.fromEntries(m.rows.map(r=>[r.id,'A']))}];assert.equal((await scalar('select public.guardar_planilla_mensual($1,$2,$3,$4) n',[course,'2026-03-01',m.version,JSON.stringify(days)])).n,1);m=await month();assert.equal(m.marks.length,2);await rejects(()=>scalar('select public.guardar_planilla_mensual($1,$2,$3,$4)',[course,'2026-03-01','stale',JSON.stringify(days)]),/cambió/);});
  await role(5,async()=>{const m=await month();assert.equal(m.rows.length,1);assert.equal(m.marks.length,1);assert.equal(m.editable,false)});
 });
 await check('reapertura caducada bloquea también llamadas antiguas',async()=>{
  await db.query("update public.trimestres set reapertura_hasta=now()-interval '1 second' where id=$1",[term]);
  await role(3,async()=>{assert.equal((await workbook()).locked,true);await rejects(()=>submit(([]),'registrar'),/abierto/);await rejects(()=>scalar("update public.notas_criterios set puntaje=1 where criterio_id=(select id from public.criterios_evaluacion limit 1)"),/abierto|cerrad/);});
 });

 console.log(`RESULTADO planilla: ${passed} pruebas correctas.`);
} catch(error){ console.error('FALLO planilla:',error.message,error.where||'');process.exitCode=1; } finally {await db.close()}
