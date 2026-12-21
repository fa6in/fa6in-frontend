import { useCallback, useMemo, useState } from "react";
import { Select } from "antd";
import type { TeacherClassroom } from "../../../Services/Fatin/types";
import { useAdminClassrooms, useClassroomSave, useUsersByRole, type ClassroomBody } from "../../../Services/Fatin/useClassroomAdmin";
import { useGetLevels } from "../../../Services/Curriculum/Levels/useGetLevels";
import { useGetWilaya } from "../../../Services/Admin/Student/useGetWilaya";
import { apiErrorText } from "../../../Services/Fatin/apiErrorText";
import FatinModal from "../../../ui/FatinModal";
import { useFatinChrome, useFatinQuery } from "../../../ui/FatinChrome";
import { personName } from "../../../ui/fatinDashboardUi";
import { Loading } from "../../Student/fatinStudentUi";
import { Field, Pill } from "../../Teacher/Content/contentUi";

type Form = {
  name: string;
  level: number | null;
  school: string;
  wilaya: number | null;
  teachers: number[];
  students: number[];
};

const EMPTY_FORM: Form = { name: "", level: null, school: "", wilaya: null, teachers: [], students: [] };

type StatusTab = "active" | "inactive" | "all";

// Gestion des classes (administrateur) : créer une classe, lui rattacher
// ses enseignants et ses élèves. Un enseignant ne voit ensuite que ses classes.
export default function FatinAdminClasses() {
  const query = useFatinQuery();
  const [tab, setTab] = useState<StatusTab>("active");
  const { data: classrooms = [], isLoading, isError } = useAdminClassrooms();
  const { data: levels = [] } = useGetLevels();
  const { data: wilayas = [] } = useGetWilaya();
  const teachers = useUsersByRole("teacher");
  const students = useUsersByRole("student");
  const save = useClassroomSave();

  const [editor, setEditor] = useState<TeacherClassroom | "new" | null>(null);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<{ classroom: TeacherClassroom; mode: "delete" | "toggle" } | null>(null);

  const openNew = useCallback(() => {
    setForm(EMPTY_FORM);
    setErrors({});
    setEditor("new");
  }, []);
  const activeCount = classrooms.filter((c) => c.is_active).length;
  useFatinChrome({ subtitle: `${activeCount} قسمًا نشطًا`, actionLabel: "+ قسم جديد", onAction: openNew });

  const teacherName = useMemo(() => {
    const byId = new Map((teachers.data ?? []).map((u) => [u.id, personName(u)]));
    return (id: number) => byId.get(id) ?? `#${id}`;
  }, [teachers.data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return classrooms
      .filter((c) => tab === "all" || (tab === "active" ? c.is_active : !c.is_active))
      .filter((c) => !q || `${c.name} ${c.school} ${c.level_name} ${c.wilaya_name ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, "ar"));
  }, [classrooms, tab, query]);

  const openEdit = (classroom: TeacherClassroom) => {
    setForm({
      name: classroom.name,
      level: classroom.level,
      school: classroom.school ?? "",
      wilaya: classroom.wilaya,
      teachers: classroom.teachers,
      students: classroom.students,
    });
    setErrors({});
    setEditor(classroom);
  };

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setErrors((current) => ({ ...current, [key]: "", form: "" }));
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = () => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "مطلوب";
    if (!form.level) next.level = "اختر المستوى";
    setErrors(next);
    if (Object.keys(next).length || !form.level) return;

    const body: ClassroomBody = {
      name: form.name.trim(),
      level: form.level,
      school: form.school.trim(),
      wilaya: form.wilaya,
      teachers: form.teachers,
      students: form.students,
    };
    const onError = (error: unknown) => setErrors({ form: apiErrorText(error) });
    if (editor === "new") {
      save.mutate({ method: "post", data: body, success: "تم إنشاء القسم" }, { onSuccess: () => setEditor(null), onError });
    } else if (editor) {
      save.mutate({ method: "patch", id: editor.id, data: body, success: "تم حفظ التعديل" }, { onSuccess: () => setEditor(null), onError });
    }
  };

  const runConfirm = () => {
    if (!confirm) return;
    const { classroom, mode } = confirm;
    save.mutate(
      mode === "delete"
        ? { method: "delete", id: classroom.id, success: "تم حذف القسم" }
        : {
            method: "patch",
            id: classroom.id,
            data: { is_active: !classroom.is_active },
            success: classroom.is_active ? "تم تعطيل القسم" : "تم تنشيط القسم",
          },
      { onSuccess: () => setConfirm(null) },
    );
  };

  const userOptions = (users: typeof teachers.data) =>
    (users ?? []).map((u) => ({ value: u.id, label: `${personName(u)} · ${u.username}` }));

  if (isLoading) return <Loading />;

  return (
    <div className="px-3 pb-8 sm:px-4 md:px-7" dir="rtl">
      <div className="mb-3 flex flex-wrap justify-end gap-2">
        <Pill active={tab === "active"} onClick={() => setTab("active")}>النشطة</Pill>
        <Pill active={tab === "inactive"} onClick={() => setTab("inactive")}>المعطّلة</Pill>
        <Pill active={tab === "all"} onClick={() => setTab("all")}>الكل</Pill>
      </div>

      <div className="fatin-table-wrap rounded-2xl bg-white shadow-[0_1px_6px_rgba(0,0,0,0.06)]">
        <table className="w-full text-sm">
          <thead className="bg-[#F3F7F5] text-[#4C6A63]">
            <tr>
              <th className="px-4 py-3 text-start">القسم</th>
              <th className="px-4 py-3 text-start">المستوى</th>
              <th className="px-4 py-3 text-start">الولاية</th>
              <th className="px-4 py-3 text-start">المعلمون</th>
              <th className="px-4 py-3 text-start">التلاميذ</th>
              <th className="px-4 py-3 text-start">الحالة</th>
              <th className="px-4 py-3 text-start">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#4C6A63]">
                  {isError
                    ? "تعذر تحميل الأقسام."
                    : classrooms.length === 0
                      ? "لا توجد أقسام بعد. أنشئ قسمًا واربطه بمعلميه وتلاميذه."
                      : "لا يوجد قسم مطابق."}
                </td>
              </tr>
            )}
            {rows.map((classroom) => (
              <tr key={classroom.id} className="border-t border-[#E7F2ED]">
                <td className="px-4 py-3">
                  <b className="block text-[#12302B]">{classroom.name}</b>
                  {classroom.school && <span className="text-xs text-[#8CA39C]">{classroom.school}</span>}
                </td>
                <td className="px-4 py-3">{classroom.level_name}</td>
                <td className="px-4 py-3">{classroom.wilaya_name || "—"}</td>
                <td className="px-4 py-3">
                  {classroom.teachers.length ? (
                    classroom.teachers.map(teacherName).join("، ")
                  ) : (
                    <span className="text-xs font-bold text-[#B3392F]">بلا معلم</span>
                  )}
                </td>
                <td className="px-4 py-3 tabular-nums">{classroom.students_count}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${classroom.is_active ? "bg-[#E7F6EE] text-[#1B7F5C]" : "bg-[#FDECEC] text-[#C4564A]"}`}>
                    {classroom.is_active ? "نشط" : "معطّل"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1 whitespace-nowrap">
                    <button type="button" className="px-2" onClick={() => openEdit(classroom)} aria-label="تعديل" title="تعديل">✎</button>
                    <button
                      type="button"
                      className="rounded-full border border-[#DCE8E3] px-2 py-0.5 text-xs"
                      onClick={() => setConfirm({ classroom, mode: "toggle" })}
                    >
                      {classroom.is_active ? "تعطيل" : "تنشيط"}
                    </button>
                    <button type="button" className="px-2 text-[#C4564A]" onClick={() => setConfirm({ classroom, mode: "delete" })} aria-label="حذف" title="حذف">⌫</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <FatinModal
        open={editor !== null}
        wide
        title={editor === "new" ? "قسم جديد" : "تعديل القسم"}
        subtitle={editor && editor !== "new" ? editor.name : "المعلم المرتبط بالقسم يرى تلاميذه في «أقسامي»."}
        onClose={() => setEditor(null)}
        okText={editor === "new" ? "إنشاء القسم" : "حفظ التعديل"}
        loading={save.isPending}
        onOk={submit}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="اسم القسم">
            <input className="fatin-field" placeholder="مثال: 1أ" value={form.name} onChange={(event) => set("name", event.target.value)} />
            <FieldError text={errors.name} />
          </Field>
          <Field label="المستوى">
            <select
              className="fatin-field"
              value={form.level ?? ""}
              onChange={(event) => set("level", event.target.value ? Number(event.target.value) : null)}
            >
              <option value="">اختر</option>
              {[...levels]
                .sort((a, b) => a.order_index - b.order_index)
                .map((level) => <option key={level.id} value={level.id}>{level.name}</option>)}
            </select>
            <FieldError text={errors.level} />
          </Field>
          <Field label="المدرسة">
            <input className="fatin-field" value={form.school} onChange={(event) => set("school", event.target.value)} />
          </Field>
          <Field label="الولاية">
            <select
              className="fatin-field"
              value={form.wilaya ?? ""}
              onChange={(event) => set("wilaya", event.target.value ? Number(event.target.value) : null)}
            >
              <option value="">—</option>
              {wilayas.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </Field>
          <Field label={`المعلمون (${form.teachers.length})`} className="sm:col-span-2">
            <Select
              mode="multiple"
              size="large"
              className="w-full"
              placeholder="ابحث عن معلم واختره"
              optionFilterProp="label"
              loading={teachers.isLoading}
              value={form.teachers}
              onChange={(value: number[]) => set("teachers", value)}
              options={userOptions(teachers.data)}
            />
          </Field>
          <Field label={`التلاميذ (${form.students.length})`} className="sm:col-span-2">
            <Select
              mode="multiple"
              size="large"
              className="w-full"
              placeholder="ابحث عن تلميذ واختره"
              optionFilterProp="label"
              loading={students.isLoading}
              value={form.students}
              onChange={(value: number[]) => set("students", value)}
              options={userOptions(students.data)}
              maxTagCount="responsive"
            />
          </Field>
        </div>
        {errors.form && <p className="mt-3 rounded-xl bg-[#FDECEA] px-3 py-2 text-sm text-[#B3392F]">{errors.form}</p>}
      </FatinModal>

      <FatinModal
        open={confirm !== null}
        title={confirm?.mode === "delete" ? "حذف القسم؟" : confirm?.classroom.is_active ? "تعطيل القسم؟" : "تنشيط القسم؟"}
        subtitle={confirm?.classroom.name}
        onClose={() => setConfirm(null)}
        okText={confirm?.mode === "delete" ? "حذف" : confirm?.classroom.is_active ? "تعطيل" : "تنشيط"}
        loading={save.isPending}
        onOk={runConfirm}
      >
        <p className="text-sm text-[#4C6A63]">
          {confirm?.mode === "delete"
            ? "سيُحذف القسم نهائيًا. لا يُحذف أي حساب ولا أي تقدّم، لكن المعلمين لن يروا تلاميذه بعد الآن."
            : confirm?.classroom.is_active
              ? "لن يظهر القسم للمعلمين، ولن يتابعوا تلاميذه من خلاله، حتى تعيد تنشيطه."
              : "سيظهر القسم لمعلميه من جديد."}
        </p>
      </FatinModal>
    </div>
  );
}

function FieldError({ text }: { text?: string }) {
  return text ? <span className="mt-1 block text-xs text-[#C4564A]">{text}</span> : null;
}
