import type { ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { LeftOutlined } from "@ant-design/icons";
import type {
  CertificationValue,
  ErrorCategory,
  StudentFile,
  StudentFileSkill,
  StudentFileUnit,
} from "../../../Services/Fatin/types";
import { ERROR_TEXT } from "../../../ui/fatinDashboardUi";
import { SKILL_STATUS } from "../../Student/fatinStudentUi";

// Éléments partagés par les pages de la fiche élève (spéc. 3.3).

/** Libellés vus par l'enseignant (spéc. 2.1) : « لم تبدأ » plutôt que « متاحة ». */
export const STATUS_LABEL: Record<StudentFileSkill["status"], string> = {
  mastered: "متقنة",
  in_progress: "قيد التقدم",
  available: "لم تبدأ",
  locked: "مقفلة",
};

export const CERT: Record<
  Exclude<CertificationValue, "none">,
  { label: string; cls: string }
> = {
  confirmed: { label: "مؤكدة", cls: "bg-[#E3F4EC] text-[#1B7F5C]" },
  rejected: { label: "مرفوضة", cls: "bg-[#FDECEA] text-[#B3392F]" },
};

/** Série de bonnes réponses exigée pour la maîtrise (EngineSettings.required_correct_streak, 3 par défaut). */
export const REQUIRED_STREAK = 3;

export function unitSkills(unit: StudentFileUnit) {
  return unit.lessons.flatMap((lesson) => lesson.skills);
}

/** Skill sur laquelle il y a quelque chose à voir (réponses, maîtrise ou attestation). */
export function isWorked(skill: StudentFileSkill) {
  return (
    skill.attempts > 0 ||
    skill.status === "mastered" ||
    skill.teacher_confirmation.history_count > 0
  );
}

export function isStarted(unit: StudentFileUnit) {
  return unitSkills(unit).some(
    (s) => s.attempts > 0 || s.status === "mastered",
  );
}

/** Maîtrisée, et l'enseignant ne s'est pas encore prononcé (même règle que « تأكيد الكل »). */
export function awaitsTeacher(skill: StudentFileSkill) {
  return (
    skill.status === "mastered" && skill.teacher_confirmation.value === "none"
  );
}

export function allUnits(file: StudentFile | undefined) {
  return (file?.subjects ?? []).flatMap((subject) => subject.units);
}

/** Liens internes de la fiche ; la provenance (?classroom=…&from=class) suit partout. */
export function useFileLinks() {
  const { studentId } = useParams();
  const { search } = useLocation();
  const base = `/students/${studentId}`;
  return {
    overview: base + search,
    skills: `${base}/skills${search}`,
    unit: (unitId: number) => `${base}/skills/${unitId}${search}`,
    skill: (unitId: number, skillId: number) =>
      `${base}/skills/${unitId}/${skillId}${search}`,
    errors: `${base}/errors${search}`,
    trace: `${base}/trace${search}`,
  };
}

export const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C47]";

export function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-extrabold text-[#12302B]">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Breadcrumb({
  items,
}: {
  items: { label: string; to: string }[];
}) {
  return (
    <nav aria-label="موقعك في الملف" className="mb-3">
      <ol className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#0F5C47]">
        {items.map((item) => (
          <li key={item.to} className="flex items-center gap-2">
            <Link
              to={item.to}
              className={`rounded hover:underline hover:underline-offset-4 ${FOCUS}`}
            >
              {item.label}
            </Link>
            <LeftOutlined aria-hidden className="text-[10px] text-[#6B857D]" />
          </li>
        ))}
      </ol>
    </nav>
  );
}

const STRIP_COLOR: Record<StudentFileSkill["status"], string> = {
  mastered: "#1B7F5C",
  in_progress: "#E0A526",
  available: "#A9CDBF",
  locked: "#D9E3DF",
};

/** Le parcours de l'unité : un segment par skill, dans l'ordre, coloré par son statut. */
export function SkillStrip({
  skills,
  tall,
}: {
  skills: StudentFileSkill[];
  tall?: boolean;
}) {
  const mastered = skills.filter((s) => s.status === "mastered").length;
  return (
    <div
      role="img"
      aria-label={`أتقن ${mastered} من ${skills.length}`}
      className={`flex w-full gap-1 ${tall ? "h-4" : "h-2.5"}`}
    >
      {skills.map((skill) => (
        <span
          key={skill.id}
          title={`${skill.name}: ${STATUS_LABEL[skill.status]}`}
          className="h-full min-w-0 flex-1 rounded-sm first:rounded-s-full last:rounded-e-full"
          style={{ background: STRIP_COLOR[skill.status] }}
        />
      ))}
    </div>
  );
}

export function StripLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4C6A63]">
      {(Object.keys(STATUS_LABEL) as StudentFileSkill["status"][]).map(
        (status) => (
          <li key={status} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-2.5 w-4 rounded-sm"
              style={{ background: STRIP_COLOR[status] }}
            />
            {STATUS_LABEL[status]}
          </li>
        ),
      )}
    </ul>
  );
}

export function StatusChip({ status }: { status: StudentFileSkill["status"] }) {
  return (
    <span
      className="whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold"
      style={{
        background: SKILL_STATUS[status].bg,
        color: SKILL_STATUS[status].fg,
      }}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function CertChip({ value }: { value: CertificationValue }) {
  if (value === "none") return null;
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${CERT[value].cls}`}
    >
      {CERT[value].label}
    </span>
  );
}

const ERROR_CHIP: Record<ErrorCategory, string> = {
  concept: "bg-[#FDECEA] text-[#B3392F]",
  procedure: "bg-[#FFF4D6] text-[#8A5A00]",
  careless: "bg-[#EAF2FB] text-[#2A6AA8]",
};

export function ErrorChip({ type }: { type: ErrorCategory }) {
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${ERROR_CHIP[type]}`}
    >
      {ERROR_TEXT[type]}
    </span>
  );
}

export function Note({
  tone = "calm",
  children,
}: {
  tone?: "calm" | "error";
  children: ReactNode;
}) {
  return (
    <p
      className={`rounded-2xl px-5 py-5 text-sm ${tone === "error" ? "bg-[#FDECEA] text-[#B3392F]" : "bg-white text-[#4C6A63]"}`}
    >
      {children}
    </p>
  );
}

/** Carte d'une unité : titre, parcours et avancement. */
export function UnitCard({ unit }: { unit: StudentFileUnit }) {
  const links = useFileLinks();
  const skills = unitSkills(unit);
  const mastered = skills.filter((s) => s.status === "mastered").length;
  const waiting = skills.filter(awaitsTeacher).length;
  return (
    <Link
      to={links.unit(unit.id)}
      className={`flex h-full flex-col justify-between gap-5 rounded-2xl bg-white p-5 ring-1 ring-[#E1ECE7] transition-colors hover:ring-[#0F5C47] ${FOCUS}`}
    >
      <span className="flex items-start justify-between gap-3">
        <b className="text-base leading-relaxed text-[#12302B]">{unit.title}</b>
        <LeftOutlined aria-hidden className="mt-2 text-xs text-[#4C6A63]" />
      </span>
      <span className="block">
        <SkillStrip skills={skills} />
        <span className="mt-2.5 flex flex-wrap justify-between gap-2 text-sm text-[#4C6A63]">
          <span>
            أتقن <b className="tabular-nums text-[#12302B]">{mastered}</b> من{" "}
            <span className="tabular-nums">{skills.length}</span>
          </span>
          {waiting > 0 && (
            <span className="font-bold text-[#8A5A00]">
              بانتظار رأيك: <span className="tabular-nums">{waiting}</span>
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}
