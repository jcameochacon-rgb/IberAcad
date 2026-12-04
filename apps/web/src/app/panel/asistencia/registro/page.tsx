import { CrudHeading } from "@/components/crud-heading";
import { readAction } from "@/lib/workspace-navigation";
import { AcademicDelete } from "@/components/academic-delete";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import {
  canRecordAttendance,
  isAttendanceDate,
  isAttendanceId,
  todayInLaPaz,
} from "@/lib/attendance-validation";
import {
  loadAttendanceCourses,
  loadAttendanceSheet,
} from "@/lib/data/attendance";
import { loadPanel } from "@/lib/data/live";
import { displayDate } from "@/lib/data/model";
import { PanelShell } from "@/components/panel-shell";
import { AttendanceForm } from "@/components/attendance-form";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
export default async function AttendanceRegister({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { profile } = await requireProfile();
  const model = await loadPanel();
  if (!canRecordAttendance(profile.rol))
    return (
      <PanelShell model={model} current="asistencia">
        <Card className="p-6">
          <h1 className="text-2xl font-semibold">Acceso restringido</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Dirección y los docentes asignados registran asistencia. Tu cuenta
            puede consultar las marcas disponibles en Asistencia.
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/panel/asistencia">Ver asistencia</Link>
          </Button>
        </Card>
      </PanelShell>
    );
  const params = await searchParams;
  const mode = readAction(params.accion, "registrar");
  if (mode === "eliminar")
    return (
      <PanelShell model={model} current="asistencia">
        <CrudHeading module="asistencia" action="eliminar" />
        <AcademicDelete
          model={model}
          tipo="asistencia"
          selectedId={typeof params.id === "string" ? params.id : undefined}
        />
      </PanelShell>
    );
  const curso = typeof params.curso === "string" ? params.curso : "";
  const fecha =
    typeof params.fecha === "string" ? params.fecha : todayInLaPaz();
  const courses = await loadAttendanceCourses();
  const result =
    curso && isAttendanceId(curso) && isAttendanceDate(fecha)
      ? await loadAttendanceSheet(curso, fecha)
      : null;
  const selected = courses.find((c) => c.id === curso);
  const messages: Record<string, string> = {
    guardar: "Borrador guardado. Las marcas aún no están publicadas.",
    publicar:
      "Jornada publicada. La familia autorizada ya puede consultar sus marcas.",
    despublicar: "Jornada despublicada. Puedes corregir el borrador.",
  };
  return (
    <PanelShell model={model} current="asistencia">
      <CrudHeading module="asistencia" action={mode} />

<Link
  href={`/panel/asistencia/planilla?accion=${mode}`}
  className="mb-5 flex w-full items-center rounded-xl border border-sky-200 bg-sky-50 px-5 py-4 text-sm font-medium text-slate-800 transition hover:bg-sky-100"
>
  Modo tabla Excel · Abrir planilla mensual
</Link>

      <Card className="mb-6 p-5">
        <form
          action="/panel/asistencia/registro"
          method="get"
          className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_180px_auto]"
        >
          <input type="hidden" name="accion" value={mode} />
          <div className="min-w-0">
            <label
              htmlFor="attendance-course"
              className="mb-2 block text-sm font-medium"
            >
              Curso
            </label>
            <select
              id="attendance-course"
              name="curso"
              defaultValue={curso}
              required
              className="h-12 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">Selecciona un curso</option>
              {courses.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="attendance-date"
              className="mb-2 block text-sm font-medium"
            >
              Fecha
            </label>
            <Input
              id="attendance-date"
              name="fecha"
              type="date"
              defaultValue={isAttendanceDate(fecha) ? fecha : todayInLaPaz()}
              required
              max={todayInLaPaz()}
            />
          </div>
          <Button type="submit">Cargar lista</Button>
        </form>
        <p className="mt-3 text-xs leading-6 text-muted-foreground">
          {courses.length
            ? "Una jornada por curso y fecha, compartida por sus docentes asignados. Guarda tus cambios antes de cargar otra lista."
            : "No tienes cursos disponibles. Dirección o Secretaría debe registrar un curso y asignarlo al docente."}
        </p>
      </Card>
      {curso && (!isAttendanceId(curso) || !isAttendanceDate(fecha)) && (
        <p role="alert" className="mb-5 text-sm">
          Selecciona un curso y una fecha válidos.
        </p>
      )}
      {result?.error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/20 p-4 text-sm"
        >
          {result.error}
        </p>
      )}

{result?.sheet && (
  <>
    {/* JORNADA, MATERIAS, HORARIOS Y ESTADO */}
    <div className="mb-6 rounded-2xl border border-slate-200 bg-card p-6 shadow-sm">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.9fr_2fr_auto] lg:items-center">

        {/* INFORMACIÓN DE JORNADA */}
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Jornada de asistencia
          </p>

          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
            {selected?.label ||
              `${result.sheet.curso.grado_id}° ${result.sheet.curso.paralelo}`}
          </h2>

          <p className="mt-2 text-sm text-muted-foreground">
            {displayDate(fecha)}
          </p>
        </div>

        {/* MATERIAS Y HORARIOS */}
        <div className="border-t border-slate-100 pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Materias y horarios
          </p>

          {result.sheet.clasesError ? (
            <p className="text-sm text-red-600">
              {result.sheet.clasesError}
            </p>
          ) : result.sheet.clases?.length ? (
            <div className="flex flex-wrap gap-3">
              {result.sheet.clases.map((clase) => (
                <div
                  key={clase.id}
                  className="flex min-w-[220px] flex-1 items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {clase.materia}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes"][clase.dia_semana] || ""}
                      {" · "}Periodo {clase.periodo}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-blue-700">
                      {clase.hora_inicio || "--:--"} - {clase.hora_fin || "--:--"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Horario
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No hay materias ni horarios asignados.
            </p>
          )}
        </div>

        {/* ESTADO */}
        <div className="flex lg:justify-end">
          <span
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${
              result.sheet.jornada?.estado === "PUBLICADO"
                ? "bg-emerald-100 text-emerald-800"
                : result.sheet.jornada
                  ? "bg-amber-100 text-amber-800"
                  : "bg-slate-100 text-slate-700"
            }`}
          >
            {result.sheet.jornada?.estado === "PUBLICADO"
              ? "Publicada"
              : result.sheet.jornada
                ? "Borrador"
                : "Sin guardar"}
          </span>
        </div>

      </div>
    </div>

    {/* LISTA DE ESTUDIANTES */}
    <AttendanceForm
      key={`${curso}-${fecha}-${result.sheet.jornada?.updated_at || "nueva"}-${JSON.stringify(result.sheet.filas)}`}
      sheet={result.sheet}
      fecha={fecha}
      message={
        typeof params.resultado === "string"
          ? messages[params.resultado]
          : undefined
      }
    />
  </>
)}
    </PanelShell>
  );
}
