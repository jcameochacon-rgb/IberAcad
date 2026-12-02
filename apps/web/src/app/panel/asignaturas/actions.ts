"use server";
import { requireProfile } from "@/lib/auth";
export async function subjectAction() {
  await requireProfile();
  return "Las nueve materias del catálogo institucional son fijas.";
}
