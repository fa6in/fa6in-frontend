import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useLessonSkills, useStudentPath } from "../../Services/Fatin/useStudentLearning";
import type { MapSkill, PathLesson, StudentHome } from "../../Services/Fatin/types";
import { CheckStar, EmptyNote, Loading, pct } from "./fatinStudentUi";

/** Leçon et ses skills, étapes de la route (undefined : non chargées). */
type Lesson = PathLesson & { unitId: number; skills?: MapSkill[] };
/** Une semaine du programme = une « رحلة » (null : leçons sans semaine, en fin de route). */
type Journey = { week: number | null; lessons: Lesson[] };
type JourneyState = "done" | "now" | "open" | "locked";

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C47]";

/** Colonne de la ligne de route, commune aux en-têtes de leçon et aux skills. */
const ROW = "grid grid-cols-[3rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[4rem_minmax(0,1fr)] sm:gap-x-5";
const WALKED = "#1B7F5C";
const AHEAD = "#DCE8E3";

const skillsText = (n: number) =>
  n === 1 ? "مهارة واحدة" : n === 2 ? "مهارتان" : `${n} ${n <= 10 ? "مهارات" : "مهارة"}`;

/** Toutes les skills des leçons publiées d'une matière, semaine après semaine, sur une seule ligne. */
export default function LessonPath({ subjectId, resume }: { subjectId: number; resume: StudentHome["resume"] }) {
  const path = useStudentPath(subjectId);
  const skills = useLessonSkills(path.data?.units.map((unit) => unit.id) ?? []);

  if (path.isLoading || skills.isLoading) return <Loading />;
  if (!path.data)
    return (
      <EmptyNote>
        تعذر تحميل المهارات. <Retry onClick={path.refetch} />
      </EmptyNote>
    );

  const lessons: Lesson[] = path.data.units
    .flatMap((unit) => unit.lessons.map((lesson) => ({ ...lesson, unitId: unit.id, skills: skills.byLesson.get(lesson.id) })))
    // Tri stable : dans une semaine, l'ordre du programme (unité, leçon) est conservé.
    .sort((a, b) => (a.week ?? Infinity) - (b.week ?? Infinity) || 0);
  const journeys: Journey[] = [];
  for (const lesson of lessons) {
    const open = journeys[journeys.length - 1];
    if (open && open.week === lesson.week) open.lessons.push(lesson);
    else journeys.push({ week: lesson.week, lessons: [lesson] });
  }
  if (journeys.length === 0) return <EmptyNote>لا مهارات منشورة بعد.</EmptyNote>;

  const all = lessons.flatMap((lesson) => lesson.skills ?? []);
  const current =
    all.find((s) => s.id === resume?.skill.id) ?? all.find((s) => s.status === "in_progress") ?? all.find((s) => s.status === "available");
  const lastId = all[all.length - 1]?.id;

  return (
    <div className="rounded-3xl bg-white px-3 py-6 sm:px-8 sm:py-9">
      {all.length > 0 && all.every((s) => s.status === "mastered") && (
        <p className="mb-6 text-center text-lg font-extrabold text-[#0F5C47]">أحسنت! أتقنت كل المهارات.</p>
      )}
      {journeys.map((journey, i) => (
        <section key={journey.week ?? "none"} aria-label={journeyTitle(journey)}>
          <JourneyHeader journey={journey} current={current} first={i === 0} />
          {journey.lessons.map((lesson) => (
            <div key={lesson.id}>
              <LessonHeader lesson={lesson} state={stateOf([lesson], current)} />
              {lesson.skills ? (
                <ol>
                  {lesson.skills.map((skill) =>
                    skill === current ? (
                      <li key={skill.id}>
                        <CurrentSkill skill={skill} unitId={lesson.unitId} last={skill.id === lastId} />
                      </li>
                    ) : (
                      <li key={skill.id}>
                        <OtherSkill skill={skill} unitId={lesson.unitId} last={skill.id === lastId} />
                      </li>
                    ),
                  )}
                </ol>
              ) : (
                <p className="ps-[4.5rem] text-sm text-[#4C6A63] sm:ps-24">
                  تعذر تحميل مهارات هذا الدرس. <Retry onClick={skills.refetch} />
                </p>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function Retry({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`font-bold text-[#0F5C47] underline underline-offset-4 ${FOCUS}`}>
      إعادة المحاولة
    </button>
  );
}

const journeyTitle = ({ week }: Journey) => (week === null ? "مهارات إضافية" : `الأسبوع ${week}`);

function stateOf(lessons: Lesson[], current?: MapSkill): JourneyState {
  if (lessons.every((lesson) => lesson.status === "done")) return "done";
  if (current && lessons.some((lesson) => lesson.skills?.includes(current))) return "now";
  return lessons.every((lesson) => lesson.status === "locked") ? "locked" : "open";
}

const lineColor = (state: JourneyState) => (state === "done" || state === "now" ? WALKED : AHEAD);

function JourneyHeader({ journey, current, first }: { journey: Journey; current?: MapSkill; first: boolean }) {
  const state = stateOf(journey.lessons, current);
  const sum = (count: (lesson: Lesson) => number) => journey.lessons.reduce((n, lesson) => n + count(lesson), 0);
  // Compté sur les skills affichées, pour ne jamais les contredire.
  const total = sum((l) => l.skills?.length ?? l.skills_total);
  const mastered = sum((l) => l.skills?.filter((s) => s.status === "mastered").length ?? l.skills_mastered);
  const note =
    state === "done"
      ? "أحسنت، أتقنت كل مهارات هذا الأسبوع"
      : state === "locked"
        ? `${skillsText(total)}، تُفتح بعد إكمال ما قبلها`
        : `أتقنت ${mastered} من ${total}`;

  return (
    <header className={ROW}>
      <div className={`relative flex justify-center ${first ? "" : "pt-10"}`}>
        <span aria-hidden className={`absolute bottom-0 w-0.5 ${first ? "top-7" : "top-0"}`} style={{ background: lineColor(state) }} />
        <WeekStar week={journey.week} state={state} />
      </div>
      <div className={`pb-2 ${first ? "pt-1" : "pt-11"}`}>
        <h2 className={`text-xl font-extrabold leading-relaxed ${state === "locked" ? "text-[#567069]" : "text-[#12302B]"}`}>
          {journeyTitle(journey)}
        </h2>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#4C6A63]">
          <span>{note}</span>
          {state !== "locked" && total > 0 && (
            <span aria-hidden className="h-1 w-full max-w-56 overflow-hidden rounded-full" style={{ background: AHEAD }}>
              <span className="block h-full rounded-full" style={{ background: WALKED, width: `${(mastered / total) * 100}%` }} />
            </span>
          )}
        </div>
      </div>
    </header>
  );
}

/** Titre de la leçon, au-dessus de ses skills ; la route passe sans s'y arrêter. */
function LessonHeader({ lesson, state }: { lesson: Lesson; state: JourneyState }) {
  return (
    <div className={ROW}>
      <div aria-hidden className="flex justify-center">
        <span className="w-0.5" style={{ background: lineColor(state) }} />
      </div>
      <h3 className="px-3 pb-1 pt-5 text-sm font-bold leading-relaxed text-[#1B7F5C]">
        {lesson.title}
        {state === "done" && <span className="font-normal text-[#4C6A63]">، أكملت هذا الدرس</span>}
      </h3>
    </div>
  );
}

/** Étoile à huit branches des manuscrits : numéro de la semaine. */
function WeekStar({ week, state }: { week: number | null; state: JourneyState }) {
  const [fill, line, text] = {
    done: ["#1B7F5C", "#1B7F5C", "#fff"],
    now: ["#0F5C47", "#0F5C47", "#fff"],
    open: ["#fff", "#1B7F5C", "#0F5C47"],
    locked: ["#fff", "#BFD0C9", "#567069"],
  }[state];
  const squares = (
    <>
      <rect x="12" y="12" width="40" height="40" />
      <rect x="12" y="12" width="40" height="40" transform="rotate(45 32 32)" />
    </>
  );
  return (
    <svg viewBox="0 0 64 64" className="relative h-12 w-12 sm:h-14 sm:w-14" aria-hidden>
      <g fill={fill} stroke={line} strokeWidth="4" strokeLinejoin="round">{squares}</g>
      <g fill={fill}>{squares}</g>
      <text x="32" y="33" textAnchor="middle" dominantBaseline="central" fill={text} fontSize="22" fontWeight="800">
        {week ?? "+"}
      </text>
    </svg>
  );
}

/** Ligne verticale et point d'une skill ; `now` = la route est parcourue jusqu'au point seulement. */
function Rail({ status, now, last }: { status: MapSkill["status"]; now?: boolean; last: boolean }) {
  const done = status === "mastered";
  const dot = now
    ? "h-5 w-5 border-[5px] border-[#0F5C47] bg-white"
    : `h-3.5 w-3.5 border-2 ${status === "locked" ? "border-[#BFD0C9] bg-white" : "border-[#1B7F5C] bg-white"}`;
  return (
    <div aria-hidden className="relative flex items-center justify-center">
      <span className="absolute top-0 h-1/2 w-0.5" style={{ background: done || now ? WALKED : AHEAD }} />
      {!last && <span className="absolute bottom-0 h-1/2 w-0.5" style={{ background: done ? WALKED : AHEAD }} />}
      {done && !now ? (
        <CheckStar checked color={WALKED} className="relative h-8 w-8" />
      ) : (
        <span className={`relative rounded-full ${dot}`} />
      )}
    </div>
  );
}

function OtherSkill({ skill, unitId, last }: { skill: MapSkill; unitId: number; last: boolean }) {
  const locked = skill.status === "locked";
  const mastered = skill.status === "mastered";
  const label = { in_progress: `أتقنت ${pct(skill.mastery)}٪`, available: "مفتوحة", locked: "مقفلة", mastered: "" }[skill.status];
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className={`block leading-relaxed ${locked ? "text-[#567069]" : "font-bold text-[#12302B]"}`}>{skill.name}</span>
        {locked && skill.locked_by.length > 0 && (
          <span className="block text-sm text-[#4C6A63]">أتقن أولًا: {skill.locked_by.map((item) => item.name).join("، ")}</span>
        )}
      </span>
      {mastered ? (
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#FFF1CC] py-1 pe-3 ps-2 text-sm font-extrabold text-[#7A5200]">
          <CheckStar checked color="#D99A1C" className="h-5 w-5" />
          أتقنتها
        </span>
      ) : (
        <span className="shrink-0 text-sm text-[#4C6A63]">{label}</span>
      )}
    </>
  );
  const layout = "my-1 flex min-h-[3.25rem] items-center gap-4 rounded-xl px-3 py-2";
  return (
    <div className={ROW}>
      <Rail status={skill.status} last={last} />
      {locked ? (
        <div className={layout}>{content}</div>
      ) : (
        <Link to={`/learn/${skill.id}`} state={{ unitId }} className={`${layout} ${mastered ? "bg-[#EDF7F2] hover:bg-[#E0F1E8]" : "hover:bg-[#F3F7F5]"} ${FOCUS}`}>{content}</Link>
      )}
    </div>
  );
}

function CurrentSkill({ skill, unitId, last }: { skill: MapSkill; unitId: number; last: boolean }) {
  const mastery = Math.min(100, pct(skill.mastery));
  const started = skill.attempts > 0 || mastery > 0;
  const ref = useRef<HTMLDivElement>(null);
  // Monté à l'arrivée sur la page, au changement de matière et quand la skill en cours
  // change (retour après une maîtrise) : la page s'y place, sauf si elle est déjà bien visible.
  useEffect(() => {
    // Court délai : la page finit d'apparaître, puis l'élève voit le chemin défiler.
    const timer = window.setTimeout(() => {
      const box = ref.current?.getBoundingClientRect();
      if (!box || (box.top >= 96 && box.bottom <= window.innerHeight - 96)) return;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      ref.current?.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
    }, 350);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div ref={ref} className={ROW}>
      <Rail status={skill.status} now last={last} />
      <div className="my-2 rounded-xl bg-[#0F5C47] px-4 py-3 text-white sm:flex sm:items-center sm:gap-6">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-white/85">{started ? `مهارتك الآن، أتقنت ${mastery}٪` : "مهارتك الآن"}</p>
          <b className="block text-balance text-[17px] font-extrabold leading-relaxed">{skill.name}</b>
          {started && (
            <span aria-hidden className="mt-1.5 block h-1 max-w-xs overflow-hidden rounded-full bg-white/25">
              <span className="block h-full rounded-full bg-[#F2C45A]" style={{ width: `${mastery}%` }} />
            </span>
          )}
        </div>
        <Link
          to={`/learn/${skill.id}`}
          state={{ unitId }}
          className="mt-3 grid min-h-11 shrink-0 place-items-center rounded-lg bg-white px-6 text-[15px] font-extrabold text-[#0F5C47] hover:bg-[#E7F2ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:mt-0"
        >
          {started ? "تابع التعلّم" : "ابدأ التعلّم"}
        </Link>
      </div>
    </div>
  );
}
