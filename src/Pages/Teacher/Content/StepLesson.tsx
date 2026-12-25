import { useEffect, useMemo, useState } from "react";
import { API_ENDPOINTS } from "../../../api/endpoints";
import {
  byOrder,
  nextOrder,
  useContentLesson,
  useContentLessons,
  useContentSave,
  useContentUnit,
} from "../../../Services/Fatin/useTeacherContent";
import type { CLesson } from "../../../Services/Fatin/types";
import FatinModal from "../../../ui/FatinModal";
import { Field, StepFooter, UNPUBLISH_LESSON_TEXT, nextCode } from "./contentUi";
import { bookExerciseLabel } from "./importDraft";

type Props = {
  unitId: number;
  lessonId: number | null;
  /** null = quitter la leçon choisie (nouvelle leçon, ou leçon supprimée). */
  onPick: (lessonId: number | null) => void;
  onSelect: (lessonId: number) => void;
  onBack: () => void;
};

// Étape 2 : choisir une leçon existante de l'unité ou en créer une.
export default function StepLesson({ unitId, lessonId, onPick, onSelect, onBack }: Props) {
  const { data: unit } = useContentUnit(unitId);
  const { data: lessonsData } = useContentLessons(unitId);
  const lessons = useMemo(() => [...(lessonsData ?? [])].sort(byOrder), [lessonsData]);
  const save = useContentSave();
  const [confirm, setConfirm] = useState<{ action: "delete" | "unpublish"; lesson: CLesson } | null>(null);
  const { data: currentDetail } = useContentLesson(lessonId);
  const current = currentDetail ?? lessons.find((lesson) => lesson.id === lessonId);
  const [form, setForm] = useState({
    code: "",
    title: "",
    description: "",
    programme_ref: "",
    week: "",
    programme_weeks: [] as number[],
    book_exercises: "",
  });
  const [weekInput, setWeekInput] = useState("");

  const addWeek = () => {
    const value = Number(weekInput);
    if (weekInput.trim() && Number.isFinite(value) && value > 0 && !form.programme_weeks.includes(value)) {
      setForm({ ...form, programme_weeks: [...form.programme_weeks, value].sort((a, b) => a - b) });
    }
    setWeekInput("");
  };
  const removeWeek = (value: number) => setForm({ ...form, programme_weeks: form.programme_weeks.filter((item) => item !== value) });

  useEffect(() => {
    if (current) {
      setForm({
        code: current.code,
        title: current.title,
        description: current.description ?? "",
        programme_ref: current.programme_ref ?? "",
        week: current.week != null ? String(current.week) : "",
        programme_weeks: current.programme_weeks ?? [],
        book_exercises: (current.book_exercises ?? []).map(bookExerciseLabel).join("، "),
      });
    } else if (unit) {
      setForm({
        code: nextCode(`${unit.code}-L`, lessons.map((lesson) => lesson.code)),
        title: "",
        description: "",
        programme_ref: "",
        week: "",
        programme_weeks: [],
        book_exercises: "",
      });
    }
  }, [current, unit, lessons]);

  const submit = () => {
    const data = {
      code: form.code,
      title: form.title,
      description: form.description,
      programme_ref: form.programme_ref,
      week: form.week.trim() ? Number(form.week) : null,
      programme_weeks: form.programme_weeks,
      // Une entrée dont le libellé n'a pas changé garde son objet d'origine
      // (page, nombre de questions, raison d'omission…) au lieu de devenir un simple texte.
      book_exercises: form.book_exercises
        .split(/[،,]/)
        .map((item) => item.trim())
        .filter(Boolean)
        .map((label) => (current?.book_exercises ?? []).find((item) => bookExerciseLabel(item) === label) ?? label),
      unit: unitId,
      ...(current ? {} : { order_index: nextOrder(lessons) }),
    };
    save.mutate(
      current
        ? { method: "patch", url: API_ENDPOINTS.content.lessonDetail(current.id), data, success: "تم حفظ الدرس" }
        : { method: "post", url: API_ENDPOINTS.curriculum.lessons, data, success: "تم إنشاء الدرس" },
      { onSuccess: (saved: { id: number }) => onSelect(saved.id) },
    );
  };

  const runConfirm = () => {
    if (!confirm) return;
    const { action, lesson } = confirm;
    const url = API_ENDPOINTS.content.lessonDetail(lesson.id);
    save.mutate(
      action === "delete"
        ? { method: "delete", url, success: "تم حذف الدرس" }
        : { method: "patch", url, data: { is_published: false }, success: "أُلغي نشر الدرس" },
      {
        onSuccess: () => {
          setConfirm(null);
          if (action === "delete" && lesson.id === lessonId) onPick(null);
        },
      },
    );
  };

  return (
    <div>
      {lessons.length > 0 && (
        <div className="mb-4">
          <p className="mb-2 text-sm font-bold text-[#4C6A63]">دروس الوحدة</p>
          <ol className="space-y-2">
            {lessons.map((lesson) => (
              <li
                key={lesson.id}
                className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border px-3 py-1.5 text-sm ${lesson.id === lessonId ? "border-[#0F5C47] bg-[#E7F2ED]" : "border-[#E7F2ED] bg-white"}`}
              >
                <button type="button" onClick={() => onPick(lesson.id)} className="min-w-[40%] flex-1 py-1 text-start sm:min-w-0">
                  <b className="me-2 text-[#0F5C47]"><bdi>{lesson.code}</bdi></b>
                  {lesson.title}
                </button>
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${lesson.is_published ? "bg-[#E7F6EE] text-[#1B7F5C]" : "bg-[#FBF6E8] text-[#8A5A00]"}`}>
                  {lesson.is_published ? "منشور" : "مسودة"}
                </span>
                {lesson.is_published && (
                  <button type="button" onClick={() => setConfirm({ action: "unpublish", lesson })} className="px-1 text-xs font-bold text-[#8A5A00] hover:underline">
                    إلغاء النشر
                  </button>
                )}
                <button type="button" onClick={() => setConfirm({ action: "delete", lesson })} className="px-1 text-[#C4564A]" aria-label={`حذف ${lesson.title}`} title="حذف الدرس">⌫</button>
              </li>
            ))}
          </ol>
          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#4C6A63]">{lessonId ? "تعديل الدرس المختار" : "أو أنشئ درسًا جديدًا"}</p>
            {lessonId && (
              <button type="button" onClick={() => onPick(null)} className="rounded-full border border-[#0F5C47] px-3 py-1 text-xs font-extrabold text-[#0F5C47]">
                + درس جديد
              </button>
            )}
          </div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="رمز الدرس">
          <input className="fatin-field" dir="ltr" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} />
        </Field>
        <Field label="عنوان الدرس">
          <input className="fatin-field" value={form.title} placeholder="جمع الكسور المتشابهة" onChange={(event) => setForm({ ...form, title: event.target.value })} />
        </Field>
        <Field label="الوصف" className="sm:col-span-2">
          <textarea className="fatin-field h-20" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </Field>
        <Field label="مرجع البرنامج">
          <input className="fatin-field" dir="ltr" value={form.programme_ref} placeholder="مثال: P2-U1-L1" onChange={(event) => setForm({ ...form, programme_ref: event.target.value })} />
        </Field>
        <Field label="الأسبوع *">
          <input className="fatin-field" type="number" min={1} value={form.week} onChange={(event) => setForm({ ...form, week: event.target.value })} />
        </Field>
        <Field group label="أسابيع البرنامج" className="sm:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            {form.programme_weeks.map((value) => (
              <span key={value} className="flex items-center gap-1 rounded-full bg-[#E7F2ED] px-3 py-1 text-sm font-bold text-[#0F5C47]">
                أسبوع {value}
                <button type="button" onClick={() => removeWeek(value)} className="text-[#C4564A]" aria-label={`حذف أسبوع ${value}`}>⌫</button>
              </span>
            ))}
            <input
              className="fatin-field w-28"
              type="number"
              min={1}
              dir="ltr"
              value={weekInput}
              placeholder="+ أسبوع"
              onChange={(event) => setWeekInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addWeek();
                }
              }}
              onBlur={addWeek}
            />
          </div>
        </Field>
        <Field label="تمارين الكتاب (مفصولة بفواصل)" className="sm:col-span-2">
          <input className="fatin-field" value={form.book_exercises} placeholder="ص12-ت1، ص13-ت2" onChange={(event) => setForm({ ...form, book_exercises: event.target.value })} />
        </Field>
      </div>
      <StepFooter
        onBack={onBack}
        onNext={submit}
        loading={save.isPending}
        disabled={!form.code.trim() || !form.title.trim() || !form.week.trim()}
        blockedReason="أدخل رمز الدرس وعنوانه والأسبوع."
        nextLabel="حفظ ← الأهداف"
      />

      <FatinModal
        open={confirm !== null}
        title={confirm?.action === "delete" ? "حذف الدرس؟" : "إلغاء نشر الدرس؟"}
        subtitle={confirm ? `${confirm.lesson.code} · ${confirm.lesson.title}` : ""}
        onClose={() => setConfirm(null)}
        okText={confirm?.action === "delete" ? "حذف نهائيًا" : "إلغاء النشر"}
        cancelText="رجوع"
        loading={save.isPending}
        onOk={runConfirm}
      >
        <p className="text-sm leading-relaxed text-[#4C6A63]">
          {confirm?.action === "delete"
            ? "ستُحذف أهدافه ومهاراته وقطعه، ومعها إجابات التلاميذ وتقدّمهم فيه. لا يمكن التراجع. إن أردت إخفاءه فقط، ألغِ نشره."
            : UNPUBLISH_LESSON_TEXT}
        </p>
      </FatinModal>
    </div>
  );
}
