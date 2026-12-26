import { useState } from "react";
import { FiUsers } from "react-icons/fi";
import { ClassroomFormDialog } from "../ClassroomDialogs";
import type { LevelSubjectState } from "./useLevelSubject";
import { Field } from "./contentUi";

type Props = { state: LevelSubjectState; subject: string; onSubject: (subject: string) => void; disabled?: boolean };

/**
 * Deux champs côte à côte (à placer dans une grille) : niveau, puis matière de ce niveau.
 * Sans classe, l'enseignant n'a aucun niveau : on lui propose d'en créer une ici même.
 */
export default function LevelSubjectFields({ state, subject, onSubject, disabled }: Props) {
  const { levels, levelId, subjects, setPickedLevel, needsClass } = state;
  const [creating, setCreating] = useState(false);

  if (needsClass)
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#FFF4D6] p-4 sm:col-span-2">
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-lg text-[#8A5A00]">
          <FiUsers />
        </span>
        <div className="min-w-[12rem] flex-1">
          <b className="block text-[#12302B]">أنشئ قسمًا أولًا</b>
          <p className="text-sm text-[#4C6A63]">ليس لديك قسم نشط. ستظهر هنا مستويات أقسامك وموادها بعد إنشاء القسم.</p>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setCreating(true)}
          className="rounded-full bg-[#0F5C47] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#0B4737] disabled:opacity-60"
        >
          إنشاء قسم
        </button>
        {creating && <ClassroomFormDialog onClose={() => setCreating(false)} />}
      </div>
    );

  return (
    <>
      <Field label="المستوى">
        <select
          className="fatin-field"
          value={levelId ?? ""}
          disabled={disabled}
          onChange={(event) => {
            setPickedLevel(Number(event.target.value) || null);
            onSubject("");
          }}
        >
          <option value="" disabled>اختر المستوى</option>
          {levels.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </Field>
      <Field label="المادة">
        <select className="fatin-field" value={subject} disabled={disabled || levelId === undefined} onChange={(event) => onSubject(event.target.value)}>
          <option value="">{levelId === undefined ? "اختر المستوى أولًا" : "اختر المادة"}</option>
          {subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </Field>
    </>
  );
}
