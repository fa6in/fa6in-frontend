import { useState, type FormEvent } from "react";
import { EditOutlined } from "@ant-design/icons";
import {
  classroomWeek,
  useSetClassroomWeek,
} from "../../Services/Fatin/useTeacherClasses";
import type { TeacherClassroom } from "../../Services/Fatin/types";

// Bornes acceptées par le Backend (PATCH classrooms/{id}/week/).
const MAX_WEEK = 52;

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const QUIET = `min-h-10 rounded-xl px-3 text-sm font-bold text-white hover:bg-white/10 disabled:opacity-60 ${FOCUS}`;

/** Semaine de la classe, telle que le Backend la donne, et de quoi la changer. */
export default function ClassWeek({ classroom }: { classroom: TeacherClassroom }) {
  const { week, fromCalendar } = classroomWeek(classroom);
  const save = useSetClassroomWeek(classroom.id);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");

  const close = () => {
    setDraft(null);
    setError("");
  };
  const send = (value: number | null) => save.mutate(value, { onSuccess: close });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = Number(draft);
    if (!draft || !Number.isInteger(value) || value < 1 || value > MAX_WEEK) {
      setError(`أدخل رقمًا من 1 إلى ${MAX_WEEK}`);
      return;
    }
    send(value);
  };

  if (draft === null) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="text-lg font-bold">
          {week === null
            ? "لم يُحدَّد أسبوع القسم بعد"
            : `القسم الآن في الأسبوع ${week} من البرنامج`}
          {week !== null && fromCalendar && (
            <span className="ms-2 text-sm font-normal text-white/85">(حسب التقويم الدراسي)</span>
          )}
        </p>
        <button
          type="button"
          onClick={() => setDraft(week ? String(week) : "")}
          className={`inline-flex items-center gap-1.5 ${QUIET}`}
        >
          <EditOutlined aria-hidden />
          {week === null ? "تحديد الأسبوع" : "تغيير الأسبوع"}
        </button>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      onKeyDown={(event) => event.key === "Escape" && !save.isPending && close()}
    >
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="class-week" className="text-lg font-bold">
          أسبوع القسم
        </label>
        <input
          id="class-week"
          type="number"
          min={1}
          max={MAX_WEEK}
          autoFocus
          value={draft}
          disabled={save.isPending}
          aria-invalid={!!error}
          aria-describedby={error ? "class-week-error" : undefined}
          onChange={(event) => {
            setDraft(event.target.value);
            setError("");
          }}
          className={`h-10 w-20 rounded-xl bg-white px-3 text-center font-bold tabular-nums text-[#12302B] ${FOCUS}`}
        />
        <button
          type="submit"
          disabled={save.isPending}
          className={`min-h-10 rounded-xl bg-white px-4 text-sm font-extrabold text-[#0F5C47] hover:bg-[#E3F4EC] disabled:opacity-60 ${FOCUS}`}
        >
          {save.isPending ? "جارٍ الحفظ…" : "حفظ"}
        </button>
        {!fromCalendar && classroom.calendar_week != null && (
          <button type="button" disabled={save.isPending} onClick={() => send(null)} className={QUIET}>
            اتباع التقويم (الأسبوع {classroom.calendar_week})
          </button>
        )}
        <button type="button" disabled={save.isPending} onClick={close} className={QUIET}>
          إلغاء
        </button>
      </div>
      {error && (
        <p id="class-week-error" role="alert" className="mt-2 text-sm font-bold text-[#FFD9D4]">
          {error}
        </p>
      )}
    </form>
  );
}
