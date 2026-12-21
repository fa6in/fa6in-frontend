import { useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Spin } from "antd";
import {
  ApartmentOutlined,
  ArrowLeftOutlined,
  BellOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  FileDoneOutlined,
  StopOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import {
  useTeacherAlerts,
  useUpdateAlert,
} from "../../Services/Fatin/useTeacherAlerts";
import { useTeacherClassrooms } from "../../Services/Fatin/useTeacherClasses";
import type { AlertCode, TeacherAlert } from "../../Services/Fatin/types";
import { useFatinChrome, useFatinQuery } from "../../ui/FatinChrome";
import FatinModal from "../../ui/FatinModal";
import { ERROR_TEXT, ERROR_TINT, formatDate } from "../../ui/fatinDashboardUi";
import { EmptyNote } from "../Student/fatinStudentUi";
import { Pill } from "./Content/contentUi";
import { openAlertsText } from "../../utils/arabicCount";

// Écran « التنبيهات » (spéc. 3.4) : une seule liste des alertes de l'enseignant.
// Le texte de chaque alerte est construit ici à partir de code + data (spéc. 6.1).

type StatusTab = TeacherAlert["status"];

const CODE_STYLE: Record<AlertCode, { icon: ReactNode; tone: string }> = {
  NO_PREREQ: { icon: <StopOutlined />, tone: "bg-[#FDECEA] text-[#B3392F]" },
  PREREQ_CHAIN: {
    icon: <ApartmentOutlined />,
    tone: "bg-[#FDECEA] text-[#B3392F]",
  },
  BEHIND_CLASS: {
    icon: <ClockCircleOutlined />,
    tone: "bg-[#FFF4D6] text-[#8A5A00]",
  },
  LESSON_BLOCKED: {
    icon: <ClockCircleOutlined />,
    tone: "bg-[#FFF4D6] text-[#8A5A00]",
  },
  PLACEMENT_DONE: {
    icon: <FileDoneOutlined />,
    tone: "bg-[#EAF2FB] text-[#2A6AA8]",
  },
};

export default function FatinTeacherAlerts() {
  const [params, setParams] = useSearchParams();
  const tab: StatusTab = params.get("status") === "closed" ? "closed" : "open";
  const classroomId = Number(params.get("classroom")) || null;
  const studentId = Number(params.get("student")) || null;
  const query = useFatinQuery();

  const open = useTeacherAlerts("open");
  const closed = useTeacherAlerts("closed");
  const { data: classrooms = [] } = useTeacherClassrooms();
  const current = tab === "open" ? open : closed;

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) =>
      value ? next.set(key, value) : next.delete(key),
    );
    setParams(next, { replace: true });
  };

  const classroom = classrooms.find((c) => c.id === classroomId);
  const rows = useMemo(() => {
    const members = classroom ? new Set(classroom.students) : null;
    const q = query.trim().toLowerCase();
    return (current.data ?? []).filter(
      (a) =>
        (!members || members.has(a.student)) &&
        (!studentId || a.student === studentId) &&
        (!q ||
          `${a.student_name} ${a.student_username} ${a.skill_name ?? ""}`
            .toLowerCase()
            .includes(q)),
    );
  }, [current.data, classroom, studentId, query]);

  const openCount = open.data?.length ?? 0;
  useFatinChrome({
    subtitle: openAlertsText(openCount),
  });
  const filteredStudent = studentId
    ? (current.data ?? open.data ?? []).find((a) => a.student === studentId)
    : undefined;

  return (
    <div className="px-3 pb-8 sm:px-4 md:px-7" dir="rtl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="حالة التنبيهات"
        >
          <Pill active={tab === "open"} onClick={() => set({ status: null })}>
            بانتظار المعالجة{" "}
            {openCount > 0 && (
              <span className="tabular-nums">({openCount})</span>
            )}
          </Pill>
          <Pill
            active={tab === "closed"}
            onClick={() => set({ status: "closed" })}
          >
            تمت معالجتها
          </Pill>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {studentId && (
            <button
              type="button"
              onClick={() => set({ student: null })}
              className="rounded-full bg-[#0F5C47] px-3 py-1.5 text-sm font-bold text-white"
              aria-label="إلغاء تصفية التلميذ"
            >
              التلميذ: {filteredStudent?.student_name ?? studentId} ✕
            </button>
          )}
          {classrooms.length > 1 && (
            <select
              className="fatin-field !h-9 !w-auto !rounded-full !bg-white text-sm"
              value={classroomId ?? ""}
              onChange={(event) =>
                set({ classroom: event.target.value || null })
              }
              aria-label="القسم"
            >
              <option value="">كل الأقسام</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {current.isLoading && (
        <div className="grid place-items-center py-12">
          <Spin />
        </div>
      )}
      {current.isError && (
        <p className="rounded-2xl bg-[#FDECEA] px-4 py-3 text-sm text-[#B3392F]">
          تعذر تحميل التنبيهات.
        </p>
      )}
      {!current.isLoading && !current.isError && rows.length === 0 && (
        <EmptyNote>
          {tab === "open"
            ? "لا تنبيهات تنتظر المعالجة. يُنبّهك النظام هنا حين يتعثر تلميذ ولا يجد المحرك له طريقاً."
            : "لم تُغلق أي تنبيه بعد."}
        </EmptyNote>
      )}

      <ul className="space-y-3">
        {rows.map((alert) => (
          <AlertCard key={alert.id} alert={alert} />
        ))}
      </ul>
    </div>
  );
}

function AlertCard({ alert }: { alert: TeacherAlert }) {
  const style = CODE_STYLE[alert.code] ?? CODE_STYLE.NO_PREREQ;
  const [closing, setClosing] = useState(false);
  const [note, setNote] = useState("");
  const update = useUpdateAlert();
  const isOpen = alert.status === "open";

  return (
    <li
      className={`rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,0.06)] ring-1 ${isOpen ? "ring-[#E7F2ED]" : "ring-transparent opacity-80"}`}
    >
      <div className="flex gap-3">
        <span
          aria-hidden
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg ${style.tone}`}
        >
          {style.icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="font-extrabold text-[#12302B]">
              {alert.student_name}
            </h3>
            <span className="text-xs text-[#8CA39C]">
              {formatDate(alert.created_at)}
            </span>
          </div>
          <AlertText alert={alert} />

          {!isOpen && (
            <p className="mt-2 rounded-xl bg-[#F3F7F5] px-3 py-2 text-sm text-[#4C6A63]">
              <CheckOutlined aria-hidden className="me-1 text-[#1B7F5C]" />
              تمت المعالجة{" "}
              {alert.closed_at ? `في ${formatDate(alert.closed_at)}` : ""}
              {alert.note && (
                <span className="mt-0.5 block text-[#12302B]">
                  «{alert.note}»
                </span>
              )}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {isOpen ? (
              <button
                type="button"
                onClick={() => {
                  setNote("");
                  setClosing(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0F5C47] px-3.5 py-1.5 text-sm font-bold text-white hover:bg-[#0B4A39]"
              >
                <CheckOutlined aria-hidden />
                تمت المعالجة
              </button>
            ) : (
              <button
                type="button"
                disabled={update.isPending}
                onClick={() => update.mutate({ id: alert.id, status: "open" })}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#CFE0DA] px-3.5 py-1.5 text-sm font-bold text-[#4C6A63] hover:bg-[#F3F7F5] disabled:opacity-50"
              >
                <UndoOutlined aria-hidden />
                إعادة الفتح
              </button>
            )}
            <Link
              to={`/students/${alert.student}`}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold text-[#0F5C47] hover:bg-[#F3F9F6]"
            >
              ملف التلميذ
              <ArrowLeftOutlined aria-hidden />
            </Link>
          </div>
        </div>
      </div>

      <FatinModal
        open={closing}
        title="إغلاق التنبيه"
        subtitle={alert.student_name}
        okText="تمت المعالجة"
        loading={update.isPending}
        onOk={() =>
          update.mutate(
            { id: alert.id, status: "closed", note: note.trim() },
            { onSuccess: () => setClosing(false) },
          )
        }
        onClose={() => setClosing(false)}
      >
        <label
          htmlFor={`alert-note-${alert.id}`}
          className="mb-1.5 block text-sm font-bold text-[#12302B]"
        >
          ماذا فعلت؟{" "}
          <span className="font-normal text-[#8CA39C]">(اختياري)</span>
        </label>
        <textarea
          id={`alert-note-${alert.id}`}
          className="fatin-field min-h-24 w-full resize-y py-2"
          placeholder="مثال: شرحت له المهارة مجدداً، أو تحدثت مع وليّه."
          value={note}
          autoFocus
          onChange={(event) => setNote(event.target.value)}
        />
        <p className="mt-2 text-xs text-[#4C6A63]">
          الملاحظة لك وحدك، ولا يراها الولي. يمكنك إعادة فتح التنبيه لاحقاً.
        </p>
      </FatinModal>
    </li>
  );
}

/** Texte de l'alerte, construit à partir de code + data (spéc. 5.2 et 6.1). */
function AlertText({ alert }: { alert: TeacherAlert }) {
  const { data } = alert;
  const skillName = data.skill?.name ?? alert.skill_name;

  if (alert.code === "NO_PREREQ") {
    return (
      <div className="mt-1 text-sm leading-relaxed text-[#12302B]">
        استنفد تمارين {skillName ? <b>«{skillName}»</b> : "مهارة"} دون أن
        يتقنها، ولا توجد مهارة سابقة مناسبة يرجع إليها.
        <Meta mastery={data.mastery} error={data.dominant_error_type} />
        <p className="mt-1 text-xs text-[#4C6A63]">
          يحتاج إلى شرح منك أو تمارين إضافية: المحرك لا يملك طريقاً آخر له.
        </p>
      </div>
    );
  }

  if (alert.code === "PREREQ_CHAIN") {
    const chain = data.chain ?? [];
    return (
      <div className="mt-1 text-sm leading-relaxed text-[#12302B]">
        متعثر في سلسلة من المهارات: رجع إلى المكتسبات القبلية حتى بلغ الحد
        الأقصى، فتوقف الرجوع.
        {chain.length > 0 && (
          <ol
            className="mt-2 flex flex-wrap items-center gap-1.5"
            aria-label="سلسلة المهارات"
          >
            {chain.map((skill, index) => (
              <li
                key={`${skill.id}-${index}`}
                className="flex items-center gap-1.5"
              >
                {index > 0 && (
                  <ArrowLeftOutlined
                    aria-hidden
                    className="text-xs text-[#8CA39C]"
                  />
                )}
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                    data.stopped_at?.id === skill.id
                      ? "bg-[#FDECEA] text-[#B3392F]"
                      : "bg-[#F3F7F5] text-[#12302B]"
                  }`}
                >
                  {skill.name}
                </span>
              </li>
            ))}
          </ol>
        )}
        <Meta mastery={data.mastery} />
        <p className="mt-1 text-xs text-[#4C6A63]">
          {data.stopped_at ? (
            <>
              توقف عند <b>«{data.stopped_at.name}»</b>. ابدأ معه من آخر مهارة في
              السلسلة.
            </>
          ) : (
            "ابدأ معه من آخر مهارة في السلسلة."
          )}
        </p>
      </div>
    );
  }

  // Types définis par le Backend mais pas encore générés : libellé du Backend.
  return (
    <p className="mt-1 text-sm text-[#12302B]">
      <BellOutlined aria-hidden className="me-1 text-[#8A5A00]" />
      {alert.code_label}
      {skillName && <> · «{skillName}»</>}
    </p>
  );
}

function Meta({
  mastery,
  error,
}: {
  mastery?: number;
  error?: TeacherAlert["data"]["dominant_error_type"];
}) {
  if (mastery == null && !error) return null;
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
      {mastery != null && (
        <span className="rounded-full bg-[#F3F7F5] px-2 py-0.5 font-bold text-[#4C6A63]">
          الإتقان{" "}
          <span className="tabular-nums">{Math.round(mastery * 100)}٪</span>
        </span>
      )}
      {error && (
        <span
          className="rounded-full px-2 py-0.5 font-bold"
          style={{
            color: ERROR_TINT[error],
            background: `${ERROR_TINT[error]}1A`,
          }}
        >
          الخطأ الغالب: {ERROR_TEXT[error]}
        </span>
      )}
    </span>
  );
}
