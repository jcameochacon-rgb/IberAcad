import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  requireProfile: vi.fn(),
  createClient: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  invite: vi.fn(),
  deleteUser: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireProfile: m.requireProfile }));
vi.mock("@supabase/supabase-js", () => ({ createClient: m.createClient }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { accountAction } from "./actions";
const userId = "00000000-0000-4000-8000-000000000001",
  personId = "00000000-0000-4000-8000-000000000002",
  invitedId = "00000000-0000-4000-8000-000000000003";
function form(values: Record<string, string>) {
  const f = new FormData();
  Object.entries(values).forEach(([k, v]) => f.set(k, v));
  return f;
}
function query(data: unknown) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data, error: null }),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://colegio.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example");
  vi.stubEnv("SUPABASE_SECRET_KEY", "solo-test-no-es-una-clave");
  m.requireProfile.mockResolvedValue({
    profile: { rol: "DIRECTOR" },
    user: { id: userId },
    supabase: { rpc: m.rpc, from: m.from },
  });
  m.createClient.mockReturnValue({
    auth: { admin: { inviteUserByEmail: m.invite, deleteUser: m.deleteUser } },
  });
  m.from.mockReturnValue(query(null));
  m.rpc.mockResolvedValue({ error: null });
  m.invite.mockResolvedValue({
    data: { user: { id: invitedId } },
    error: null,
  });
});
afterEach(() => vi.unstubAllEnvs());

const newAccount = (extra: Record<string, string> = {}) =>
  form({
    persona_nueva: "on",
    rol: "ESTUDIANTE",
    nombres: "Prueba",
    apellido_paterno: "Apellido",
    email: "test@example.invalid",
    ...extra,
  });
