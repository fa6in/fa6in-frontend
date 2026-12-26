import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useProgressSummary, useStudentHome } from "../../Services/Fatin/useStudentLearning";
import type { StudentHome } from "../../Services/Fatin/types";
import { useFatinChrome } from "../../ui/FatinChrome";
import { CheckStar, EmptyNote, Loading } from "./fatinStudentUi";
import LessonPath from "./LessonPath";

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C47]";

// Accueil élève : les skills des leçons publiées, matière par matière, une « رحلة » par semaine.
export default function FatinStudentHome() {
  useFatinChrome({ subtitle: "مرحبا بك" });
  const { data, isLoading, isError, refetch } = useStudentHome();
  // La matière est dans l'URL : on y revient après une leçon.
  const [params, setParams] = useSearchParams();
  const picked = Number(params.get("subject"));

  if (isError && !data)
    return (
      <div className="px-4 lg:px-7">
        <EmptyNote>
          تعذر تحميل صفحتك.{" "}
          <button type="button" onClick={() => refetch()} className={`font-bold text-[#0F5C47] underline underline-offset-4 ${FOCUS}`}>
            إعادة المحاولة
          </button>
        </EmptyNote>
      </div>
    );
  if (isLoading || !data) return <Loading />;

  const { resume, suggestion, stats } = data;
  // Les matières qui ont des leçons d'abord.
  const subjects = [...data.subjects].sort((a, b) => Number(b.skills_total > 0) - Number(a.skills_total > 0));
  const withLessons = subjects.filter((s) => s.skills_total > 0);
  // Par défaut, la matière en cours.
  const selected = (withLessons.find((s) => s.id === picked) ?? withLessons.find((s) => s.id === resume?.subject.id) ?? withLessons[0])?.id;

  if (selected === undefined)
    return (
      <div className="px-4 lg:px-7">
        <EmptyNote>لا توجد دروس منشورة لسنتك الدراسية بعد.</EmptyNote>
      </div>
    );

  return (
    <div className="grid gap-4 px-4 pb-8 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start lg:px-7" dir="rtl">
      {/* Ordinateur : reste visible sous l'en-tête ; défile seule si l'écran est trop bas. */}
      <div className="no-scrollbar min-w-0 space-y-4 lg:sticky lg:top-[5.5rem] lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto">
        <Stats stats={stats} />
        <Subjects subjects={subjects} selected={selected} onSelect={(id) => setParams({ subject: String(id) }, { replace: true })} />
      </div>
      <div className="min-w-0 space-y-4">
        {suggestion && selected === resume?.subject.id && (
          <Link to={`/learn/${suggestion.skill.id}`} className={`block rounded-2xl border border-[#E8CF92] bg-[#FFF9EA] px-5 py-3 text-[#12302B] hover:bg-[#FFF3D6] ${FOCUS}`}>
            راجع أولًا <b>«{suggestion.skill.name}»</b>، فهي تساعدك على مهارتك الحالية.
          </Link>
        )}
        <LessonPath key={selected} subjectId={selected} resume={resume} />
      </div>
    </div>
  );
}

const WEEKDAY = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];

