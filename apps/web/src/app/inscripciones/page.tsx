import Image from "next/image";
import Link from "next/link";
import { PublicNav } from "@/components/public-nav";
import { VisualMotion } from "@/components/visual-motion";
import { ScrollExperience } from "@/components/scroll-experience";

export const metadata = { title: "Inscripciones" };

const requirements = [
  {
    title: "Documentos del estudiante",
    items: [
      "Certificado de nacimiento",
      "Documento de identidad vigente",
      "RUDE o código solicitado por la institución",
    ],
  },
  {
    title: "Documentos del padre, madre o tutor",
    items: [
      "Documento de identidad",
      "Datos de contacto actualizados",
      "Presencia del tutor responsable cuando corresponda",
    ],
  },
  {
    title: "Si viene de otra unidad educativa",
    items: [
      "Libreta o reporte de calificaciones anterior",
      "Documentación de traslado según Secretaría",
      "Historial académico que corresponda al curso",
    ],
  },
];

const steps = [
  [
    "Consultar cupos y fechas",
    "Antes de iniciar el trámite, pregunta en Secretaría por los cursos disponibles, el calendario de inscripción y el horario de atención.",
  ],
  [
    "Preparar la documentación",
    "Organiza los documentos del estudiante y del tutor. Si se trata de un traslado, consulta qué papeles adicionales debes presentar.",
  ],
  [
    "Realizar la inscripción",
    "Acércate a la unidad educativa cuando corresponda y sigue las indicaciones de Dirección o Secretaría para formalizar la matrícula.",
  ],
  [
    "Solicitar acceso a IberAcad",
    "Una vez confirmada la inscripción, pregunta cómo se habilita la cuenta familiar para consultar horarios, asistencia y calificaciones publicadas.",
  ],
];

export default function Page() {
  return (
    <>
      <PublicNav />
      <main className="public-detail-page">
        <h1 className="sr-only">Inscripciones</h1>
        <ScrollExperience scene="inscripciones" title="Inscripciones: guía para las familias" />
        <VisualMotion>
        <section className="editorial-section admissions-intro" data-reveal>
          <p className="eyebrow">ORIENTACIÓN PARA LAS FAMILIAS</p>
          <h2>Todo lo necesario para empezar con claridad.</h2>
          <p className="max-w-2xl text-base leading-8 text-[#586b80]">
            Una guía para madres, padres y tutores: consulta los requisitos
            orientativos, los pasos para inscribir a tu hijo y cómo acceder a
            IberAcad después de confirmar la matrícula.
          </p>
          <div className="inscriptions-actions">
            <Link href="/contacto">Consultar a la institución</Link>
            <Link href="/login" className="is-secondary">Ingresar a IberAcad</Link>
          </div>
        </section>

        <section className="editorial-section">
          <p className="eyebrow">ANTES DE INSCRIBIR</p>
          <h2>Qué suelen preguntar los padres de familia.</h2>
          <div className="editorial-grid">
            <article data-reveal>
              <h3>Niveles, horarios y turnos</h3>
              <p>
                Confirma el nivel educativo, el curso y el horario correspondiente.
                Actualmente el sistema académico gestiona Primaria Comunitaria
                Vocacional en turno tarde de 14:00 a 18:05.
              </p>
            </article>
            <article data-reveal>
              <h3>Convivencia y acompañamiento</h3>
              <p>
                Pregunta por las normas de convivencia, la comunicación con los
                docentes y la forma en que la institución acompaña el aprendizaje.
              </p>
            </article>
            <article data-reveal>
              <h3>Costos, materiales y uniforme</h3>
              <p>
                Solicita la lista oficial de útiles, las orientaciones sobre
                uniforme y cualquier gasto complementario antes de realizar pagos.
              </p>
            </article>
          </div>
        </section>

        <section className="editorial-section">
          <p className="eyebrow">REQUISITOS ORIENTATIVOS</p>
          <h2>Prepara tus documentos con anticipación.</h2>
          <div className="inscriptions-requirements">
            {requirements.map((group) => (
              <article key={group.title} data-reveal>
                <h3>{group.title}</h3>
                <ul>
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <p className="inscriptions-note">
            Estos requisitos son orientativos y pueden variar según la gestión,
            el nivel o el tipo de inscripción. La lista oficial debe confirmarse
            directamente con la unidad educativa.
          </p>
        </section>

        <section className="editorial-section inscription-flow-section">
          <div className="inscription-flow-copy">
            <p className="eyebrow">PASO A PASO</p>
            <h2>Cómo se entiende mejor el proceso.</h2>
            <p>
              Para facilitar la inscripción, organizamos el proceso en cuatro
              momentos. Así las familias pueden saber qué consultar primero y qué
              hacer después.
            </p>
            <Image
              src="/colegio/colegio4.jpg"
              alt="Familias y estudiantes reunidos en el patio de la institución"
              width={720}
              height={520}
              className="inscription-photo"
            />
          </div>
          <div className="inscription-flow">
            {steps.map(([title, body], index) => (
              <article key={title} data-reveal>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="editorial-section">
          <p className="eyebrow">DESPUÉS DE INSCRIBIR</p>
          <h2>Lo que podrás consultar en IberAcad.</h2>
          <div className="editorial-grid">
            <article data-reveal>
              <h3>Horarios publicados</h3>
              <p>
                Con tu cuenta habilitada podrás revisar el horario asignado al
                estudiante vinculado a tu perfil.
              </p>
            </article>
            <article data-reveal>
              <h3>Asistencia y seguimiento</h3>
              <p>
                La familia puede consultar la asistencia registrada y dar
                seguimiento al avance según los permisos publicados.
              </p>
            </article>
            <article data-reveal>
              <h3>Calificaciones autorizadas</h3>
              <p>
                Cuando la información esté publicada por la institución,
                IberAcad permite revisar las calificaciones y reportes que le
                correspondan al estudiante.
              </p>
            </article>
          </div>
        </section>
      </VisualMotion>
      </main>
    </>
  );
}
