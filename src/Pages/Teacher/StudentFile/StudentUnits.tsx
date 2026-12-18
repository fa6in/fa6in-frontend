import { useState } from "react";
import { Link } from "react-router-dom";
import { LeftOutlined } from "@ant-design/icons";
import { useStudentFile } from "../../../Services/Fatin/useTeacherContent";
import { Loading } from "../../Student/fatinStudentUi";
import { Pill } from "../Content/contentUi";
import {
  FOCUS,
  Note,
  Section,
  StripLegend,
  UnitCard,
  isStarted,
  unitSkills,
  useFileLinks,
} from "./studentFileUi";

/** Page 2 : les unités de la matière, commencées puis non commencées. */
export default function StudentUnits({ studentId }: { studentId: number }) {
  const links = useFileLinks();
  const { data, isLoading, isError } = useStudentFile(studentId);
  const [subjectId, setSubjectId] = useState<number | null>(null);

  if (isLoading) return <Loading />;
  if (isError)
    return <Note tone="error">تعذر تحميل المهارات. أعد تحميل الصفحة.</Note>;

  const subjects = data?.subjects ?? [];
  const subject = subjects.find((s) => s.id === subjectId) ?? subjects[0];
  const units = subject?.units ?? [];
  const started = units.filter(isStarted);
  const untouched = units.filter((u) => !isStarted(u));

  return (
    <div className="space-y-9">
      {subjects.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {subjects.map((s) => (
            <Pill
              key={s.id}
              active={s.id === subject?.id}
              onClick={() => setSubjectId(s.id)}
            >
              {s.name}
            </Pill>
          ))}
        </div>
      )}

      {units.length === 0 && (
        <Note>لا توجد وحدات منشورة لمادة هذا التلميذ.</Note>
      )}

      {units.length > 0 && (
        <Section title="وحدات بدأها" aside={<StripLegend />}>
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

      {untouched.length > 0 && (
        <Section title="وحدات لم يبدأها بعد">
          <ul className="grid gap-x-8 md:grid-cols-2">
            {untouched.map((unit) => (
              <li key={unit.id} className="border-b border-[#DCE8E3]">
                <Link
                  to={links.unit(unit.id)}
                  className={`flex items-center justify-between gap-3 py-3.5 text-sm text-[#4C6A63] hover:text-[#0F5C47] ${FOCUS}`}
                >
                  <span className="font-bold">{unit.title}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    المهارات:{" "}
                    <span className="tabular-nums">
                      {unitSkills(unit).length}
                    </span>
                    <LeftOutlined aria-hidden className="text-[10px]" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
