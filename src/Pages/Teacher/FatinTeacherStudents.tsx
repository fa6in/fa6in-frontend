import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Drawer, Input, Modal } from "antd";
import {
  useCertificationHistory,
  useCertifyAll,
  useCertifySkill,
  useClassroomDashboard,
  useClassroomStudents,
  useMyClassrooms,
  useSkillAnswers,
  useStudentErrors,
  useStudentSkills,
  useStudentSummary,
} from "../../Services/Fatin/useTeacherContent";
import { apiErrorText } from "../../Services/Fatin/apiErrorText";
import type { ClassroomOverview, ErrorCategory, MasteryLevel, StudentRow, StudentSkillDetail } from "../../Services/Fatin/types";
import { useFatinChrome, useFatinQuery } from "../../ui/FatinChrome";
import {
  ERROR_TEXT,
  ERROR_TINT,
  Initial,
  MasteryBar,
  Stat,
  asPercent,
  attentionText,
  formatDate,
  masteryColor,
  personName,
} from "../../ui/fatinDashboardUi";
import { EmptyNote, Loading, SKILL_STATUS } from "../Student/fatinStudentUi";
import { Pill } from "./Content/contentUi";

type Tab = "all" | "follow";
type Sort = "name" | "mastery" | "activity";

// Écrans T10 (liste) et T11 (fiche élève) du design, limités aux classes
// de l'enseignant (spécification « دور المعلم في فطين », 3.1 → 3.5).
export default function FatinTeacherStudents() {
  const [params, setParams] = useSearchParams();
  const selectedId = Number(params.get("student")) || null;
  const classId = Number(params.get("class")) || null;
  const tab: Tab = params.get("tab") === "follow" ? "follow" : "all";
  const sort = (params.get("sort") as Sort) || "name";

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setParams(next);
  };

  if (selectedId) return <StudentDetail studentId={selectedId} onBack={() => set({ student: null })} />;
  return (
    <StudentList
      classId={classId}
      tab={tab}
      sort={sort}
      onClass={(id) => set({ class: String(id) })}
      onTab={(value) => set({ tab: value === "all" ? null : value })}
      onSort={(value) => set({ sort: value })}
      onOpen={(id) => set({ student: String(id) })}
    />
  );
}

