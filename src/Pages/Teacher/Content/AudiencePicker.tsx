import { useId, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { FiCheck, FiGlobe, FiUsers } from "react-icons/fi";
import { AR_CLASSES, AR_STUDENTS, arCount } from "../../../utils/arabicCount";
import type { AudienceState } from "./useAudience";

type Props = {
  state: AudienceState;
  hasSubject: boolean;
  /** Niveau de la matière choisie, nommé dans les choix. */
  levelName?: string;
  /** Classes déjà affectées à l'unité (pour reconnaître celles d'un autre enseignant). */
  assigned?: { id: number; name: string }[];
};

/** « لمن تظهر الوحدة؟ » : l'enseignant choisit parmi ses classes ; l'administrateur peut aussi viser tout le niveau. */
export default function AudiencePicker({ state, hasSubject, levelName, assigned = [] }: Props) {
  const name = useId();
  const { classes, audience, setAudience, isLoading, isError, isTeacher, changed } = state;
  // Le Backend refuse toute liste contenant la classe d'un autre enseignant :
  // on la montre sans permettre de la modifier.
  const foreign =
    isTeacher && !changed && !isLoading && !isError ? assigned.filter((item) => !classes.some((mine) => mine.id === item.id)) : [];

  let body;
  if (isLoading) body = <p className="text-sm text-[#4C6A63]">جارٍ تحميل الأقسام…</p>;
  else if (isError)
    body = (
      <p className="text-sm text-[#B3392F]">
        تعذر تحميل أقسامك.{" "}
        <button type="button" onClick={() => state.refetch()} className="font-bold underline">إعادة المحاولة</button>
      </p>
    );
  else if (isTeacher && state.noClasses)
    body = <p className="text-sm text-[#4C6A63]">لا أقسام نشطة لك. <Link to="/classes" className="font-bold text-[#0F5C47] underline underline-offset-4">أنشئ قسمًا</Link> أولًا لتخصص له الوحدة.</p>;
  else if (!hasSubject) body = <p className="text-sm text-[#4C6A63]">اختر المستوى والمادة أولًا.</p>;
  else if (foreign.length > 0)
    body = (
      <p className="text-sm text-[#4C6A63]">
        مخصصة للأقسام: <b className="text-[#12302B]">{assigned.map((item) => item.name).join("، ")}</b>. لا يمكنك تغييرها لأن بعضها ليس من أقسامك النشطة.
      </p>
    );
  else {
    const chosen = classes.filter((item) => audience.ids.includes(item.id));
    const students = chosen.reduce((total, item) => total + item.students_count, 0);
    const allChosen = chosen.length === classes.length;
    // Unité ancienne sans classe : l'enseignant la voit telle quelle, et peut la limiter à ses classes.
    const wholeLevel = isTeacher && audience.all;
    body = (
      <>
        {!isTeacher && (
          <div className="mb-4 grid gap-2 sm:grid-cols-2">
            <Choice
              name={name}
              icon={<FiUsers aria-hidden />}
              title="أقسام محددة"
              hint={classes.length ? "تلاميذ الأقسام التي تختارها فقط" : `لا أقسام في ${levelName ?? "هذا المستوى"}`}
              checked={!audience.all}
              disabled={!classes.length}
              onSelect={() => setAudience({ all: false, ids: classes.map((item) => item.id) })}
            />
            <Choice
              name={name}
              icon={<FiGlobe aria-hidden />}
              title={`كل تلاميذ ${levelName ?? "المستوى"}`}
              hint="في جميع الأقسام"
              checked={audience.all}
              onSelect={() => setAudience({ all: true, ids: [] })}
            />
          </div>
        )}

        {wholeLevel && (
          <p className="mb-3 rounded-xl bg-[#FFF4D6] px-3 py-2.5 text-sm text-[#12302B]">
            لم تُحدَّد أقسام لهذه الوحدة، فهي لكل تلاميذ {levelName ?? "المستوى"}.{" "}
            {classes.length ? "اختر أقسامك لتقتصر عليهم." : "لا أقسام لك في هذا المستوى."}
          </p>
        )}

        {(!audience.all || wholeLevel) && classes.length > 0 && (
          <>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-2">
              {classes.length > 1 && (
                <ClassTile
                  title={isTeacher ? "كل أقسامي" : "كل الأقسام"}
                  hint={arCount(classes.length, AR_CLASSES)}
                  checked={allChosen}
                  onToggle={() => setAudience({ all: false, ids: allChosen ? [] : classes.map((item) => item.id) })}
                />
              )}
              {classes.map((item) => {
                const checked = audience.ids.includes(item.id);
                return (
                  <ClassTile
                    key={item.id}
                    title={item.name}
                    hint={arCount(item.students_count, AR_STUDENTS, "لا تلاميذ بعد")}
                    checked={checked}
                    onToggle={() =>
                      setAudience({ all: false, ids: checked ? audience.ids.filter((id) => id !== item.id) : [...audience.ids, item.id] })
                    }
                  />
                );
              })}
            </div>
            {!wholeLevel && (
              <p role="status" className={`mt-2 text-sm ${chosen.length ? "text-[#4C6A63]" : "font-bold text-[#B3392F]"}`}>
                {chosen.length
                  ? `ستظهر لـ: ${arCount(chosen.length, AR_CLASSES)} · ${arCount(students, AR_STUDENTS, "لا تلاميذ بعد")}`
                  : "اختر قسمًا واحدًا على الأقل"}
              </p>
            )}
          </>
        )}
      </>
    );
  }

  return (
    <fieldset className="min-w-0 py-2 sm:col-span-2">
      <legend className="float-start mb-3 w-full">
        <span className="block text-base font-extrabold text-[#12302B]">لمن تظهر الوحدة؟</span>
        <span className="block text-sm text-[#4C6A63]">لا يراها التلاميذ قبل نشرها.</span>
      </legend>
      <div className="clear-both">{body}</div>
    </fieldset>
  );
}

const FOCUS_WITHIN =
  "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#0F5C47]";

function ClassTile({ title, hint, checked, onToggle }: { title: string; hint: string; checked: boolean; onToggle: () => void }) {
  return (
    <label
      className={`relative flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors ${FOCUS_WITHIN} ${
        checked ? "border-[#0F5C47] bg-[#E7F2ED]" : "border-[#CFE0DA] bg-white hover:bg-[#F3F7F5]"
      }`}
    >
      <input type="checkbox" className="sr-only" checked={checked} onChange={onToggle} />
      <span
        aria-hidden
        className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border text-sm ${
          checked ? "border-[#0F5C47] bg-[#0F5C47] text-white" : "border-[#8CA39C] bg-white text-transparent"
        }`}
      >
        <FiCheck strokeWidth={3} />
      </span>
      <span className="min-w-0">
        <b className="block break-words text-[#12302B]"><bdi>{title}</bdi></b>
        <span className="block text-xs text-[#4C6A63]">{hint}</span>
      </span>
    </label>
  );
}

function Choice({
  name,
  icon,
  title,
  hint,
  checked,
  disabled,
  onSelect,
}: {
  name: string;
  icon: ReactNode;
  title: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={`relative flex items-center gap-3 rounded-2xl border p-3 transition-colors ${FOCUS_WITHIN} ${
        checked ? "border-[#0F5C47] bg-[#E7F2ED]" : "border-[#CFE0DA] bg-white"
      } ${disabled ? "cursor-not-allowed" : checked ? "cursor-pointer" : "cursor-pointer hover:bg-[#F3F7F5]"}`}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} disabled={disabled} onChange={onSelect} />
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg ${
          checked ? "bg-[#0F5C47] text-white" : disabled ? "bg-[#F3F7F5] text-[#8CA39C]" : "bg-[#E7F2ED] text-[#0F5C47]"
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <b className={`block ${disabled ? "text-[#4C6A63]" : "text-[#12302B]"}`}>{title}</b>
        <span className="block text-xs leading-relaxed text-[#4C6A63]">{hint}</span>
      </span>
      <span
        aria-hidden
        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${checked ? "border-[#0F5C47]" : "border-[#8CA39C]"} ${disabled ? "opacity-40" : ""}`}
      >
        {checked && <span className="h-2.5 w-2.5 rounded-full bg-[#0F5C47]" />}
      </span>
    </label>
  );
}
