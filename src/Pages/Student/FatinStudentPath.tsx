import { useState } from "react";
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

const UNIT_CHIP: Record<PathUnit["status"], { label: string; cls: string }> = {
  done: { label: "مكتملة", cls: "bg-[#E7F6EE] text-[#1B7F5C]" },
  in_progress: { label: "قيد التقدم", cls: "bg-[#FFF4D6] text-[#8A5A00]" },
  available: { label: "ابدأ الآن", cls: "bg-[#E7F2ED] text-[#0F5C47]" },
  locked: { label: "مقفلة", cls: "bg-[#EEF3F1] text-[#4C6A63]" },
};

// Écran S2 du design : unités d'une matière, leçons et verrouillage par maîtrise.
export default function FatinStudentPath() {
  const [params, setParams] = useSearchParams();
  const subjectId = Number(params.get("subject")) || undefined;
  const { data, isLoading } = useStudentPath(subjectId);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const levelName = data?.subject?.level_name || "مساري";
  useFatinChrome({ subtitle: data?.subject ? `${levelName} · ${data.subject.name}` : levelName });

  if (isLoading || !data) return <Loading />;

  const rows = data.units.filter((unit) => {
    if (filter === "done") return unit.status === "done";
    if (filter === "progress") return unit.status === "in_progress" || unit.status === "available";
    return true;
  });

  return (
    <div>
      <header className="bg-[#0F5C47] px-5 pb-8 pt-8 text-white lg:hidden">
        <p className="text-[13px] text-white/80">{levelName}</p>
        <h1 className="mt-1 text-[26px] font-extrabold sm:text-[28px]">{data.subject?.name || "موادي"}</h1>
      </header>
      <div className="-mt-4 space-y-3 px-4 pb-6 lg:mt-0 lg:px-7">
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
        <div className="grid gap-3 lg:grid-cols-2">
          {rows.map((unit) => (
            <UnitCard key={unit.id} unit={unit} />
          ))}
        </div>
        {rows.length === 0 && <EmptyNote>لا توجد وحدات في هذا العرض بعد.</EmptyNote>}
      </div>
    </div>
  );
}

function ProgressRing({ ratio, size = 48 }: { ratio: number; size?: number }) {
  const r = (size - 6) / 2;
  const circumference = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 shrink-0" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E7F2ED" strokeWidth="4" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#1B7F5C"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - ratio)}
      />
    </svg>
  );
}

function highlightLessons(lessons: PathLesson[]): PathLesson[] {
  const currentIndex = lessons.findIndex((lesson) => lesson.status === "current");
  if (currentIndex === -1) return lessons.slice(0, 2);
  return lessons.slice(currentIndex, currentIndex + 2);
}

function UnitCard({ unit }: { unit: PathUnit }) {
  const chip = UNIT_CHIP[unit.status];
  const locked = unit.status === "locked";
  const masteredLessons = unit.lessons.filter((lesson) => lesson.status === "done").length;
  const shown = locked ? [] : highlightLessons(unit.lessons);

  return (
    <article className={`rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,0.06)] ${locked ? "opacity-70" : ""}`}>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-bold text-[#0F5C47]">{unit.code}</span>
        <span className={`rounded-full px-2 py-1 font-bold ${chip.cls}`}>{chip.label}</span>
      </div>
      <h2 className="text-base font-extrabold text-[#12302B]">{unit.title}</h2>
      {unit.central_question && <p className="mt-1 text-sm text-[#4C6A63]">{unit.central_question}</p>}

      {locked ? (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-[#F3F7F5] px-3 py-2 text-sm text-[#4C6A63]">
          <LuLock size={14} className="shrink-0" aria-hidden="true" />
          تُفتح بعد إتمام {unit.locked_by_unit?.code ?? "الوحدة السابقة"}
        </p>
      ) : (
        <>
          <div className="mt-3 flex items-center gap-3 rounded-xl bg-[#F8FBFA] p-3">
            <ProgressRing ratio={unit.progress} />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold text-[#12302B]">
                {masteredLessons} من {unit.lessons.length} درسًا مكتملًا
              </p>
              {shown.map((lesson) => (
                <p
                  key={lesson.id}
                  className={`mt-0.5 truncate text-[12px] ${lesson.status === "current" ? "font-bold text-[#8A5A00]" : lesson.status === "done" ? "text-[#4C6A63]" : "text-[#9DB1AA]"}`}
                >
                  {lesson.status === "done" && <LuCheck size={11} className="ms-1 inline shrink-0" aria-hidden="true" />}
                  {lesson.code.split("-").pop()} · {lesson.title}
                </p>
              ))}
            </div>
          </div>
          <Link to={`/units/${unit.id}`} className="fatin-btn mt-3 flex items-center justify-center">
            خريطة المهارات
          </Link>
        </>
      )}
    </article>
  );
}
