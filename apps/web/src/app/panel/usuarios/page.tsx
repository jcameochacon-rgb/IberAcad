import { siteOrigin } from "@/lib/env";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { loadPanel } from "@/lib/data/live";
import { PanelShell } from "@/components/panel-shell";
import { OperationForm } from "@/components/operation-form";
import { AccountCreateForm } from "@/components/account-create-form";
import { CrudTable } from "@/components/crud-table";
import { UserEditForm, UserSearchTable, type EditFicha } from "@/components/user-editor";
import { loadAccountEmails } from "@/lib/data/account-emails";
import { CrudHeading } from "@/components/crud-heading";
import { accountAction } from "./actions";
import { allowedActions, readAction } from "@/lib/workspace-navigation";
import { isRole, roles, roleLabels } from "@iberdrola/shared";
import { notFound } from "next/navigation";
import { localToday } from "@/lib/management-validation";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { supabase, profile, user } = await requireProfile(),
    query = await searchParams;
  const userModule =
    query.modulo === "familias" || query.modulo === "personal"
      ? query.modulo
      : "usuarios";
  const roleModule =
    query.modulo === "estudiantes" ||
    query.modulo === "docentes" ||
    query.modulo === "tutores"
      ? query.modulo
      : null;
  if (
    query.modulo &&
    ![
      "usuarios",
      "familias",
      "personal",
      "estudiantes",
      "docentes",
      "tutores",
    ].includes(query.modulo)
  )
    notFound();
  const categoryRole =
    userModule === "familias"
      ? "PADRE"
      : userModule === "personal"
        ? "SECRETARIA"
        : null;
  const requestedRole = query.rol && isRole(query.rol) ? query.rol : null;
  if (query.rol && !requestedRole) notFound();
  const roleForModule =
    roleModule === "estudiantes"
      ? "ESTUDIANTE"
      : roleModule === "docentes"
        ? "DOCENTE"
        : roleModule === "tutores"
          ? "PADRE"
          : null;
  if (
    (categoryRole && requestedRole !== categoryRole) ||
    (roleModule && requestedRole !== roleForModule)
  )
    notFound();
  const action = readAction(query.accion);
  const actionAllowed =
    allowedActions(profile.rol, roleModule || userModule).includes(action) &&
    (profile.rol === "DIRECTOR" || profile.rol === "SECRETARIA");
  if (!actionAllowed) notFound();
  const [people, accounts, tutors] = await Promise.all([
    supabase
      .from("personas")
      .select(
        "id,nombres,apellido_paterno,apellido_materno,ci,telefono,direccion,updated_at",
      )
      .order("nombres"),
    supabase.from("perfiles").select("*").order("created_at"),
    supabase.from("tutores").select("persona_id").eq("activo", true),
  ]);
  if (people.error || accounts.error || tutors.error)
    throw Error("No se pudieron consultar las cuentas.");
  const allowed = roles.filter(
    (r) =>
      profile.rol === "DIRECTOR" || !["DIRECTOR", "SECRETARIA"].includes(r),
  );
  if (!categoryRole && requestedRole && !allowed.includes(requestedRole))
    notFound();
  const visibleRoles = categoryRole
    ? allowed.filter((r) => r === categoryRole)
    : requestedRole
      ? allowed.filter((r) => r === requestedRole)
      : allowed;
  if (categoryRole && !visibleRoles.length) notFound();
  const tutorPeople = new Set(tutors.data.map((tutor) => tutor.persona_id));
  const name = (id: string) => {
    const p = people.data.find((x) => x.id === id);
    return p
      ? [p.nombres, p.apellido_paterno, p.apellido_materno]
          .filter(Boolean)
          .join(" ")
      : "Persona no disponible";
  };
  const rows = accounts.data.filter((a) => visibleRoles.includes(a.rol));
  const selected = rows.find((a) => a.id === query.id);
  const selectedPerson = selected
    ? people.data.find((person) => person.id === selected.persona_id)
    : undefined;
  const options = visibleRoles.map((r) => (
    <option key={r} value={r}>
      {roleLabels[r]}
    </option>
  ));
  const base = categoryRole
    ? `/panel/usuarios?modulo=${userModule}&rol=${categoryRole}`
    : requestedRole
      ? `/panel/usuarios?${roleModule ? `modulo=${roleModule}&` : ""}rol=${requestedRole}`
      : "/panel/usuarios";
  const backHref = `${base}${base.includes("?") ? "&" : "?"}accion=${action}`;
  const availablePeople = people.data.filter(
    (p) =>
      !accounts.data.some((a) => a.persona_id === p.id) &&
      ((categoryRole || requestedRole) !== "PADRE" || tutorPeople.has(p.id)),
  );
  const editing = action === "editar";
  const emails = editing ? await loadAccountEmails() : null;
  let ficha: EditFicha = null;
  if (editing && selected && selected.id !== user.id) {
    const kind = selected.rol;
    const table =
      kind === "ESTUDIANTE"
        ? "estudiantes"
        : kind === "DOCENTE"
          ? "docentes"
          : kind === "PADRE"
            ? "tutores"
            : null;
    if (table === "estudiantes") {
      const { data } = await supabase
        .from("estudiantes")
        .select("rude,genero,fecha_nacimiento,updated_at")
        .eq("persona_id", selected.persona_id)
        .maybeSingle();
      if (data)
        ficha = {
          kind: "ESTUDIANTE",
          version: data.updated_at,
          rude: data.rude || "",
          genero: data.genero || "",
          fecha: data.fecha_nacimiento || "",
        };
    } else if (table === "docentes") {
      const { data } = await supabase
        .from("docentes")
        .select("especialidad,updated_at")
        .eq("persona_id", selected.persona_id)
        .maybeSingle();
      if (data)
        ficha = {
          kind: "DOCENTE",
          version: data.updated_at,
          especialidad: data.especialidad || "",
        };
    } else if (table === "tutores") {
      const { data } = await supabase
        .from("tutores")
        .select("updated_at")
        .eq("persona_id", selected.persona_id)
        .maybeSingle();
      if (data) ficha = { kind: "PADRE", version: data.updated_at };
    }
  }
  const roleChoices = visibleRoles.map((r) => ({
    value: r,
    label: roleLabels[r],
  }));
  return (
    <PanelShell model={await loadPanel()}>
      <CrudHeading module={roleModule || userModule} action={action} />
      {action === "registrar" ? (
        <>
          <p className="mb-5 text-sm text-slate-500">
            Registra los datos de la persona. Para estudiantes, docentes y
            tutores puedes crear solo la ficha o añadir una cuenta con
            invitación por correo.
          </p>
          <AccountCreateForm
            action={accountAction}
            roles={visibleRoles}
            defaultRole={categoryRole || visibleRoles[0]}
            maxDate={localToday()}
            invitationAvailable={Boolean(
              siteOrigin()?.startsWith("https://") &&
              process.env.SUPABASE_SECRET_KEY,
            )}
          />
          <details className="mt-6 rounded-xl border border-border p-5">
            <summary className="cursor-pointer font-medium">
              Vincular una cuenta a una ficha existente
            </summary>
            <p className="my-4 text-sm text-slate-500">
              Usa esta opción si la persona ya tiene una ficha compatible sin
              cuenta institucional.
            </p>
            <OperationForm
              action={accountAction}
              label="Invitar y vincular ficha"
            >
              <label>
                Persona
                <select required name="persona">
                  <option value="">Seleccionar persona</option>
                  {availablePeople.map((p) => (
                    <option key={p.id} value={p.id}>
                      {name(p.id)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Correo electrónico
                <input required type="email" name="email" maxLength={254} />
              </label>
              <label>
                Rol
                <select
                  required
                  name="rol"
                  defaultValue={categoryRole || visibleRoles[0]}
                >
                  {options}
                </select>
              </label>
            </OperationForm>
          </details>
        </>
      ) : editing && !selected ? (
        <UserSearchTable
          rows={rows.map((a) => {
            const p = people.data.find((x) => x.id === a.persona_id);
            return {
              id: a.id,
              name: name(a.persona_id),
              ci: p?.ci || "",
              email: emails?.get(a.id) || "",
              rol: a.rol,
              roleLabel: roleLabels[a.rol],
              active: a.activo,
              self: a.id === user.id,
            };
          })}
          roles={roleChoices}
          base={base}
          showEmail={Boolean(emails)}
        />
      ) : selected && action !== "consultar" ? (
        <>
          <Link
            className="mb-5 inline-block text-sm text-blue-700"
            href={backHref}
          >
            Volver a la selección
          </Link>
          <h2 className="mb-5 text-xl font-semibold">
            {name(selected.persona_id)}
          </h2>
          {selected.id === user.id ? (
            <p className="crud-empty">Tu propia cuenta está protegida.</p>
          ) : action === "eliminar" ? (
            <OperationForm
              action={accountAction}
              danger
              label="Confirmar eliminación del acceso"
            >
              <input name="id" type="hidden" value={selected.id} />
              <input name="op" type="hidden" value="delete" />
              <p>
                Se eliminará el acceso institucional. Los registros académicos y
                la identidad de autenticación se conservan.
              </p>
            </OperationForm>
          ) : selectedPerson ? (
            <>
              <UserEditForm
                action={accountAction}
                id={selected.id}
                rol={selected.rol}
                active={selected.activo}
                person={{
                  version: selectedPerson.updated_at,
                  nombres: selectedPerson.nombres,
                  apellido_paterno: selectedPerson.apellido_paterno || "",
                  apellido_materno: selectedPerson.apellido_materno || "",
                  ci: selectedPerson.ci || "",
                  telefono: selectedPerson.telefono || "",
                  direccion: selectedPerson.direccion || "",
                }}
                ficha={ficha}
                email={emails?.get(selected.id) || ""}
                canEditEmail={Boolean(emails)}
                roles={roleChoices}
                maxDate={localToday()}
              />
              <details className="mt-6 max-w-[760px] rounded-xl border border-border p-5">
                <summary className="cursor-pointer font-medium">
                  Reenviar invitación de activación
                </summary>
                <p className="my-4 text-sm text-muted-foreground">
                  Solo para cuentas que aún no activaron su acceso. Si ya creó
                  su contraseña, debe utilizar Recuperar contraseña.
                </p>
                <OperationForm
                  action={accountAction}
                  label="Reenviar invitación pendiente"
                >
                  <input type="hidden" name="op" value="invite_again" />
                  <input type="hidden" name="id" value={selected.id} />
                </OperationForm>
              </details>
            </>
          ) : (
            <p className="crud-empty">Ficha personal no disponible.</p>
          )}
        </>
      ) : (
        <CrudTable
          action={action}
          base={base}
          rows={rows.map((a) => ({
            id: a.id,
            name: name(a.persona_id),
            detail: roleLabels[a.rol],
            status: a.activo ? "Activo" : "Inactivo",
          }))}
        />
      )}
    </PanelShell>
  );
}
