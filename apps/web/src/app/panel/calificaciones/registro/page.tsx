import { GradeWorkspacePage } from "@/components/academic/grade-workspace-page";
import { redirect } from "next/navigation";
export default async function GradeRegister({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const p = await searchParams;
  if (p.accion === "eliminar") redirect("/panel/calificaciones");
  return (
    <GradeWorkspacePage
      mode={
        p.accion === "editar"
          ? "editar"
          : p.accion === "consultar"
            ? "consultar"
            : "registrar"
      }
    />
  );
}
