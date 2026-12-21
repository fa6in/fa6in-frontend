import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import { LuBookOpen, LuCheck, LuChevronDown, LuLock } from "react-icons/lu";
import { useSkillMap } from "../../Services/Fatin/useStudentLearning";
import type { MapSkill, SkillStatus } from "../../Services/Fatin/types";
import { useFatinChrome } from "../../ui/FatinChrome";
import { EmptyNote, Loading, StudentBanner, pct } from "./fatinStudentUi";

const NODE = 44;

const NODE_LOOK: Record<SkillStatus, { ring: string; fill: string; icon: string; glow: string }> = {
  mastered: { ring: "#1B7F5C", fill: "linear-gradient(155deg, #1B7F5C, #0F5C47)", icon: "#ffffff", glow: "rgba(27,127,92,0.28)" },
  in_progress: { ring: "#E0A526", fill: "linear-gradient(155deg, #FFC94D, #E0A526)", icon: "#ffffff", glow: "rgba(224,165,38,0.35)" },
  available: { ring: "#1B7F5C", fill: "#ffffff", icon: "#1B7F5C", glow: "rgba(27,127,92,0.14)" },
  locked: { ring: "#DCE8E3", fill: "#EEF4F1", icon: "#B9CAC3", glow: "transparent" },
};

function skillCaption(skill: MapSkill) {
  if (skill.status === "mastered") return `متقنة · ${pct(skill.mastery)}٪`;
  if (skill.status === "in_progress") return `قيد التقدم · ${pct(skill.mastery)}٪`;
  if (skill.status === "locked" && skill.locked_by.length) {
    return `يتطلب: ${skill.locked_by.map((item) => item.name).join("، ")}`;
  }
  return "جاهزة للبدء";
}

function SkillNode({ skill, unitId, isCurrent, isLast, walked, nodeRef }: { skill: MapSkill; unitId: number; isCurrent: boolean; isLast: boolean; walked: boolean; nodeRef?: (el: HTMLDivElement | null) => void }) {
  const look = NODE_LOOK[skill.status];
  const reduceMotion = useReducedMotion();
  const locked = skill.status === "locked";

  const RING = 8;
  const node = (
    <div className="relative flex gap-4">
      <div className="relative flex shrink-0 flex-col items-center" style={{ width: NODE + RING * 2 }}>
        <div
          ref={nodeRef}
          className="relative shrink-0"
          style={{ width: NODE + RING * 2, height: NODE + RING * 2, padding: RING }}
        >
          {isCurrent && !reduceMotion && (
            <motion.span
              className="absolute inset-0 rounded-full"
              style={{ background: look.glow }}
              initial={{ opacity: 0.55, scale: 1 }}
              animate={{ opacity: 0, scale: 1.55 }}
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
              aria-hidden="true"
            />
          )}
          <div
            className="relative grid h-full w-full place-items-center rounded-full"
            style={{
              background: look.fill,
              boxShadow: locked ? "inset 0 0 0 2px #DCE8E3" : `0 0 0 3px #ffffff, 0 0 0 5px ${look.ring}, 0 8px 16px -8px ${look.glow}`,
            }}
          >
            {locked ? (
              <LuLock size={15} color={look.icon} strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <LuBookOpen size={17} color={look.icon} strokeWidth={2} aria-hidden="true" />
            )}
            {skill.status === "mastered" && (
              <span
                className="absolute grid place-items-center rounded-full"
                style={{ insetInlineEnd: -2, bottom: -2, width: 15, height: 15, background: "#ffffff", boxShadow: "0 1px 3px rgba(18,48,43,0.25)" }}
                aria-hidden="true"
              >
                <LuCheck size={9} color="#1B7F5C" strokeWidth={3} />
              </span>
            )}
          </div>
        </div>
        {!isLast && <div className="w-[3px] flex-1 rounded-full" style={{ background: walked ? "#1B7F5C" : "#E3ECE7", minHeight: 14 }} />}
      </div>

      <div className="flex-1 pb-3">
        <p className={`text-[14px] leading-snug ${isCurrent ? "font-extrabold text-[#0F5C47]" : "font-bold text-[#12302B]"}`}>{skill.name}</p>
        <p className="mt-0.5 text-[11.5px] leading-snug text-[#7E9A92]">{skillCaption(skill)}</p>
      </div>
    </div>
  );

  if (locked) {
    return (
      <div aria-disabled="true" aria-label={`${skill.name} — ${skillCaption(skill)}`} tabIndex={-1} className="cursor-not-allowed opacity-80">
        {node}
      </div>
    );
  }

  return (
    <Link
      to={`/learn/${skill.id}`}
      state={{ unitId }}
      aria-label={`${skill.name} — ${skillCaption(skill)}`}
      className="block rounded-2xl -m-1 p-1 transition-colors hover:bg-[#F3F8F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B7F5C] focus-visible:ring-offset-2"
    >
      {node}
    </Link>
  );
}

function LessonStation({
  code,
  title,
  mastered,
  total,
  expanded,
  onToggle,
}: {
  code: string;
  title: string;
  mastered: number;
  total: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const ratio = total ? mastered / total : 0;
  const done = total > 0 && mastered === total;
  const r = 15;
  const circumference = 2 * Math.PI * r;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className="flex w-full items-center gap-3 rounded-2xl px-1 py-0.5 text-start"
    >
      <div className="relative grid h-10 w-10 shrink-0 place-items-center">
        <svg width="40" height="40" viewBox="0 0 40 40" className="-rotate-90">
          <circle cx="20" cy="20" r={r} fill="none" stroke="#E3ECE7" strokeWidth="4" />
          <circle
            cx="20"
            cy="20"
            r={r}
            fill="none"
            stroke={done ? "#1B7F5C" : "#E0A526"}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - ratio)}
          />
        </svg>
        <span className="absolute text-[10px] font-extrabold text-[#12302B]">
          {mastered}/{total}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold tracking-wide text-[#8CA39C]">{code}</p>
        <p className="truncate text-[14px] font-extrabold text-[#12302B]">{title}</p>
      </div>
      <LuChevronDown
        size={18}
        className={`shrink-0 text-[#8CA39C] transition-transform ${expanded ? "rotate-180" : ""}`}
        aria-hidden="true"
      />
    </button>
  );
}

