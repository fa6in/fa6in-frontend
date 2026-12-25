import type { LevelSubjectState } from "./useLevelSubject";
import { Field } from "./contentUi";

type Props = { state: LevelSubjectState; subject: string; onSubject: (subject: string) => void; disabled?: boolean };

/** Deux champs côte à côte (à placer dans une grille) : niveau, puis matière de ce niveau. */
export default function LevelSubjectFields({ state, subject, onSubject, disabled }: Props) {
  const { levels, levelId, subjects, setPickedLevel } = state;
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
