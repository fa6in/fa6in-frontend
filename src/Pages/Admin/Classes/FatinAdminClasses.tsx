import { useCallback, useMemo, useState } from "react";
import type { TeacherClassroom } from "../../../Services/Fatin/types";
import { useAdminClassrooms, useClassroomSave, useUsersByRole } from "../../../Services/Fatin/useClassroomAdmin";
import FatinModal from "../../../ui/FatinModal";
import { useFatinChrome, useFatinQuery } from "../../../ui/FatinChrome";
import { personName } from "../../../ui/fatinDashboardUi";
import { Loading } from "../../Student/fatinStudentUi";
import { Pill } from "../../Teacher/Content/contentUi";
import ClassroomEditor from "./ClassroomEditor";

type StatusTab = "active" | "inactive" | "all";

// Gestion des classes (administrateur) : créer une classe, lui rattacher
// ses enseignants et ses élèves. Un enseignant ne voit ensuite que ses classes.
export default function FatinAdminClasses() {
  const query = useFatinQuery();
  const [tab, setTab] = useState<StatusTab>("active");
  const { data: classrooms = [], isLoading, isError } = useAdminClassrooms();
  const teachers = useUsersByRole("teacher");
  const save = useClassroomSave();

  const [editor, setEditor] = useState<TeacherClassroom | "new" | null>(null);
  const [confirm, setConfirm] = useState<{ classroom: TeacherClassroom; mode: "delete" | "toggle" } | null>(null);

  const openNew = useCallback(() => setEditor("new"), []);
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
              <th className="px-4 py-3 text-start">المعلم</th>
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
                    <button type="button" className="px-2" onClick={() => setEditor(classroom)} aria-label="تعديل" title="تعديل">✎</button>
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

      {editor !== null && (
        <ClassroomEditor
          classroom={editor === "new" ? null : editor}
          classrooms={classrooms}
          onClose={() => setEditor(null)}
        />
      )}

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
