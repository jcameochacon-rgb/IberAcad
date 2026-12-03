"use client";
import Link from "next/link";
import { StyledSelect } from "@/components/ui/styled-select";
import { successAction, isSuccessfulOperation } from "./system-feedback";
import { useActionState, useMemo, useState } from "react";
import { Pencil, Search } from "lucide-react";

export type UserRow = {
  id: string;
  name: string;
  ci: string;
  email: string;
  rol: string;
  roleLabel: string;
  active: boolean;
  self: boolean;
};

const PAGE = 10;
const field =
  "h-12 w-full rounded-lg border border-input bg-background px-3 text-sm";

/** Buscador con filtros y tabla: un clic en Editar abre la ficha completa. */
export function UserSearchTable({
  rows,
  roles,
  base,
  showEmail,
}: {
  rows: UserRow[];
  roles: { value: string; label: string }[];
  base: string;
  showEmail: boolean;
}) {
  const [q, setQ] = useState(""),
    [role, setRole] = useState(""),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(0);
  const visible = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("es");
    return rows.filter(
      (r) =>
        (!role || r.rol === role) &&
        (!status || (status === "activo") === r.active) &&
        (!needle ||
          `${r.name} ${r.ci} ${r.email}`
            .toLocaleLowerCase("es")
            .includes(needle)),
    );
  }, [rows, q, role, status]);
  const pages = Math.max(1, Math.ceil(visible.length / PAGE)),
    current = Math.min(page, pages - 1);
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(0);
  };
  return (
    <div className="space-y-4">
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="grid items-end gap-3 rounded-2xl border bg-white p-5 md:grid-cols-[minmax(0,1fr)_12rem_12rem_auto]"
      >
        <div>
          <label htmlFor="user-q" className="mb-2 block text-sm font-medium">
            Buscar por nombre, CI{showEmail ? " o correo" : ""}
          </label>
          <input
            id="user-q"
            className={field}
            placeholder="Ej.: María Quispe"
            value={q}
            onChange={(e) => reset(setQ)(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="user-role" className="mb-2 block text-sm font-medium">
            Rol
          </label>
          <StyledSelect
            id="user-role"
            className={field}
            value={role}
            onChange={(e) => reset(setRole)(e.target.value)}
          >
            <option value="">Todos</option>
            {roles.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </StyledSelect>
        </div>
        <div>
          <label
            htmlFor="user-status"
            className="mb-2 block text-sm font-medium"
          >
            Estado
          </label>
          <StyledSelect
            id="user-status"
            className={field}
            value={status}
            onChange={(e) => reset(setStatus)(e.target.value)}
          >
            <option value="">Todos</option>
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
          </StyledSelect>
        </div>
        <button className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground">
          <Search size={17} aria-hidden /> Buscar
        </button>
      </form>
      <p className="text-sm text-slate-500" aria-live="polite">
        {visible.length} {visible.length === 1 ? "usuario" : "usuarios"}
      </p>
      <div className="overflow-hidden rounded-2xl border bg-white">
        {visible.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Usuario</th>
                  <th className="px-5 py-3">Rol</th>
                  <th className="px-5 py-3">Estado</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visible.slice(current * PAGE, current * PAGE + PAGE).map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="px-5 py-4">
                      <p className="font-semibold uppercase">{r.name}</p>
                      <p className="text-xs text-slate-500">
                        {[r.email, r.ci && `CI ${r.ci}`]
                          .filter(Boolean)
                          .join(" · ") || "Sin correo ni CI"}
                      </p>
                    </td>
                    <td className="px-5 py-4">{r.roleLabel}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${r.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
                      >
                        {r.active ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {r.self ? (
                        <span className="text-xs text-slate-500">
                          Tu cuenta
                        </span>
                      ) : (
                        <Link
                          className="crud-row-action gap-2"
                          href={`${base}${base.includes("?") ? "&" : "?"}accion=editar&id=${encodeURIComponent(r.id)}`}
                        >
                          <Pencil size={14} aria-hidden /> Editar
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="crud-empty">No hay usuarios que coincidan.</p>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t p-4 text-sm text-slate-500">
            <span>
              Página {current + 1} de {pages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                className="crud-row-action disabled:opacity-40"
                disabled={!current}
                onClick={() => setPage(current - 1)}
              >
                Anterior
              </button>
              <button
                type="button"
                className="crud-row-action disabled:opacity-40"
                disabled={current + 1 >= pages}
                onClick={() => setPage(current + 1)}
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export type EditFicha =
  | { kind: "ESTUDIANTE"; version: string; rude: string; genero: string; fecha: string }
  | { kind: "DOCENTE"; version: string; especialidad: string }
  | { kind: "PADRE"; version: string }
  | null;

/** Todos los datos de la cuenta en una sola pantalla y un solo botón. */
export function UserEditForm({
  action,
  id,
  rol,
  active,
  person,
  ficha,
  email,
  canEditEmail,
  roles,
  maxDate,
}: {
  action: (state: string, form: FormData) => Promise<string>;
  id: string;
  rol: string;
  active: boolean;
  person: {
    version: string;
    nombres: string;
    apellido_paterno: string;
    apellido_materno: string;
    ci: string;
    telefono: string;
    direccion: string;
  };
  ficha: EditFicha;
  email: string;
  canEditEmail: boolean;
  roles: { value: string; label: string }[];
  maxDate: string;
}) {
  const [message, submit, pending] = useActionState(async (previous: string, form: FormData) => { const result = await action(previous, form); if (isSuccessfulOperation(result)) successAction(result); return result; }, "");
  const saved = isSuccessfulOperation(message);
  return (
    <form action={submit} className="operation-form space-y-0">
      <input type="hidden" name="op" value="update_all" />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="persona_version" value={person.version} />
      <input type="hidden" name="ficha_version" value={ficha?.version ?? ""} />
      <input type="hidden" name="email_actual" value={email} />
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-base font-semibold">
          Datos personales
        </legend>
        <Field label="Nombres" className="sm:col-span-2">
          <input
            required
            name="nombres"
            maxLength={120}
            defaultValue={person.nombres}
          />
        </Field>
        <Field label="Apellido paterno">
          <input
            name="apellido_paterno"
            maxLength={120}
            defaultValue={person.apellido_paterno}
          />
        </Field>
        <Field label="Apellido materno">
          <input
            name="apellido_materno"
            maxLength={120}
            defaultValue={person.apellido_materno}
          />
        </Field>
        <Field label="CI">
          <input name="ci" maxLength={40} defaultValue={person.ci} />
        </Field>
        <Field label="Teléfono">
          <input
            name="telefono"
            maxLength={40}
            defaultValue={person.telefono}
          />
        </Field>
        <Field label="Dirección" className="sm:col-span-2">
          <textarea
            name="direccion"
            rows={2}
            maxLength={500}
            defaultValue={person.direccion}
          />
        </Field>
        {ficha?.kind === "ESTUDIANTE" && (
          <>
            <Field label="RUDE">
              <input name="rude" maxLength={40} defaultValue={ficha.rude} />
            </Field>
            <Field label="Género">
              <StyledSelect name="genero" defaultValue={ficha.genero}>
                <option value="">Sin especificar</option>
                <option value="M">Masculino</option>
                <option value="F">Femenino</option>
                <option value="NO_ESPECIFICADO">Prefiere no indicar</option>
              </StyledSelect>
            </Field>
            <Field label="Fecha de nacimiento">
              <input
                type="date"
                name="fecha_nacimiento"
                min="1900-01-01"
                max={maxDate}
                defaultValue={ficha.fecha}
              />
            </Field>
          </>
        )}
        {ficha?.kind === "DOCENTE" && (
          <Field label="Especialidad" className="sm:col-span-2">
            <input
              name="especialidad"
              maxLength={200}
              defaultValue={ficha.especialidad}
            />
          </Field>
        )}
      </fieldset>
      <fieldset className="mt-6 grid gap-4 border-t pt-6 sm:grid-cols-2">
        <legend className="mb-3 text-base font-semibold">Acceso</legend>
        <Field label="Correo electrónico" className="sm:col-span-2">
          <input
            type="email"
            name="email"
            maxLength={254}
            defaultValue={email}
            disabled={!canEditEmail}
            placeholder={canEditEmail ? "" : "No disponible en este servidor"}
          />
        </Field>
        <Field label="Rol">
          <StyledSelect name="rol" defaultValue={rol}>
            {roles.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </StyledSelect>
        </Field>
        <label className="flex items-center gap-3 self-end pb-3 text-sm font-medium">
          <input
            type="checkbox"
            name="activo"
            defaultChecked={active}
            className="size-5"
          />
          Cuenta activa
        </label>
      </fieldset>
      <button
        disabled={pending}
        className="operation-submit mt-6 disabled:opacity-50"
      >
        {pending ? "Guardando…" : "Guardar cambios"}
      </button>
      {message && (
        <p
          role="status"
          className={`operation-feedback mt-4 ${saved ? "text-emerald-800" : ""}`}
        >
          {message}
        </p>
      )}
    </form>
  );
}

function Field({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`grid gap-2 text-sm font-medium ${className}`}>
      {label}
      {children}
    </label>
  );
}
