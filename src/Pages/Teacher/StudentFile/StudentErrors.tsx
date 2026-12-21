import { useStudentErrors } from "../../../Services/Fatin/useTeacherContent";
import type {
  ErrorCategory,
  StudentSummary,
} from "../../../Services/Fatin/types";
import { ERROR_TEXT, ERROR_TINT } from "../../../ui/fatinDashboardUi";
import { Loading } from "../../Student/fatinStudentUi";
import { ErrorChip, Note, Section } from "./studentFileUi";

const ADVICE: Record<ErrorCategory, string> = {
  concept:
    "الأخطاء المفاهيمية هي الأكثر: راجع معه القاعدة والأمثلة قبل التمارين.",
  procedure:
    "الأخطاء الإجرائية هي الأكثر: ركّز على خطوات الحل والتمارين الموجّهة.",
  careless:
    "أخطاء الإهمال هي الأكثر: اطلب منه التمهّل ومراجعة إجابته قبل إرسالها.",
};

const SEVERITY: Record<string, { label: string; cls: string }> = {
  high: { label: "خطورة مرتفعة", cls: "text-[#B3392F]" },
  medium: { label: "خطورة متوسطة", cls: "text-[#8A5A00]" },
  low: { label: "خطورة منخفضة", cls: "text-[#4C6A63]" },
};

export default function StudentErrors({
  studentId,
  summary,
}: {
  studentId: number;
  summary: StudentSummary;
}) {
  const { data: errors = [], isLoading, isError } = useStudentErrors(studentId);
  const counts = (Object.keys(ERROR_TEXT) as ErrorCategory[])
    .map((type) => ({ type, value: summary.errors_by_category?.[type] ?? 0 }))
    .sort((a, b) => b.value - a.value);
  const total = counts.reduce((sum, c) => sum + c.value, 0);
  // Pas de conseil en cas d'égalité : aucun type ne domine.
  const top = counts[0].value > counts[1].value ? counts[0].type : null;

  return (
    <div className="space-y-9">
      <Section title="أنواع الأخطاء">
        {total === 0 ? (
          <Note>لا أخطاء مسجلة.</Note>
        ) : (
          <div className="rounded-2xl bg-white p-5 ring-1 ring-[#E1ECE7]">
            <div aria-hidden className="flex h-4 gap-1">
              {counts
                .filter((c) => c.value > 0)
                .map((c) => (
                  <span
                    key={c.type}
                    className="rounded-sm first:rounded-s-full last:rounded-e-full"
                    style={{ flexGrow: c.value, background: ERROR_TINT[c.type] }}
                  />
                ))}
            </div>
            <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3">
              {counts.map((c) => (
                <div key={c.type} className="flex items-baseline gap-2">
                  <span
                    aria-hidden
                    className="h-3 w-3 self-center rounded-sm"
                    style={{ background: ERROR_TINT[c.type] }}
                  />
                  <dt className="text-sm text-[#4C6A63]">
                    {ERROR_TEXT[c.type]}
                  </dt>
                  <dd className="text-xl font-extrabold tabular-nums text-[#12302B]">
                    {c.value}
                  </dd>
                </div>
              ))}
            </dl>
            {top && (
              <p className="mt-4 border-t border-[#E7F2ED] pt-4 leading-relaxed text-[#12302B]">
                {ADVICE[top]}
              </p>
            )}
          </div>
        )}
      </Section>

      <Section
        title="الأخطاء حسب المهارة"
        aside={<span className="text-sm text-[#4C6A63]">آخر 90 يومًا</span>}
      >
        {isLoading && <Loading />}
        {isError && (
          <Note tone="error">تعذر تحميل الأخطاء. أعد تحميل الصفحة.</Note>
        )}
        {!isLoading && !isError && errors.length === 0 && (
          <Note>لا توجد أخطاء متكررة.</Note>
        )}
        {errors.length > 0 && (
          <ul className="divide-y divide-[#E7F2ED] overflow-hidden rounded-2xl bg-white ring-1 ring-[#E1ECE7]">
            {[...errors]
              .sort((a, b) => b.occurrences - a.occurrences)
              .map((item, index) => {
                const severity =
                  item.severity_level && SEVERITY[item.severity_level];
                return (
                  <li
                    key={`${item.skill_name}-${item.error_code}-${index}`}
                    className="flex items-start justify-between gap-5 px-5 py-4"
                  >
                    <div className="min-w-0">
                      <b className="block leading-relaxed text-[#12302B]">
                        {item.skill_name}
                      </b>
                      {item.root_cause && (
                        <p className="mt-0.5 text-sm leading-relaxed text-[#4C6A63]">
                          {item.root_cause}
                        </p>
                      )}
                      <p className="mt-2 flex flex-wrap items-center gap-3">
                        <ErrorChip type={item.error_category} />
                        {severity && (
                          <span className={`text-xs font-bold ${severity.cls}`}>
                            {severity.label}
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 text-center text-xs text-[#4C6A63]">
                      <b className="block text-2xl font-extrabold tabular-nums text-[#12302B]">
                        {item.occurrences}
                      </b>
                      التكرار
                    </span>
                  </li>
                );
              })}
          </ul>
        )}
      </Section>
    </div>
  );
}
