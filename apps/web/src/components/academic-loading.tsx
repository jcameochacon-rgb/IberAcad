import { Brand } from "./brand";
import { LoaderCircle, ShieldCheck } from "lucide-react";

export function AcademicLoadingCard({ publication }: { publication?: { mode: string; count: number } }) {
  const title = publication
    ? publication.mode === "editar" ? "Actualizando y publicando calificaciones" : "Registrando y publicando calificaciones"
    : "Preparando tu información";
  return (
    <div className="academic-loading-card" role="status" aria-live="polite" aria-busy="true">
      <Brand />
      <div className="academic-loading-orbit" aria-hidden="true">
        <LoaderCircle size={36} className="animate-spin motion-reduce:animate-none" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-blue-600">
        {publication ? "Guardando cambios" : "Tu espacio académico"}
      </p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
      <p className="mt-3 text-sm leading-6 text-slate-500">
        {publication ? `Estamos procesando las calificaciones de ${publication.count} ${publication.count === 1 ? "estudiante" : "estudiantes"}.` : "Estamos cargando la página solicitada."}
        <br />
        {publication ? "No cierres ni recargues esta página." : "Un momento, por favor."}
      </p>
      <div className="academic-loading-track" aria-hidden="true"><span /></div>
      <p className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500">
        <ShieldCheck size={15} /> Acceso seguro según tu perfil
      </p>
    </div>
  );
}
export function AcademicLoading({ initial = false }: { initial?: boolean }) {
  return (
    <div className="academic-loading" data-initial={initial ? "true" : undefined} aria-busy="true">
      <AcademicLoadingCard />
    </div>
  );
}
