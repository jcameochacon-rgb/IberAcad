import { requireProfile } from "@/lib/auth";
import { Suspense } from "react";
import { AcademicLoading } from "@/components/academic-loading";
export const dynamic = "force-dynamic";
async function ProtectedPanel({ children }: { children: React.ReactNode }) {
  await requireProfile();
  return children;
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    // Keep this single, stable boundary: on an internal transition React retains
    // the already committed panel instead of mounting a new route fallback.
    <Suspense fallback={<AcademicLoading initial />}>
      <ProtectedPanel>{children}</ProtectedPanel>
    </Suspense>
  );
}