function StudentList({
  classId,
  tab,
  sort,
  onClass,
  onTab,
  onSort,
  onOpen,
}: {
  classId: number | null;
  tab: Tab;
  sort: Sort;
  onClass: (id: number) => void;
  onTab: (tab: Tab) => void;
  onSort: (sort: Sort) => void;
  onOpen: (id: number) => void;
}) {
  const classrooms = useMyClassrooms();
  const classes = classrooms.data ?? [];
  const current = classes.find((item) => item.id === classId) ?? classes[0];
  const students = useClassroomDashboard(current?.id);
  const certifyAll = useCertifyAll(current?.id);
  const data = useMemo(() => students.data?.students ?? [], [students.data]);
  const isLoading = classrooms.isLoading || (!!current && students.isLoading);
  const isError = classrooms.isError || students.isError;
  const query = useFatinQuery();
  const followCount = data.filter((row) => row.needs_attention).length;
  useFatinChrome({
    subtitle: current ? `${current.name} · ${data.length} طالبًا · ${followCount} يحتاجون متابعة` : "أقسامي",
  });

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

  if (!classrooms.isError && classes.length === 0) {
    return (
      <div className="px-3 pb-8 sm:px-4 md:px-7" dir="rtl">
        <EmptyNote>لست مرتبطًا بأي قسم بعد. اطلب من مدير النظام إضافتك إلى قسمك وإضافة تلاميذه.</EmptyNote>
      </div>
    );
  }

  return (
    <div className="px-3 pb-8 sm:px-4 md:px-7" dir="rtl">
      {/* 3.1 أقسامي */}
      <div className="mb-3 flex flex-wrap gap-2">
        {classes.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onClass(item.id)}
            className={`rounded-2xl border-2 px-4 py-2 text-start ${item.id === current?.id ? "border-[#0F5C47] bg-[#E3F4EC]" : "border-[#DCE8E3] bg-white"}`}
          >
            <b className="block text-[#12302B]">{item.name}</b>
            <span className="text-xs text-[#4C6A63]">
              {item.level_name}
              {item.school ? ` · ${item.school}` : ""} · {item.students_count} تلميذًا
            </span>
            {!!item.open_alerts && (
              <span className="mt-1 block text-xs font-bold text-[#B3392F]">⚠ {item.open_alerts} تنبيهات مفتوحة</span>
            )}
          </button>
        ))}
      </div>

      {students.data?.overview && <ClassOverviewPanel overview={students.data.overview} />}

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
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!current || certifyAll.isPending}
            onClick={() =>
              Modal.confirm({
                title: "تأكيد الكل",
                content: (
                  <div dir="rtl" className="space-y-1 text-sm">
                    <p>سيتم تأكيد كل المهارات التي أتقنها تلاميذ «{current?.name}» ولم تُؤكَّد بعد.</p>
                    <p className="text-xs text-[#4C6A63]">لا يغيّر التأكيد حالة المهارات ولا مسار التلاميذ، ويظهر للولي.</p>
                  </div>
                ),
                okText: "تأكيد الكل",
                cancelText: "إلغاء",
                onOk: () => certifyAll.mutateAsync({}),
              })
            }
            className="rounded-full bg-[#0F5C47] px-4 py-1.5 text-sm font-bold text-white disabled:opacity-50"
          >
            ✓ تأكيد الكل
          </button>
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
              <th className="px-4 py-3 text-start">تنبيهات</th>
              <th className="px-4 py-3 text-start"></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#4C6A63]">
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
                    {row.open_alerts ? (
                      <span className="rounded-full bg-[#FDECEA] px-2 py-0.5 text-xs font-bold text-[#B3392F]">⚠ {row.open_alerts}</span>
                    ) : (
                      <span className="text-xs text-[#8CA39C]">—</span>
                    )}
                  </td>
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

