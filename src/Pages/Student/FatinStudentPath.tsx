import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { LuCheck, LuLock } from "react-icons/lu";
import { useStudentPath } from "../../Services/Fatin/useStudentLearning";
import type { PathLesson, PathUnit } from "../../Services/Fatin/types";
import { useFatinChrome } from "../../ui/FatinChrome";
import { EmptyNote, Loading } from "./fatinStudentUi";

const FILTERS = [
  { id: "all", label: "الكل" },
  { id: "progress", label: "قيد التقدم" },
  { id: "done", label: "مكتملة" },
] as const;

type LessonEntry = PathLesson & { unit: PathUnit };

type WeekGroup = {
  week: number | null;
  lessons: LessonEntry[];
  status: "done" | "current" | "locked";
};

// Le parcours est verrouillé par semaine du programme (assessment/path.py),
// pas par unité : on regroupe donc les leçons de toutes les unités par
// semaine plutôt que par unité (l'unité reste accessible via le lien).
function groupByWeek(units: PathUnit[]): WeekGroup[] {
  const lessons: LessonEntry[] = units.flatMap((unit) => unit.lessons.map((lesson) => ({ ...lesson, unit })));
  const byWeek = new Map<number | null, LessonEntry[]>();
  for (const lesson of lessons) {
    const key = lesson.week;
    if (!byWeek.has(key)) byWeek.set(key, []);
    byWeek.get(key)!.push(lesson);
  }
  const groups = Array.from(byWeek.entries()).map(([week, weekLessons]) => {
    const allDone = weekLessons.every((l) => l.status === "done");
    const anyLocked = weekLessons.some((l) => l.status === "locked");
    const status: WeekGroup["status"] = allDone ? "done" : anyLocked ? "locked" : "current";
    return { week, lessons: weekLessons, status };
  });
  groups.sort((a, b) => {
    if (a.week == null) return 1;
    if (b.week == null) return -1;
    return a.week - b.week;
  });
  return groups;
}

