import { useState } from "react";
import { API_ENDPOINTS } from "../../../api/endpoints";
import { useContentSave, useSkillErrors } from "../../../Services/Fatin/useTeacherContent";
import type { CSkill, CSkillError, ErrorCategory } from "../../../Services/Fatin/types";
import FatinModal from "../../../ui/FatinModal";
import { ERROR_COLOR, ERROR_LABEL } from "../../Student/fatinStudentUi";
import { Field, nextCode } from "./contentUi";

const CATEGORIES: ErrorCategory[] = ["concept", "procedure", "careless"];
const SEVERITIES: { id: CSkillError["severity_level"]; label: string }[] = [
  { id: "low", label: "منخفضة" },
  { id: "medium", label: "متوسطة" },
  { id: "high", label: "عالية" },
];

const EMPTY = {
  category: "concept" as ErrorCategory,
  error_type: "",
  root_cause: "",
  severity_level: "medium" as CSkillError["severity_level"],
  feedback_message: "",
};

/** Catalogue des erreurs fréquentes d'une skill : liste, ajout, modification, suppression. */
export default function SkillErrorsDialog({ skill, onClose }: { skill: CSkill; onClose: () => void }) {
  const { data: errors = [], isLoading, isError } = useSkillErrors(skill.id);
  const save = useContentSave();
  const [editing, setEditing] = useState<CSkillError | "new" | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY);

  const open = (item: CSkillError | "new") => {
    setForm(item === "new" ? EMPTY : { ...item, feedback_message: item.feedback_message ?? "" });
    setEditing(item);
  };

  const submit = () => {
    const data = {
      category: form.category,
      error_type: form.error_type.trim(),
      root_cause: form.root_cause.trim(),
      severity_level: form.severity_level,
      feedback_message: form.feedback_message.trim(),
    };
    save.mutate(
      editing === "new"
        ? {
            method: "post",
            url: API_ENDPOINTS.assessment.errors,
            data: { ...data, skill: skill.id, code: nextCode(`${skill.code.replace(/^SK-/, "ERR-")}-`, errors.map((item) => item.code)) },
            success: "تمت إضافة الخطأ",
          }
        : { method: "patch", url: API_ENDPOINTS.assessment.errorDetail(editing!.id), data, success: "تم حفظ الخطأ" },
      { onSuccess: () => setEditing(null) },
    );
  };

  if (editing) {
    return (
      <FatinModal
        open
        title={editing === "new" ? "خطأ شائع جديد" : "تعديل الخطأ الشائع"}
        subtitle={skill.name}
        onClose={() => setEditing(null)}
        cancelText="رجوع"
        okText="حفظ"
        loading={save.isPending}
        disableOk={!form.error_type.trim() || !form.root_cause.trim()}
        onOk={submit}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="نوع الخطأ">
            <select className="fatin-field" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as ErrorCategory })}>
              {CATEGORIES.map((item) => <option key={item} value={item}>{ERROR_LABEL[item]}</option>)}
            </select>
          </Field>
          <Field label="الخطورة">
            <select className="fatin-field" value={form.severity_level} onChange={(event) => setForm({ ...form, severity_level: event.target.value as CSkillError["severity_level"] })}>
              {SEVERITIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </Field>
          <Field label="الخطأ *" className="sm:col-span-2">
            <input className="fatin-field" maxLength={500} value={form.error_type} placeholder="يجمع المقامين عند جمع الكسور" onChange={(event) => setForm({ ...form, error_type: event.target.value })} />
          </Field>
          <Field label="سببه *" className="sm:col-span-2">
            <textarea className="fatin-field h-16" value={form.root_cause} placeholder="لا يدرك أن المقام يدل على حجم الأجزاء" onChange={(event) => setForm({ ...form, root_cause: event.target.value })} />
          </Field>
          <Field label="رسالة المساعدة للتلميذ" className="sm:col-span-2">
            <textarea className="fatin-field h-16" value={form.feedback_message} placeholder="المقام لا يتغير، اجمع البسطين فقط" onChange={(event) => setForm({ ...form, feedback_message: event.target.value })} />
            <p className="mt-1 text-xs text-[#4C6A63]">إن تركتها فارغة، يرى التلميذ سبب الخطأ بدلًا منها.</p>
          </Field>
        </div>
      </FatinModal>
    );
  }

  return (
    <FatinModal open title="الأخطاء الشائعة" subtitle={skill.name} onClose={onClose} cancelText="إغلاق" okText="+ إضافة خطأ" disableOk={isLoading || isError} onOk={() => open("new")}>
      <p className="mb-3 text-sm text-[#4C6A63]">
        عند إجابة خاطئة، يرى التلميذ رسالة الخيار الذي اختاره. وإن لم تكن له رسالة، يرى رسالة أول خطأ هنا من النوع نفسه.
      </p>
      {isLoading && <p className="py-4 text-center text-sm text-[#4C6A63]">جارٍ التحميل...</p>}
      {isError && <p className="py-4 text-center text-sm text-[#B3392F]">تعذر تحميل الأخطاء.</p>}
      {!isLoading && !isError && errors.length === 0 && <p className="py-4 text-center text-sm text-[#4C6A63]">لا أخطاء مسجلة لهذه المهارة بعد.</p>}
      <ul className="space-y-2">
        {[...errors].sort((a, b) => a.id - b.id).map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-3 rounded-xl bg-[#F3F7F5] px-3 py-2.5">
            <div className="min-w-0 text-sm">
              <span className="text-xs font-bold" style={{ color: ERROR_COLOR[item.category] }}>{ERROR_LABEL[item.category]}</span>
              <p className="font-bold text-[#12302B]">{item.error_type}</p>
              <p className="text-xs text-[#4C6A63]">{item.feedback_message || item.root_cause}</p>
            </div>
            {removing === item.id ? (
              <span className="flex shrink-0 gap-2 text-xs font-bold">
                <button
                  type="button"
                  disabled={save.isPending}
                  className="text-[#B3392F]"
                  onClick={() =>
                    save.mutate(
                      { method: "delete", url: API_ENDPOINTS.assessment.errorDetail(item.id), success: "تم حذف الخطأ" },
                      { onSuccess: () => setRemoving(null) },
                    )
                  }
                >
                  تأكيد الحذف
                </button>
                <button type="button" className="text-[#4C6A63]" onClick={() => setRemoving(null)}>تراجع</button>
              </span>
            ) : (
              <span className="flex shrink-0 gap-2">
                <button type="button" onClick={() => open(item)} aria-label={`تعديل ${item.error_type}`}>✎</button>
                <button type="button" className="text-[#C4564A]" onClick={() => setRemoving(item.id)} aria-label={`حذف ${item.error_type}`}>⌫</button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </FatinModal>
  );
}
