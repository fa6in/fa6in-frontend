import { useMemo } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useTeacherStudents } from "../../Services/Fatin/useTeacherContent";
import { useTeacherClassrooms } from "../../Services/Fatin/useTeacherClasses";
import type { StudentRow } from "../../Services/Fatin/types";
import { useFatinChrome, useFatinQuery } from "../../ui/FatinChrome";
import {
  Initial,
  MasteryBar,
  asPercent,
  attentionText,
  formatDate,
  personName,
} from "../../ui/fatinDashboardUi";
import { Loading } from "../Student/fatinStudentUi";
import { Pill } from "./Content/contentUi";

type Tab = "all" | "follow";
type Sort = "name" | "mastery" | "activity";

// Écran T10 (liste). La fiche élève (T11) a ses propres pages : ./StudentFile.
export default function FatinTeacherStudents() {
  const [params, setParams] = useSearchParams();
  const selectedId = Number(params.get("student")) || null;
  const tab: Tab = params.get("tab") === "follow" ? "follow" : "all";
  const sort = (params.get("sort") as Sort) || "name";
  const classroomId = Number(params.get("classroom")) || null;
  const navigate = useNavigate();

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setParams(next);
  };

  // Les filtres de la liste suivent dans l'URL de la fiche, pour les retrouver au retour.
  const fileUrl = (id: number, page = "") => {
    const next = new URLSearchParams(params);
    next.delete("student");
    next.delete("view");
    return `/students/${id}${page}${next.size ? `?${next}` : ""}`;
  };

  // Anciens liens /students?student=…&view=…
  if (selectedId) {
    const view = params.get("view");
    return <Navigate to={fileUrl(selectedId, view === "errors" || view === "trace" ? `/${view}` : "")} replace />;
  }
  return <StudentList classroomId={classroomId} onClearClassroom={() => set({ classroom: null })} tab={tab} sort={sort} onTab={(value) => set({ tab: value === "all" ? null : value })} onSort={(value) => set({ sort: value })} onOpen={(id) => navigate(fileUrl(id))} />;
}

function StudentList({
  classroomId,
  onClearClassroom,
  tab,
  sort,
  onTab,
  onSort,
  onOpen,
}: {
  classroomId: number | null;
  onClearClassroom: () => void;
  tab: Tab;
  sort: Sort;
  onTab: (tab: Tab) => void;
  onSort: (sort: Sort) => void;
  onOpen: (id: number) => void;
}) {
  const { data = [], isLoading, isError } = useTeacherStudents(classroomId);
  const { data: classrooms = [] } = useTeacherClassrooms();
  const classroom = classroomId ? classrooms.find((c) => c.id === classroomId) : undefined;
  const query = useFatinQuery();
  const followCount = data.filter((row) => row.needs_attention).length;
  useFatinChrome({ subtitle: `${data.length} طالبًا · ${followCount} يحتاجون متابعة` });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = data.filter(
      (row) =>
        (tab === "all" || row.needs_attention) &&
        (!q || `${personName(row)} ${row.username} ${row.wilaya_name ?? ""}`.toLowerCase().includes(q)),
    );
    const byActivity = (row: StudentRow) => (row.last_active ? new Date(row.last_active).getTime() : 0);
    return filtered.sort((a, b) => {
      if (sort === "mastery") return asPercent(a.average_mastery) - asPercent(b.average_mastery);
      if (sort === "activity") return byActivity(b) - byActivity(a);
      return personName(a).localeCompare(personName(b), "ar");
    });
  }, [data, tab, sort, query]);

  if (isLoading) return <Loading />;

  return (
    <div className="px-3 pb-8 sm:px-4 md:px-7" dir="rtl">
      {/* « طلابي » n'est plus dans le menu : on revient aux classes. */}
      <Link to="/classes" className="mb-3 inline-block text-sm font-bold text-[#0F5C47] hover:underline hover:underline-offset-4">
        → أقسامي
      </Link>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <select
          className="fatin-field !h-9 !w-auto !rounded-full !bg-white text-sm"
          value={sort}
          onChange={(event) => onSort(event.target.value as Sort)}
          aria-label="ترتيب"
        >
          <option value="name">ترتيب: الاسم</option>
          <option value="mastery">ترتيب: الأضعف إتقانًا</option>
          <option value="activity">ترتيب: آخر نشاط</option>
        </select>
        <div className="flex flex-wrap items-center gap-2">
          {classroomId && (
            <button
              type="button"
              onClick={onClearClassroom}
              className="rounded-full bg-[#0F5C47] px-3 py-1.5 text-sm font-bold text-white"
              aria-label="إلغاء تصفية القسم"
            >
              القسم: {classroom?.name ?? classroomId} ✕
            </button>
          )}
          <Pill active={tab === "all"} onClick={() => onTab("all")}>كل الطلاب</Pill>
          <Pill active={tab === "follow"} onClick={() => onTab("follow")}>
            يحتاجون متابعة {followCount > 0 && `(${followCount})`}
          </Pill>
        </div>
      </div>

      <div className="fatin-table-wrap rounded-2xl bg-white shadow-[0_1px_6px_rgba(0,0,0,0.06)]">
        <table className="w-full text-sm">
          <thead className="bg-[#F3F7F5] text-[#4C6A63]">
            <tr>
              <th className="px-4 py-3 text-start">الطالب</th>
              <th className="px-4 py-3 text-start">بدأ</th>
              <th className="px-4 py-3 text-start">أتقن</th>
              <th className="px-4 py-3 text-start">الإتقان</th>
              <th className="px-4 py-3 text-start">آخر نشاط</th>
              <th className="px-4 py-3 text-start"></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#4C6A63]">
                  {isError ? "تعذر تحميل الطلاب." : tab === "follow" ? "لا يوجد طلاب بحاجة متابعة." : "لا يوجد طلاب في هذا العرض."}
                </td>
              </tr>
            )}
            {rows.map((row) => {
              const name = personName(row);
              const reason = row.needs_attention ? attentionText(row) : "";
              return (
                <tr key={row.student_id} className="cursor-pointer border-t border-[#E7F2ED] hover:bg-[#FAFCFB]" onClick={() => onOpen(row.student_id)}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Initial name={name} tone={row.needs_attention ? "#C4564A" : "#1B7F5C"} />
                      <span className="min-w-0">
                        <b className="block text-[#12302B]">{name}</b>
                        <span className="text-xs text-[#8CA39C]">
                          {row.wilaya_name || row.username}
                        </span>
                        {reason && <span className="block text-xs text-[#B3392F]">{reason}</span>}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">{row.skills_started}</td>
                  <td className="px-4 py-3">{row.skills_mastered}</td>
                  <td className="px-4 py-3"><MasteryBar value={asPercent(row.average_mastery)} width="w-20" /></td>
                  <td className="px-4 py-3">{formatDate(row.last_active)}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border border-[#0F5C47] px-3 py-1 text-xs font-bold text-[#0F5C47]">التفاصيل</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