function Legend() {
  const items: { label: string; render: () => React.ReactNode }[] = [
    {
      label: "متقنة",
      render: () => (
        <span className="grid h-5 w-5 place-items-center rounded-full" style={{ background: "linear-gradient(155deg, #1B7F5C, #0F5C47)" }}>
          <LuCheck size={11} color="#fff" strokeWidth={3} />
        </span>
      ),
    },
    {
      label: "متاحة",
      render: () => (
        <span className="grid h-5 w-5 place-items-center rounded-full bg-white" style={{ boxShadow: "0 0 0 2px #1B7F5C" }}>
          <LuBookOpen size={10} color="#1B7F5C" strokeWidth={2.4} />
        </span>
      ),
    },
    {
      label: "مقفلة",
      render: () => (
        <span className="grid h-5 w-5 place-items-center rounded-full bg-[#EEF4F1]">
          <LuLock size={10} color="#B9CAC3" strokeWidth={2.4} />
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-1 lg:mx-auto lg:max-w-2xl">
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-1.5">
          {item.render()}
          <span className="text-[12px] font-semibold text-[#4C6A63]">{item.label}</span>
        </div>
      ))}
      <div className="flex items-center gap-1.5">
        <span className="relative grid h-5 w-5 place-items-center rounded-full" style={{ boxShadow: "0 0 0 3px rgba(224,165,38,0.3)", background: "linear-gradient(155deg, #FFC94D, #E0A526)" }} />
        <span className="text-[12px] font-semibold text-[#4C6A63]">الدرس الحالي</span>
      </div>
    </div>
  );
}

// Écran S3 du design : chemin des skills d'une unité, avec verrouillage.
export default function FatinSkillMap() {
  const { unitId } = useParams();
  const { data, isLoading } = useSkillMap(Number(unitId));
  useFatinChrome({ subtitle: data ? `${data.subject.name} › ${data.unit.code}` : "" });

  const currentRef = useRef<HTMLDivElement | null>(null);
  const scrolledRef = useRef(false);
  const reduceMotion = useReducedMotion();
  const [expandedLessons, setExpandedLessons] = useState<Record<number, boolean> | null>(null);

  useEffect(() => {
    if (scrolledRef.current || !data || !currentRef.current) return;
    scrolledRef.current = true;
    currentRef.current.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
  }, [data, reduceMotion]);

  if (isLoading || !data) return <Loading />;
  const skills = data.lessons.flatMap((lesson) => lesson.skills.map((skill) => ({ skill, lesson })));
  const firstInProgressId = skills.find(({ skill }) => skill.status === "in_progress")?.skill.id;
  const lessonOfCurrent = skills.find(({ skill }) => skill.id === firstInProgressId)?.lesson.id;
  const unitPct = pct(data.unit.skills_total ? data.unit.skills_mastered / data.unit.skills_total : 0);

  const isExpanded = (lessonId: number) => expandedLessons?.[lessonId] ?? lessonId === lessonOfCurrent;
  const toggleLesson = (lessonId: number) =>
    setExpandedLessons((prev) => ({ ...(prev ?? {}), [lessonId]: !isExpanded(lessonId) }));

  return (
    <div className="pb-10">
      <StudentBanner kicker={`${data.subject.name} › ${data.unit.code}`} title="خريطة المهارات">
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-white/20">
            <motion.div
              className="h-full rounded-full bg-white"
              initial={{ width: 0 }}
              animate={{ width: `${unitPct}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
            />
          </div>
          <p className="mt-1.5 text-[12px] text-white/85">
            {data.unit.skills_mastered} من {data.unit.skills_total} مهارة متقنة · {unitPct}٪
          </p>
        </div>
      </StudentBanner>

      <div className="space-y-5 px-4 pt-5 lg:px-7">
        <Legend />

        {skills.length === 0 && <EmptyNote>لا توجد مهارات منشورة في هذه الوحدة.</EmptyNote>}

        <div className="lg:mx-auto lg:max-w-2xl">
          {data.lessons.map((lesson) => {
            if (lesson.skills.length === 0) return null;
            const masteredCount = lesson.skills.filter((skill) => skill.status === "mastered").length;
            const expanded = isExpanded(lesson.id);
            return (
              <div key={lesson.id} className="mb-3 rounded-3xl bg-white/70 px-4 py-3 shadow-[0_1px_0_rgba(18,48,43,0.04)] ring-1 ring-[#EAF1EE]">
                <LessonStation
                  code={lesson.code}
                  title={lesson.title}
                  mastered={masteredCount}
                  total={lesson.skills.length}
                  expanded={expanded}
                  onToggle={() => toggleLesson(lesson.id)}
                />

                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: "easeOut" }}
                      className="overflow-hidden"
                    >
                      <div className="mt-3">
                        {lesson.skills.map((skill, i) => (
                          <SkillNode
                            key={skill.id}
                            skill={skill}
                            unitId={data.unit.id}
                            isCurrent={skill.id === firstInProgressId}
                            isLast={i === lesson.skills.length - 1}
                            walked={skill.status === "mastered"}
                            nodeRef={skill.id === firstInProgressId ? (el) => (currentRef.current = el) : undefined}
                          />
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
