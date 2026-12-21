import { ArrowLeftOutlined } from "@ant-design/icons";
import { useStudentLearningTrace } from "../../../Services/Fatin/useTeacherContent";
import type {
  LearningTraceEntry,
  PrerequisiteReturnEntry,
} from "../../../Services/Fatin/types";
import {
  asPercent,
  formatDate,
  masteryColor,
} from "../../../ui/fatinDashboardUi";
import { Loading } from "../../Student/fatinStudentUi";
import { ErrorChip, Note, Section } from "./studentFileUi";

// Section 9 du PRD : évaluations (maîtrise avant/après intervention) et retours à une skill préalable.

const DECISION_TEXT: Record<string, string> = {
  intervention: "تدخل",
  teacher_review: "مراجعة المعلم",
  mastered: "إتقان",
  verify_streak: "تأكيد الإتقان",
  continue: "استمرار",
  prerequisite_return: "عودة لمهارة سابقة",
};

const RETURN_STATUS: Record<string, { label: string; cls: string }> = {
  active: { label: "جارية", cls: "bg-[#FFF4D6] text-[#8A5A00]" },
  completed: { label: "مكتملة", cls: "bg-[#E7F2ED] text-[#0F5C47]" },
  teacher_review: {
    label: "بانتظار المعلم",
    cls: "bg-[#FDECEA] text-[#B3392F]",
  },
  reviewed: { label: "تمت المراجعة", cls: "bg-[#E7F2ED] text-[#0F5C47]" },
};

const time = (value: string) => new Date(value).getTime();
const percent = (value: string | null) =>
  value == null ? null : asPercent(value);

export default function StudentTrace({ studentId }: { studentId: number }) {
  const { data, isLoading, isError } = useStudentLearningTrace(studentId);
  if (isLoading) return <Loading />;
  if (isError)
    return <Note tone="error">تعذر تحميل مسار التعلم. أعد تحميل الصفحة.</Note>;

  const evaluations = [...(data?.evaluations ?? [])].sort(
    (a, b) => time(b.evaluation_date) - time(a.evaluation_date),
  );
  const returns = [...(data?.prerequisite_returns ?? [])].sort(
    (a, b) => time(b.created_at) - time(a.created_at),
  );

  return (
    <div className="space-y-9">
      <Section
        title="التقييمات"
        aside={<span className="text-sm text-[#4C6A63]">من الأحدث</span>}
      >
        {evaluations.length === 0 ? (
          <Note>لا توجد تقييمات مسجلة بعد.</Note>
        ) : (
          <ol className="ms-1.5 border-s-2 border-[#CFE0DA]">
            {evaluations.map((item) => (
              <Evaluation key={item.id} item={item} />
            ))}
          </ol>
        )}
      </Section>

      <Section title="العودة إلى مهارة سابقة">
        {returns.length === 0 ? (
          <Note>لم يرجع التلميذ إلى أي مهارة سابقة.</Note>
        ) : (
          <ul className="divide-y divide-[#E7F2ED] overflow-hidden rounded-2xl bg-white ring-1 ring-[#E1ECE7]">
            {returns.map((item) => (
              <Return key={item.id} item={item} />
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function Evaluation({ item }: { item: LearningTraceEntry }) {
  const before = percent(item.mastery_before);
  const after = percent(item.mastery_after);
  return (
    <li className="relative pb-4 ps-6 last:pb-0">
      <span
        aria-hidden
        className="absolute -start-[9px] top-5 h-4 w-4 rounded-full border-[3px] border-[#F3F7F5]"
        style={{ background: masteryColor(after ?? before ?? 0) }}
      />
      <div className="flex flex-col gap-3 rounded-2xl bg-white px-5 py-4 ring-1 ring-[#E1ECE7] sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <span className="text-sm text-[#4C6A63]">
            {formatDate(item.evaluation_date)}
          </span>
          <b className="block leading-relaxed text-[#12302B]">
            {item.skill_name}
          </b>
          <p className="mt-1.5 flex flex-wrap items-center gap-3 text-sm text-[#4C6A63]">
            <span className="tabular-nums">
              {item.correct_answers} صحيحة من {item.total_attempts}
            </span>
            {item.decision && (
              <span>
                القرار: {DECISION_TEXT[item.decision] ?? item.decision}
              </span>
            )}
            {item.dominant_error_type && (
              <ErrorChip type={item.dominant_error_type} />
            )}
          </p>
        </div>
        <MasteryChange
          before={before}
          after={after}
          pending={
            after === null &&
            item.intervention !== null &&
            item.decision === "intervention"
          }
        />
      </div>
    </li>
  );
}

function Return({ item }: { item: PrerequisiteReturnEntry }) {
  const status = RETURN_STATUS[item.status];
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2.5 leading-relaxed">
          <b className="text-[#12302B]">{item.from_skill_name}</b>
          {item.to_skill_name && (
            <>
              <ArrowLeftOutlined
                aria-label="رجع إلى"
                className="text-xs text-[#4C6A63]"
              />
              <b className="text-[#0F5C47]">{item.to_skill_name}</b>
            </>
          )}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-3 text-sm text-[#4C6A63]">
          <span>{formatDate(item.created_at)}</span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold ${status?.cls ?? "bg-[#F3F7F5]"}`}
          >
            {status?.label ?? item.status}
          </span>
        </p>
      </div>
      <MasteryChange
        before={percent(item.skill_mastery_before)}
        after={percent(item.skill_mastery_after)}
      />
    </li>
  );
}

function MasteryChange({
  before,
  after,
  pending,
}: {
  before: number | null;
  after: number | null;
  pending?: boolean;
}) {
  if (before === null && after === null) return null;
  return (
    <div className="shrink-0 text-sm text-[#4C6A63] sm:text-end">
      <span className="block text-xs">الإتقان</span>
      <span className="inline-flex items-center gap-2 text-xl font-extrabold tabular-nums text-[#12302B]">
        {before !== null && <span>{before}٪</span>}
        {before !== null && after !== null && (
          <ArrowLeftOutlined aria-label="ثم" className="text-xs" />
        )}
        {after !== null && (
          <span
            className={
              before !== null && after < before
                ? "text-[#B3392F]"
                : "text-[#1B7F5C]"
            }
          >
            {after}٪
          </span>
        )}
      </span>
      {pending && <span className="block text-xs">التدخل جارٍ</span>}
    </div>
  );
}