/** Régularité (7 derniers jours réels), puis réponses du jour et skills maîtrisées. */
function Stats({ stats }: { stats: StudentHome["stats"] }) {
  const { streak_days: streak, attempts_today: today, mastered_skills: mastered } = stats;
  // La série compte jusqu'à hier tant que l'élève n'a pas répondu aujourd'hui.
  const title =
    streak === 0
      ? "ابدأ التعلّم اليوم"
      : streak === 1
        ? today > 0 ? "بدأت التعلّم اليوم" : "تعلّمت أمس"
        : `تعلّمت ${streak === 2 ? "يومين متتاليين" : `${streak} ${streak <= 10 ? "أيام متتالية" : "يومًا متتاليًا"}`}`;
  const hint = streak === 0 ? "أجب عن تمرين واحد لتبدأ." : today > 0 ? "أحسنت، عد غدًا لتواصل." : "أجب عن تمرين اليوم لتواصل.";
  return (
    <section aria-label="نشاطي" className="rounded-[20px] bg-white p-4">
      <h2 className="text-lg font-extrabold leading-relaxed text-[#12302B]">
        {title}
      </h2>
      <p className="text-sm text-[#4C6A63]">{hint}</p>
      <Week />
      <dl className="mt-4 grid grid-cols-2 gap-x-4 border-t border-[#E3ECE8] pt-3">
        <Figure label="إجاباتك اليوم" value={today} />
        <Figure label="مهارات أتقنتها في كل المواد" value={mastered} />
      </dl>
    </section>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col justify-between gap-1">
      <dt className="text-[13px] leading-5 text-[#4C6A63]">{label}</dt>
      <dd className="text-2xl font-extrabold leading-tight text-[#0F5C47]">{value}</dd>
    </div>
  );
}

/** Une étoile par jour (le même motif que les semaines du parcours), pleine si l'élève a répondu. */
function Week() {
  const { data, isError } = useProgressSummary();
  if (isError && !data) return null;
  const days = data?.weekly_activity ?? [];
  return (
    <ol aria-label="آخر سبعة أيام" className="mt-3 grid min-h-14 max-w-sm grid-cols-7">
      {days.map((day, i) => {
        const active = day.attempts > 0;
        const isToday = i === days.length - 1;
        const name = new Date(`${day.date}T12:00:00`);
        return (
          <li key={day.date} className="flex flex-col items-center gap-1">
            <CheckStar checked={active} color={active ? "#1B7F5C" : isToday ? "#0F5C47" : "#C9D8D2"} className="h-8 w-8" />
            <span aria-hidden className={`text-xs ${isToday ? "font-extrabold text-[#0F5C47]" : "text-[#4C6A63]"}`}>
              {isToday ? "اليوم" : WEEKDAY[name.getDay()]}
            </span>
            <span className="sr-only">
              {isToday ? "اليوم" : name.toLocaleDateString("ar", { weekday: "long" })}: {active ? "تعلّمت" : "لم تتعلّم"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Choix de la matière : liste sur grand écran, bande défilante sur mobile. */
function Subjects({ subjects, selected, onSelect }: { subjects: StudentHome["subjects"]; selected: number; onSelect: (id: number) => void }) {
  const nav = useRef<HTMLElement>(null);
  // Bande mobile : la matière choisie peut être hors de vue. Seule la bande défile, pas la page.
  useEffect(() => {
    const button = nav.current?.querySelector('[aria-pressed="true"]');
    if (!nav.current || !button) return;
    const strip = nav.current.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    nav.current.scrollBy({ left: box.left + box.width / 2 - (strip.left + strip.width / 2) });
  }, [selected]);

  return (
    <nav ref={nav} aria-label="موادي" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 lg:mx-0 lg:flex-col lg:rounded-[20px] lg:bg-white lg:p-3">
      {subjects.map((subject) => {
        const active = subject.id === selected;
        const empty = subject.skills_total === 0;
        return (
          <button
            key={subject.id}
            type="button"
            disabled={empty}
            aria-pressed={active}
            onClick={() => onSelect(subject.id)}
            className={`flex shrink-0 items-center justify-between gap-3 whitespace-nowrap rounded-2xl px-4 py-2.5 text-start ${FOCUS} ${
              active ? "bg-[#0F5C47] text-white" : empty ? "bg-white text-[#6B857D]" : "bg-white text-[#12302B] hover:bg-[#EAF6F0]"
            }`}
          >
            <b className="text-[15px]">{subject.name}</b>
            <span className={`text-xs ${active ? "text-white" : "text-[#4C6A63]"}`}>
              {empty ? "قريبًا" : `${subject.skills_mastered} من ${subject.skills_total}`}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