describe("registro con correo obligatorio", () => {
  it("no envía a localhost", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    expect(await accountAction("", newAccount())).toContain("HTTPS");
    expect(m.invite).not.toHaveBeenCalled();
  });
  it.each(["DIRECTOR", "SECRETARIA"])(
    "rechaza la opción sin cuenta incluso para %s",
    async (rol) => {
      m.requireProfile.mockResolvedValue({
        profile: { rol },
        user: { id: userId },
        supabase: { rpc: m.rpc, from: m.from },
      });
      expect(
        await accountAction("", newAccount({ solo_ficha: "on" })),
      ).toContain("requiere");
      expect(m.invite).not.toHaveBeenCalled();
      expect(m.rpc).not.toHaveBeenCalled();
    },
  );
  it("rechaza vincular fichas existentes", async () => {
    expect(
      await accountAction(
        "",
        form({
          persona: personId,
          email: "test@example.invalid",
          rol: "ESTUDIANTE",
        }),
      ),
    ).toContain("ficha nueva");
    expect(m.invite).not.toHaveBeenCalled();
  });
  it.each(["", "invalido"])("requiere correo válido: %s", async (email) => {
    expect(await accountAction("", newAccount({ email }))).toContain(
      "Correo inválido",
    );
    expect(m.invite).not.toHaveBeenCalled();
  });
  it("rechaza CI duplicado antes del envío", async () => {
    m.from.mockReturnValue(query({ id: personId }));
    expect(await accountAction("", newAccount({ ci: "TEST" }))).toContain(
      "CI ya tiene una ficha",
    );
    expect(m.invite).not.toHaveBeenCalled();
  });
  it("Secretaría no crea Administrador", async () => {
    m.requireProfile.mockResolvedValue({
      profile: { rol: "SECRETARIA" },
      user: { id: userId },
      supabase: { rpc: m.rpc, from: m.from },
    });
    expect(await accountAction("", newAccount({ rol: "DIRECTOR" }))).toContain(
      "Secretaría solo",
    );
    expect(m.invite).not.toHaveBeenCalled();
  });
  it.each(["DOCENTE", "ESTUDIANTE", "PADRE"])(
    "%s no crea cuentas",
    async (rol) => {
      m.requireProfile.mockResolvedValue({
        profile: { rol },
        user: { id: userId },
        supabase: { rpc: m.rpc, from: m.from },
      });
      expect(await accountAction("", newAccount())).toBe("Sin permiso.");
      expect(m.invite).not.toHaveBeenCalled();
    },
  );
  it("invita, crea ficha y vincula perfil", async () => {
    m.rpc
      .mockResolvedValueOnce({ data: invitedId, error: null })
      .mockResolvedValueOnce({ error: null });
    m.from.mockReturnValue(query({ persona_id: personId }));
    const result = await accountAction("", newAccount());
    expect(result).toContain("Cuenta y ficha creadas");
    expect(m.invite).toHaveBeenCalledWith("test@example.invalid", {
      redirectTo: "https://colegio.example/auth/invitacion",
    });
    expect(m.rpc).toHaveBeenCalledWith(
      "administrar_cuenta",
      expect.objectContaining({
        p_persona: personId,
        p_id: invitedId,
        p_rol: "ESTUDIANTE",
      }),
    );
  });
  it("revierte la cuenta si falla la creación de ficha", async () => {
    m.rpc.mockResolvedValue({ data: null, error: { code: "23514" } });
    m.deleteUser.mockResolvedValue({ error: null });
    expect(await accountAction("", newAccount())).toContain(
      "No se pudo crear la ficha",
    );
    expect(m.deleteUser).toHaveBeenCalledWith(invitedId);
  });
  it("informa un fallo parcial sin ocultarlo", async () => {
    m.rpc.mockResolvedValue({ data: null, error: { code: "23514" } });
    m.deleteUser.mockResolvedValue({ error: { message: "Error" } });
    expect(await accountAction("", newAccount())).toContain("parciales");
  });
});
it("desactiva conservando el rol real e ignora un activo manipulado", async () => {
  m.from.mockReturnValue(query({ rol: "DOCENTE" }));
  const result = await accountAction(
    "",
    form({ op: "delete", id: invitedId, activo: "on", rol: "ESTUDIANTE" }),
  );
  expect(result).toContain("Cuenta desactivada");
  expect(m.rpc).toHaveBeenCalledWith(
    "administrar_cuenta",
    expect.objectContaining({
      p_rol: "DOCENTE",
      p_activo: false,
      p_eliminar: false,
    }),
  );
  expect(m.deleteUser).not.toHaveBeenCalled();
});

describe("edición integral de cuentas", () => {
  const full = (extra: Record<string, string> = {}) => form({
    op: "update_all", id: invitedId, rol: "DOCENTE", nombres: "Prueba",
    apellido_paterno: "Apellido", persona_version: "2026-12-01T12:00:00Z",
    ficha_version: "2026-12-01T12:00:00Z", especialidad: "Matemática", activo: "on", ...extra,
  });
  it("protege la propia cuenta", async () => {
    expect(await accountAction("", full({ id: userId }))).toContain("propia cuenta");
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("Secretaría no modifica una cuenta administrativa", async () => {
    m.requireProfile.mockResolvedValue({profile:{rol:"SECRETARIA"},user:{id:userId},supabase:{rpc:m.rpc,from:m.from}});
    m.from.mockReturnValue(query({persona_id:personId,rol:"DIRECTOR",activo:true}));
    expect(await accountAction("",full())).toContain("Solo Dirección");
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("actualiza la ficha docente con las dos versiones sin eliminar el acceso", async () => {
    m.from.mockImplementation((table: string) => table === "perfiles" ? query({persona_id:personId,rol:"DOCENTE",activo:true}) : query({id:personId,activo:true}));
    expect(await accountAction("", full())).toContain("Datos personales guardados");
    expect(m.rpc).toHaveBeenCalledWith("guardar_docente_academico",expect.objectContaining({p_id:personId,p_especialidad:"Matemática",p_version:"2026-12-01T12:00:00Z",p_persona_version:"2026-12-01T12:00:00Z"}));
    expect(m.rpc).not.toHaveBeenCalledWith("administrar_cuenta",expect.anything());
  });
});
