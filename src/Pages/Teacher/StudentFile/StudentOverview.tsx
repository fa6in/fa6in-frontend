import { Link } from "react-router-dom";
import { LeftOutlined } from "@ant-design/icons";
import { useStudentFile } from "../../../Services/Fatin/useTeacherContent";
import type { StudentSummary } from "../../../Services/Fatin/types";
import { asPercent } from "../../../ui/fatinDashboardUi";
import { Loading } from "../../Student/fatinStudentUi";
import {
  FOCUS,
  Note,
  Section,
  UnitCard,
  allUnits,
  awaitsTeacher,
  isStarted,
  unitSkills,
  useFileLinks,
} from "./studentFileUi";

const MAX_WAITING = 4;

/** Page 1 : où en est l'élève, et ce qui attend l'enseignant. */
export default function StudentOverview({
  studentId,
  summary,
}: {
  studentId: number;
  summary: StudentSummary;
}) {
  const links = useFileLinks();
  const { data, isLoading, isError } = useStudentFile(studentId);
  const units = allUnits(data);
  const started = units.filter(isStarted);
  const waiting = units.flatMap((unit) =>
    unitSkills(unit)
      .filter(awaitsTeacher)
      .map((skill) => ({ unit, skill })),
  );

  return (
    <div className="space-y-9">
      <dl className="grid gap-px overflow-hidden rounded-2xl bg-[#E1ECE7] ring-1 ring-[#E1ECE7] sm:grid-cols-3">
        <Figure
          label="المهارات المتقنة"
          value={summary.skills_mastered}
          hint={`من ${summary.skills_started} بدأها`}
        />
        <Figure
          label="متوسط الإتقان"
          value={`${asPercent(summary.average_mastery)}٪`}
          hint="في المهارات التي بدأها"
        />
        <Figure
          label="الإجابات الصحيحة"
          value={summary.correct_attempts}
          hint={`من ${summary.attempts} إجابة`}
        />
      </dl>

      {isLoading && <Loading />}
      {isError && (
        <Note tone="error">تعذر تحميل المهارات. أعد تحميل الصفحة.</Note>
      )}

      {waiting.length > 0 && (
        <Section title="مهارات بانتظار رأيك">
          <ul className="divide-y divide-[#E7F2ED] overflow-hidden rounded-2xl bg-white ring-1 ring-[#E1ECE7]">
            {waiting.slice(0, MAX_WAITING).map(({ unit, skill }) => (
              <li key={skill.id}>
                <Link
                  to={links.skill(unit.id, skill.id)}
                  className={`flex items-center justify-between gap-4 px-5 py-4 hover:bg-[#F3F9F6] ${FOCUS} focus-visible:-outline-offset-2`}
                >
                  <span className="min-w-0">
                    <b className="block text-[#12302B]">{skill.name}</b>
                    <span className="text-sm text-[#4C6A63]">{unit.title}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-sm font-bold text-[#0F5C47]">
                    راجع الإتقان
                    <LeftOutlined aria-hidden className="text-xs" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {waiting.length > MAX_WAITING && (
            <p className="mt-2 text-sm text-[#4C6A63]">
              والباقي ({waiting.length - MAX_WAITING}) تجده في{" "}
              <Link
                to={links.skills}
                className="font-bold text-[#0F5C47] underline underline-offset-4"
              >
                صفحة المهارات
              </Link>
              .
            </p>
          )}
        </Section>
      )}

      {data && (
        <Section title="الوحدات التي يعمل عليها">
          {started.length === 0 ? (
            <Note>لم يبدأ التلميذ أي وحدة بعد.</Note>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {started.map((unit) => (
                <li key={unit.id}>
                  <UnitCard unit={unit} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}
    </div>
  );
}

function Figure({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 bg-white px-5 py-4 sm:block sm:py-5">
      <dt className="text-sm text-[#4C6A63]">{label}</dt>
      <dd className="flex items-baseline gap-2 sm:mt-1">
        <b className="text-2xl font-extrabold tabular-nums text-[#12302B] sm:text-3xl">
          {value}
        </b>
        <span className="text-sm text-[#4C6A63]">{hint}</span>
      </dd>
    </div>
  );
}