// Écran S2 du design : parcours d'une matière organisé par semaine du
// programme (verrouillage successif), chaque semaine listant ses leçons
// toutes unités confondues.
export default function FatinStudentPath() {
  const [params, setParams] = useSearchParams();
  const subjectId = Number(params.get("subject")) || undefined;
  const { data, isLoading } = useStudentPath(subjectId);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const levelName = data?.subject?.level_name || "مساري";
  useFatinChrome({ subtitle: data?.subject ? `${levelName} · ${data.subject.name}` : levelName });

  const weeks = useMemo(() => (data ? groupByWeek(data.units) : []), [data]);

  if (isLoading || !data) return <Loading />;

  const rows = weeks.filter((group) => {
    if (filter === "done") return group.status === "done";
    if (filter === "progress") return group.status === "current";
    return true;
  });

  return (
    <div>
      <header className="bg-[#0F5C47] px-5 pb-8 pt-8 text-white lg:hidden">
        <p className="text-[13px] text-white/80">{levelName}</p>
        <h1 className="mt-1 text-[26px] font-extrabold sm:text-[28px]">{data.subject?.name || "موادي"}</h1>
      </header>
      <div className="-mt-4 space-y-3 px-4 pb-6 lg:mx-auto lg:mt-0 lg:max-w-2xl lg:px-7">
        {data.subjects.length > 1 && (
          <div className="flex gap-2 overflow-x-auto rounded-2xl bg-white p-2">
            {data.subjects.map((subject) => (
              <button
                key={subject.id}
                type="button"
                onClick={() => setParams({ subject: String(subject.id) })}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-sm ${subject.id === data.subject?.id ? "bg-[#0F5C47] font-extrabold text-white" : "bg-[#F3F7F5] text-[#4C6A63]"}`}
              >
                {subject.name}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-full px-3 py-1 text-sm ${filter === item.id ? "bg-[#0F5C47] font-extrabold text-white" : "bg-white text-[#4C6A63]"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="space-y-3">
          {rows.map((group) =>
            group.status === "current" ? (
              <CurrentWeekCard key={String(group.week)} group={group} />
            ) : group.status === "done" ? (
              <DoneWeekCard key={String(group.week)} group={group} />
            ) : null,
          )}
          <LockedWeeksBlock groups={rows.filter((group) => group.status === "locked")} />
        </div>
        {rows.length === 0 && <EmptyNote>لا توجد أسابيع في هذا العرض بعد.</EmptyNote>}
      </div>
    </div>
  );
}

function ProgressRing({ ratio, size = 48, tone = "#1B7F5C" }: { ratio: number; size?: number; tone?: string }) {
  const r = (size - 6) / 2;
  const circumference = 2 * Math.PI * r;
  const percent = Math.round(ratio * 100);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E7F2ED" strokeWidth="4" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
        />
      </svg>
      <span
        className="absolute inset-0 grid place-items-center text-[12px] font-extrabold tabular-nums"
        style={{ color: tone }}
      >
        {percent}٪
      </span>
    </div>
  );
}

function UnitTag({ code }: { code: string }) {
  return (
    <span className="shrink-0 rounded-md bg-[#EEF4F1] px-1.5 py-0.5 text-[11px] font-bold text-[#6E8A82]">{code}</span>
  );
}

function LessonRow({ lesson, tone }: { lesson: LessonEntry; tone: "current" | "done" | "dim" }) {
  const styles = {
    current: "border-s-[3px] border-[#1B7F5C] bg-[#F3F9F6] font-bold text-[#0F5C47] hover:bg-[#EAF5EF]",
    done: "border-s-[3px] border-transparent text-[#4C6A63] hover:bg-[#F8FBFA]",
    dim: "border-s-[3px] border-transparent text-[#9DB1AA]",
  }[tone];
  const locked = tone === "dim";

  return (
    <Link
      to={locked ? "#" : `/units/${lesson.unit.id}`}
      aria-disabled={locked}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] ${locked ? "pointer-events-none" : ""} ${styles}`}
    >
      {lesson.status === "done" && (
        <LuCheck size={14} className="shrink-0 text-[#1B7F5C]" aria-hidden="true" />
      )}
      <span className="min-w-0 flex-1 truncate">{lesson.title}</span>
      <UnitTag code={lesson.unit.code} />
    </Link>
  );
}

// Semaine courante : carte "héros" détaillée, seule ouverte par défaut.
function CurrentWeekCard({ group }: { group: WeekGroup }) {
  const masteredCount = group.lessons.filter((l) => l.status === "done").length;
  const totalSkills = group.lessons.reduce((sum, l) => sum + l.skills_total, 0);
  const masteredSkills = group.lessons.reduce((sum, l) => sum + l.skills_mastered, 0);
  const ratio = totalSkills ? masteredSkills / totalSkills : 0;

  return (
    <article className="rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,0.06)] ring-1 ring-[#CFE7DD]">
      <div className="flex items-center gap-3">
        <ProgressRing ratio={ratio} size={52} />
        <div className="min-w-0">
          <span
            className="inline-block rounded-full px-2 py-0.5 text-[11px] font-extrabold text-white"
            style={{ background: "linear-gradient(155deg, #FFC94D, #E0A526)" }}
          >
            الأسبوع الحالي
          </span>
          <p className="mt-1 text-[13px] font-bold text-[#12302B]">الأسبوع {group.week}</p>
          <p className="text-[12px] text-[#4C6A63]">{masteredCount} من {group.lessons.length} درسًا مكتملًا</p>
        </div>
      </div>
      <div className="mt-3 space-y-1.5">
        {group.lessons.map((lesson) => (
          <LessonRow key={lesson.id} lesson={lesson} tone={lesson.status === "done" ? "done" : "current"} />
        ))}
      </div>
    </article>
  );
}

// Semaine terminée : repliée, juste un résumé — pas besoin de la détailler.
function DoneWeekCard({ group }: { group: WeekGroup }) {
  return (
    <article className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_1px_6px_rgba(0,0,0,0.04)]">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#E7F6EE] text-[#1B7F5C]">
        <LuCheck size={15} aria-hidden="true" />
      </span>
      <p className="min-w-0 flex-1 truncate text-[13px] font-bold text-[#12302B]">
        الأسبوع {group.week} · {group.lessons.length} دروس مكتملة
      </p>
    </article>
  );
}

// Semaines verrouillées : regroupées dans un seul bloc compact (pas une
// carte complète par semaine) pour ne pas répéter le même message partout.
function LockedWeeksBlock({ groups }: { groups: WeekGroup[] }) {
  if (groups.length === 0) return null;
  return (
    <article className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_6px_rgba(0,0,0,0.04)]">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F3F7F5] text-[#9DB1AA]">
          <LuLock size={14} aria-hidden="true" />
        </span>
        <p className="text-[13px] font-bold text-[#6E8A82]">تُفتح بعد إتمام الأسبوع الحالي</p>
      </div>
      <div className="divide-y divide-[#EEF3F1] border-t border-[#EEF3F1]">
        {groups.map((group) => (
          <div key={String(group.week)} className="flex items-center justify-between px-4 py-2.5 ps-[52px]">
            <span className="text-[13px] font-bold text-[#9DB1AA]">الأسبوع {group.week}</span>
            <span className="text-[12px] text-[#B9CAC3]">{group.lessons.length} دروس</span>
          </div>
        ))}
      </div>
    </article>
  );
}