// 3.2 ب « صورة القسم » : où la classe bloque, et quel type d'erreur domine.
function ClassOverviewPanel({ overview }: { overview: ClassroomOverview }) {
  const total = Object.values(overview.error_distribution).reduce((sum, value) => sum + value, 0);
  return (
    <div className="mb-3 grid gap-3 lg:grid-cols-[1.6fr_1fr]">
      <section className="fatin-panel">
        <h3 className="mb-1 font-extrabold text-[#12302B]">صورة القسم · المهارات الأصعب</h3>
        <p className="mb-3 text-xs text-[#8CA39C]">
          مهارات حاولها تلاميذ القسم في آخر {overview.period_days} يومًا ولم يتقنوها بعد
        </p>
        {overview.struggling_skills.length === 0 && <p className="text-sm text-[#4C6A63]">لا توجد مهارات متعثرة في هذه الفترة.</p>}
        {overview.struggling_skills.length > 0 && (
          <div className="fatin-table-wrap">
            <table className="w-full text-sm">
              <thead className="text-[#4C6A63]">
                <tr>
                  <th className="py-2 text-start font-semibold">المهارة</th>
                  <th className="py-2 text-start font-semibold">لم يتقنوها</th>
                  <th className="py-2 text-start font-semibold">الخطأ الغالب</th>
                </tr>
              </thead>
              <tbody>
                {overview.struggling_skills.map((row) => (
                  <tr key={row.skill.id} className="border-t border-[#E7F2ED]">
                    <td className="py-2">
                      <b className="block text-[#12302B]">{row.skill.name}</b>
                      <span className="text-xs text-[#8CA39C]" dir="ltr">{row.skill.code}</span>
                    </td>
                    <td className="py-2">
                      <b>{row.students_not_mastered}</b>
                      <span className="text-xs text-[#8CA39C]"> / {row.students_tried} حاولوا</span>
                    </td>
                    <td className="py-2">
                      {row.dominant_error_type ? (
                        <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: ERROR_TINT[row.dominant_error_type] }}>
                          {ERROR_TEXT[row.dominant_error_type]}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="fatin-panel">
        <h3 className="mb-3 font-extrabold text-[#12302B]">توزيع أخطاء القسم</h3>
        {total === 0 && <p className="text-sm text-[#4C6A63]">لا أخطاء مسجلة في هذه الفترة.</p>}
        {total > 0 &&
          (Object.keys(ERROR_TEXT) as ErrorCategory[]).map((category) => {
            const value = overview.error_distribution[category] ?? 0;
            return (
              <div key={category} className="mb-3">
                <div className="mb-1 flex justify-between text-sm">
                  <span>{ERROR_TEXT[category]}</span>
                  <b>{Math.round((value / total) * 100)}٪ · {value}</b>
                </div>
                <div className="h-2.5 rounded-full bg-[#E7F2ED]">
                  <div className="h-full rounded-full" style={{ width: `${(value / total) * 100}%`, background: ERROR_TINT[category] }} />
                </div>
              </div>
            );
          })}
      </section>
    </div>
  );
}

const SEVERITY: Record<string, { label: string; cls: string }> = {
  high: { label: "مرتفعة", cls: "bg-[#FDECEA] text-[#B3392F]" },
  medium: { label: "متوسطة", cls: "bg-[#FFF4D6] text-[#8A5A00]" },
  low: { label: "منخفضة", cls: "bg-[#E7F2ED] text-[#0F5C47]" },
};

function StudentDetail({ studentId, onBack }: { studentId: number; onBack: () => void }) {
  const [params] = useSearchParams();
  const classes = useMyClassrooms();
  const classId = Number(params.get("class")) || classes.data?.[0]?.id;
  const { data: classData } = useClassroomStudents(classId);
  const { data: summary, isLoading, isError } = useStudentSummary(studentId);
  const { data: errors = [], isLoading: loadingErrors } = useStudentErrors(studentId);
  const row: StudentRow | undefined = classData?.students.find((item) => item.student_id === studentId);
  const name = summary ? personName(summary) : row ? personName(row) : "";
  useFatinChrome({ subtitle: name });

  if (isLoading) return <Loading />;
  if (isError || !summary) {
    return (
      <div className="px-3 pb-8 sm:px-4 md:px-7" dir="rtl">
        <button type="button" onClick={onBack} className="mb-3 text-sm font-bold text-[#0F5C47]">→ طلابي</button>
        <EmptyNote>تعذر تحميل ملف هذا الطالب.</EmptyNote>
      </div>
    );
  }

  const mastery = asPercent(summary.average_mastery);
  const accuracy = summary.attempts ? Math.round((summary.correct_attempts / summary.attempts) * 100) : 0;
  const totalErrors = Object.values(summary.errors_by_category ?? {}).reduce((sum, value) => sum + (value ?? 0), 0);
  const reason = row?.needs_attention ? attentionText(row) : "";

  return (
    <div className="px-3 pb-8 sm:px-4 md:px-7" dir="rtl">
      <button type="button" onClick={onBack} className="mb-3 text-sm font-bold text-[#0F5C47]">→ طلابي</button>

      <section className="fatin-panel mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-[#0F5C47] text-xl font-extrabold text-white">{name.slice(0, 1)}</span>
          <div>
            <h2 className="text-xl font-extrabold text-[#12302B]">{name}</h2>
            <p className="text-sm text-[#4C6A63]">
              {summary.username}
              {summary.wilaya_name ? ` · ${summary.wilaya_name}` : ""} · آخر نشاط {formatDate(summary.last_active)}
            </p>
          </div>
        </div>
        {reason && <span className="rounded-full bg-[#FDECEA] px-3 py-1 text-xs font-bold text-[#B3392F]">⚠ {reason}</span>}
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="متوسط الإتقان" value={`${mastery}٪`} tone={masteryColor(mastery)} />
        <Stat label="المهارات" value={`${summary.skills_mastered} / ${summary.skills_started}`} hint="متقنة / بدأها" />
        <Stat label="نسبة الإجابات الصحيحة" value={`${accuracy}٪`} hint={`${summary.correct_attempts} من ${summary.attempts} محاولة`} />
        <Stat label="أخطاء الإهمال" value={`${asPercent(summary.careless_ratio)}٪`} hint="من كل الأخطاء" />
      </div>

      <SkillsPanel studentId={studentId} />

      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1.6fr]">
        <section className="fatin-panel">
          <h3 className="mb-3 font-extrabold text-[#12302B]">الأخطاء حسب النوع</h3>
          {totalErrors === 0 && <p className="text-sm text-[#4C6A63]">لا أخطاء مسجلة.</p>}
          {totalErrors > 0 &&
            (Object.keys(ERROR_TEXT) as ErrorCategory[]).map((category) => {
              const value = summary.errors_by_category?.[category] ?? 0;
              return (
                <div key={category} className="mb-3">
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{ERROR_TEXT[category]}</span>
                    <b>{value}</b>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#E7F2ED]">
                    <div className="h-full rounded-full" style={{ width: `${(value / totalErrors) * 100}%`, background: ERROR_TINT[category] }} />
                  </div>
                </div>
              );
            })}
          {totalErrors > 0 && (
            <p className="mt-2 rounded-xl bg-[#FFF4D6] px-3 py-2 text-xs leading-relaxed text-[#8A5A00]">
              {(summary.errors_by_category?.concept ?? 0) >= (summary.errors_by_category?.procedure ?? 0)
                ? "الأخطاء المفاهيمية هي الأكثر: راجع معه القاعدة والأمثلة قبل التمارين."
                : "الأخطاء الإجرائية هي الأكثر: ركّز على خطوات الحل والتمارين الموجّهة."}
            </p>
          )}
        </section>

        <section className="fatin-panel">
          <h3 className="mb-3 font-extrabold text-[#12302B]">تحليل الأخطاء · آخر 90 يومًا</h3>
          {loadingErrors && <Loading />}
          {!loadingErrors && errors.length === 0 && <p className="text-sm text-[#4C6A63]">لا توجد أخطاء متكررة.</p>}
          {errors.length > 0 && (
            <div className="fatin-table-wrap">
              <table className="w-full text-sm">
                <thead className="text-[#4C6A63]">
                  <tr>
                    <th className="py-2 text-start font-semibold">المهارة</th>
                    <th className="py-2 text-start font-semibold">النوع</th>
                    <th className="py-2 text-start font-semibold">السبب المرجّح</th>
                    <th className="py-2 text-start font-semibold">الخطورة</th>
                    <th className="py-2 text-start font-semibold">التكرار</th>
                  </tr>
                </thead>
                <tbody>
                  {[...errors]
                    .sort((a, b) => b.occurrences - a.occurrences)
                    .map((item, index) => {
                      const severity = item.severity_level ? SEVERITY[item.severity_level] : null;
                      return (
                        <tr key={`${item.skill_name}-${item.error_code}-${index}`} className="border-t border-[#E7F2ED]">
                          <td className="py-2.5 font-bold text-[#12302B]">{item.skill_name}</td>
                          <td className="py-2.5">
                            <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: ERROR_TINT[item.error_category] }}>
                              {ERROR_TEXT[item.error_category]}
                            </span>
                          </td>
                          <td className="py-2.5 text-[#4C6A63]">{item.root_cause || "—"}</td>
                          <td className="py-2.5">
                            {severity ? <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${severity.cls}`}>{severity.label}</span> : "—"}
                          </td>
                          <td className="py-2.5 font-bold">{item.occurrences}</td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

// ==================== 3.3 المهارات + 3.5 الشهادة على الإتقان ====================

const LEVEL: Record<MasteryLevel, { label: string; bg: string; fg: string }> = {
  low: { label: "منخفض", bg: "#FDECEA", fg: "#B3392F" },
  medium: { label: "متوسط", bg: "#FFF4D6", fg: "#8A5A00" },
  high: { label: "مرتفع", bg: "#E3F4EC", fg: "#1B7F5C" },
};

const DECISION_TEXT: Record<string, string> = {
  continue: "متابعة المجموعة",
  intervention: "عودة إلى التمارين (تدخل)",
  verify_streak: "تحقق من الاستقرار",
  mastered: "أتقن",
  prerequisite_return: "عودة إلى المكتسب القبلي",
  teacher_review: "استنفد التمارين — بحاجة إلى المعلم",
};

type SkillFilter = "started" | "to_confirm" | "mastered" | "all";
type CertMode = "confirmed" | "rejected";

const CONTEXT_TEXT: Record<string, string> = { group: "مجموعة تمارين", intervention: "تدخل علاجي", free: "تمرين حر" };
const REASON_MIN = 10;

function SkillsPanel({ studentId }: { studentId: number }) {
  const { data, isLoading, isError, error } = useStudentSkills(studentId);
  const certify = useCertifySkill(studentId);
  const [filter, setFilter] = useState<SkillFilter>("started");
  const [target, setTarget] = useState<{ skill: StudentSkillDetail; mode: CertMode } | null>(null);
  const [reason, setReason] = useState("");
  const [historyOf, setHistoryOf] = useState<StudentSkillDetail | null>(null);
  const [answersOf, setAnswersOf] = useState<StudentSkillDetail | null>(null);

  const units = useMemo(() => {
    const keep = (skill: StudentSkillDetail) => {
      if (filter === "all") return true;
      if (filter === "mastered") return skill.status === "mastered";
      if (filter === "to_confirm") return skill.status === "mastered" && skill.teacher_confirmation.value === "none";
      return skill.attempts > 0 || skill.status === "mastered";
    };
    return (data?.subjects ?? []).flatMap((subject) =>
      subject.units
        .map((unit) => ({
          ...unit,
          lessons: unit.lessons
            .map((lesson) => ({ ...lesson, skills: lesson.skills.filter(keep) }))
            .filter((lesson) => lesson.skills.length > 0),
        }))
        .filter((unit) => unit.lessons.length > 0),
    );
  }, [data, filter]);

  if (isLoading) return <Loading />;
  if (isError || !data) {
    return (
      <section className="fatin-panel mt-3">
        <h3 className="mb-2 font-extrabold text-[#12302B]">المهارات</h3>
        <p className="text-sm text-[#B3392F]">{apiErrorText(error)}</p>
      </section>
    );
  }

  const s = data.summary;
  const toConfirm = s.to_confirm ?? 0;
  const reasonTooShort = target?.mode === "rejected" && reason.trim().length < REASON_MIN;

  const open = (skill: StudentSkillDetail, mode: CertMode) => {
    setTarget({ skill, mode });
    setReason("");
  };
  const submit = () => {
    if (!target || reasonTooShort) return;
    certify.mutate(
      { skillId: target.skill.id, value: target.mode, reason: reason.trim() },
      { onSuccess: () => setTarget(null) },
    );
  };

  return (
    <section className="fatin-panel mt-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-extrabold text-[#12302B]">المهارات</h3>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-[#E3F4EC] px-3 py-1 font-bold text-[#1B7F5C]">متقنة {s.mastered} / {s.skills_total}</span>
          <span className="rounded-full bg-[#E7F2ED] px-3 py-1 font-bold text-[#0F5C47]">أكّدها المعلم {s.confirmed}</span>
          {!!s.rejected && <span className="rounded-full bg-[#FDECEA] px-3 py-1 font-bold text-[#B3392F]">لم يؤكّدها {s.rejected}</span>}
          <span className="rounded-full bg-[#FFF4D6] px-3 py-1 font-bold text-[#8A5A00]">قيد التقدم {s.in_progress}</span>
          {(Object.keys(LEVEL) as MasteryLevel[]).map((level) => (
            <span key={level} className="rounded-full px-3 py-1 font-bold" style={{ background: LEVEL[level].bg, color: LEVEL[level].fg }}>
              مستوى {LEVEL[level].label}: {s.by_level[level] ?? 0}
            </span>
          ))}
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <Pill active={filter === "started"} onClick={() => setFilter("started")}>التي عمل عليها</Pill>
        <Pill active={filter === "to_confirm"} onClick={() => setFilter("to_confirm")}>
          بانتظار تأكيدي {toConfirm > 0 && `(${toConfirm})`}
        </Pill>
        <Pill active={filter === "mastered"} onClick={() => setFilter("mastered")}>المتقنة</Pill>
        <Pill active={filter === "all"} onClick={() => setFilter("all")}>كل المهارات</Pill>
      </div>

      {units.length === 0 && <p className="text-sm text-[#4C6A63]">لا توجد مهارات في هذا العرض.</p>}

      {units.map((unit) => (
        <div key={unit.id} className="mb-4">
          <div className="mb-2 text-sm font-extrabold text-[#0F5C47]">
            <span className="me-2 text-xs text-[#8CA39C]" dir="ltr">{unit.code}</span>
            {unit.title}
          </div>
          {unit.lessons.map((lesson) => (
            <div key={lesson.id} className="mb-2 rounded-2xl border border-[#E7F2ED]">
              <div className="border-b border-[#E7F2ED] bg-[#FAFCFB] px-3 py-2 text-xs font-bold text-[#4C6A63]">{lesson.title}</div>
              <div className="fatin-table-wrap">
                <table className="w-full text-sm">
                  <thead className="text-[#4C6A63]">
                    <tr>
                      <th className="px-3 py-2 text-start font-semibold">المهارة</th>
                      <th className="px-3 py-2 text-start font-semibold">الحالة</th>
                      <th className="px-3 py-2 text-start font-semibold">الإتقان</th>
                      <th className="px-3 py-2 text-start font-semibold">المستوى</th>
                      <th className="px-3 py-2 text-start font-semibold">آخر تقييم</th>
                      <th className="px-3 py-2 text-start font-semibold">شهادة المعلم</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lesson.skills.map((skill) => (
                      <SkillRow
                        key={skill.id}
                        skill={skill}
                        onCertify={(mode) => open(skill, mode)}
                        onHistory={() => setHistoryOf(skill)}
                        onAnswers={() => setAnswersOf(skill)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      ))}

      <Modal
        open={!!target}
        title={target?.mode === "rejected" ? "لا أؤكد الإتقان" : "تأكيد الإتقان"}
        okText={target?.mode === "rejected" ? "تسجيل عدم التأكيد" : "تأكيد"}
        okButtonProps={{ danger: target?.mode === "rejected", disabled: reasonTooShort }}
        cancelText="إلغاء"
        confirmLoading={certify.isPending}
        onOk={submit}
        onCancel={() => setTarget(null)}
      >
        <div dir="rtl" className="space-y-2">
          {target?.mode === "rejected" ? (
            <>
              <p>
                لا أؤكد إتقان المهارة: <b>{target.skill.name}</b>
              </p>
              <p className="rounded-xl bg-[#FFF4D6] px-3 py-2 text-xs font-bold text-[#8A5A00]">هذا السبب سيراه الولي.</p>
              <Input.TextArea
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="مثال: يجيب بسرعة دون أن يعدّ، أريد أن أتحقق معه في القسم"
                maxLength={500}
                status={reason && reasonTooShort ? "error" : undefined}
              />
              <p className={`text-xs ${reasonTooShort ? "text-[#B3392F]" : "text-[#4C6A63]"}`}>
                السبب إلزامي ({REASON_MIN} أحرف على الأقل) · {reason.trim().length}
              </p>
            </>
          ) : (
            <>
              <p>
                أؤكد أن التلميذ أتقن المهارة: <b>{target?.skill.name}</b>
              </p>
              <Input.TextArea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="ملاحظة (اختيارية)" maxLength={500} />
            </>
          )}
          <p className="text-xs text-[#4C6A63]">لا يغيّر هذا حالة المهارة ولا مسار التلميذ. يُحفظ في السجل ويمكنك تغييره لاحقًا.</p>
        </div>
      </Modal>

      <HistoryModal studentId={studentId} skill={historyOf} onClose={() => setHistoryOf(null)} />
      <AnswersDrawer studentId={studentId} skill={answersOf} onClose={() => setAnswersOf(null)} />
    </section>
  );
}

function HistoryModal({ studentId, skill, onClose }: { studentId: number; skill: StudentSkillDetail | null; onClose: () => void }) {
  const { data, isLoading } = useCertificationHistory(studentId, skill?.id);
  return (
    <Modal open={!!skill} title={`سجل الشهادة · ${skill?.name ?? ""}`} footer={null} onCancel={onClose}>
      <div dir="rtl">
        {isLoading && <Loading />}
        {data && data.history.length === 0 && <p className="text-sm text-[#4C6A63]">لا يوجد سجل.</p>}
        <ol className="space-y-2">
          {data?.history.map((item, index) => (
            <li key={index} className="rounded-xl border border-[#E7F2ED] px-3 py-2 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CertBadge value={item.value} />
                <span className="text-xs text-[#8CA39C]">{item.by?.name} · {formatDate(item.at)}</span>
              </div>
              {item.reason && <p className="mt-1 text-[#4C6A63]">«{item.reason}»</p>}
              {item.skill_status_at && (
                <p className="mt-1 text-xs text-[#8CA39C]">حالة المهارة وقتها: {SKILL_STATUS[item.skill_status_at]?.label ?? item.skill_status_at}</p>
              )}
              {index === 0 && <p className="mt-1 text-xs font-bold text-[#0F5C47]">الشهادة الحالية</p>}
            </li>
          ))}
        </ol>
      </div>
    </Modal>
  );
}

function AnswersDrawer({ studentId, skill, onClose }: { studentId: number; skill: StudentSkillDetail | null; onClose: () => void }) {
  const { data, isLoading, isError, error } = useSkillAnswers(studentId, skill?.id);
  return (
    <Drawer open={!!skill} onClose={onClose} title={`الإجابات · ${skill?.name ?? ""}`} placement="left" width={520}>
      <div dir="rtl">
        {isLoading && <Loading />}
        {isError && <p className="text-sm text-[#B3392F]">{apiErrorText(error)}</p>}
        {data && data.answers.length === 0 && <p className="text-sm text-[#4C6A63]">لم يُجب التلميذ على أي تمرين في هذه المهارة.</p>}
        <ol className="space-y-2">
          {data?.answers.map((row, index) => (
            <li
              key={row.id}
              className={`rounded-xl border px-3 py-2 text-sm ${row.is_correct ? "border-[#CFE8DC] bg-[#F5FBF8]" : "border-[#F3D2CE] bg-[#FFF8F7]"}`}
            >
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[#8CA39C]">
                <span>#{index + 1} · {CONTEXT_TEXT[row.context] ?? row.context}</span>
                <span>{formatDate(row.timestamp)}{row.time_taken ? ` · ${row.time_taken} ث` : ""}</span>
              </div>
              <p className="font-bold text-[#12302B]" dir="auto">{row.chunk.content || row.chunk.title}</p>
              <p className="mt-1">
                إجابته: <b dir="auto">{row.selected_option ?? row.answer}</b> {row.is_correct ? "✓" : "✗"}
              </p>
              {!row.is_correct && (
                <>
                  <p className="text-[#4C6A63]">
                    الإجابة الصحيحة: <b dir="auto">{row.correct_answer}</b>
                  </p>
                  {row.error_type && (
                    <span className="mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: ERROR_TINT[row.error_type] }}>
                      خطأ {ERROR_TEXT[row.error_type]}
                    </span>
                  )}
                  {row.feedback && <p className="mt-1 text-xs text-[#4C6A63]">الرسالة التي رآها: «{row.feedback}»</p>}
                </>
              )}
            </li>
          ))}
        </ol>
      </div>
    </Drawer>
  );
}

function CertBadge({ value }: { value: "confirmed" | "rejected" }) {
  return value === "confirmed" ? (
    <span className="rounded-full bg-[#E3F4EC] px-2 py-0.5 text-xs font-bold text-[#1B7F5C]">✓ أكّد المعلم</span>
  ) : (
    <span className="rounded-full bg-[#FDECEA] px-2 py-0.5 text-xs font-bold text-[#B3392F]">✗ لم يؤكّد المعلم</span>
  );
}

function SkillRow({
  skill,
  onCertify,
  onHistory,
  onAnswers,
}: {
  skill: StudentSkillDetail;
  onCertify: (mode: CertMode) => void;
  onHistory: () => void;
  onAnswers: () => void;
}) {
  const status = SKILL_STATUS[skill.status];
  const level = skill.mastery_level ? LEVEL[skill.mastery_level] : null;
  const evaluation = skill.last_evaluation;
  const certification = skill.teacher_confirmation;
  const intervention = skill.intervention;
  return (
    <tr className="border-t border-[#E7F2ED] align-top">
      <td className="px-3 py-2.5">
        <b className="block text-[#12302B]">{skill.name}</b>
        <span className="text-xs text-[#8CA39C]" dir="ltr">{skill.code}</span>
        {skill.missing_prerequisites.length > 0 && (
          <span className="block text-xs text-[#8A5A00]">مكتسب قبلي ناقص: {skill.missing_prerequisites.map((p) => p.name).join("، ")}</span>
        )}
        {skill.attempts > 0 && (
          <button type="button" onClick={onAnswers} className="mt-1 block text-xs font-bold text-[#0F5C47] underline">
            عرض الإجابات ({skill.attempts})
          </button>
        )}
      </td>
      <td className="px-3 py-2.5">
        <span className="rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: status.bg, color: status.fg }}>{status.label}</span>
        {intervention && (
          <span className="mt-1 block text-xs text-[#8A5A00]">
            تدخل جارٍ{intervention.error_type ? ` (${ERROR_TEXT[intervention.error_type]})` : ""} · الخطوة {intervention.step_index}/{intervention.steps_total}
          </span>
        )}
        {!!skill.consecutive_correct && skill.status !== "mastered" && (
          <span className="mt-1 block text-xs text-[#1B7F5C]">{skill.consecutive_correct} إجابات صحيحة متتالية</span>
        )}
      </td>
      <td className="px-3 py-2.5">
        <MasteryBar value={asPercent(skill.mastery)} width="w-16" />
        <span className="text-xs text-[#8CA39C]">{skill.correct_count} / {skill.attempts} صحيحة</span>
      </td>
      <td className="px-3 py-2.5">
        {level ? (
          <span className="rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: level.bg, color: level.fg }}>{level.label}</span>
        ) : (
          <span className="text-xs text-[#8CA39C]">لم تُقيَّم</span>
        )}
      </td>
      <td className="px-3 py-2.5 text-xs text-[#4C6A63]">
        {evaluation ? (
          <>
            <span className="block">{formatDate(evaluation.date)} · {evaluation.correct_answers}/{evaluation.total_attempts}</span>
            {evaluation.dominant_error_type && (
              <span className="block" style={{ color: ERROR_TINT[evaluation.dominant_error_type] }}>
                الخطأ الغالب: {ERROR_TEXT[evaluation.dominant_error_type]}
              </span>
            )}
            <span className="block">{DECISION_TEXT[evaluation.decision] ?? evaluation.decision}</span>
          </>
        ) : (
          "—"
        )}
      </td>
      <td className="px-3 py-2.5">
        <div className="space-y-1 text-xs">
          {certification.value !== "none" && (
            <>
              <CertBadge value={certification.value} />
              <span className="block text-[#4C6A63]">{certification.by?.name} · {formatDate(certification.at)}</span>
              {certification.reason && <span className="block text-[#4C6A63]">«{certification.reason}»</span>}
              {certification.stale && (
                <span className="block font-bold text-[#8A5A00]">⚠ تغيّرت حالة المهارة بعد شهادتك، راجعها</span>
              )}
            </>
          )}
          {certification.value === "none" && !certification.can_confirm && !certification.can_reject && (
            <span className="text-[#8CA39C]">بعد أن يعمل عليها</span>
          )}
          <div className="flex flex-wrap gap-1">
            {certification.can_confirm && (
              <button type="button" onClick={() => onCertify("confirmed")} className="rounded-full bg-[#0F5C47] px-3 py-1 font-bold text-white">
                تأكيد الإتقان
              </button>
            )}
            {certification.can_reject && (
              <button type="button" onClick={() => onCertify("rejected")} className="rounded-full border border-[#B3392F] px-3 py-1 font-bold text-[#B3392F]">
                لا أؤكد
              </button>
            )}
            {certification.history_count > 0 && (
              <button type="button" onClick={onHistory} className="rounded-full border border-[#DCE8E3] px-3 py-1 font-bold text-[#4C6A63]">
                السجل ({certification.history_count})
              </button>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}
