import { useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import {
  useSkillAnswers,
  useStudentFile,
} from "../../../Services/Fatin/useTeacherContent";
import type { SkillAnswer } from "../../../Services/Fatin/types";
import { formatDate } from "../../../ui/fatinDashboardUi";
import { Loading, pct } from "../../Student/fatinStudentUi";
import { Pill } from "../Content/contentUi";
import CertificationPanel from "./CertificationPanel";
import {
  Breadcrumb,
  ErrorChip,
  Note,
  REQUIRED_STREAK,
  Section,
  StatusChip,
  allUnits,
  unitSkills,
  useFileLinks,
} from "./studentFileUi";

/** Page 4 : une skill, avec le résultat du moteur, l'avis de l'enseignant et les réponses. */
export default function StudentSkill({ studentId }: { studentId: number }) {
  const links = useFileLinks();
  const params = useParams();
  const { data, isLoading, isError } = useStudentFile(studentId);

  if (isLoading) return <Loading />;
  if (isError)
    return <Note tone="error">تعذر تحميل المهارة. أعد تحميل الصفحة.</Note>;

  const unit = allUnits(data).find((u) => u.id === Number(params.unitId));
  const skill =
    unit && unitSkills(unit).find((s) => s.id === Number(params.skillId));
  if (!unit || !skill)
    return (
      <>
        <Breadcrumb items={[{ label: "المهارات", to: links.skills }]} />
        <Note>هذه المهارة غير موجودة في ملف التلميذ.</Note>
      </>
    );

  const evaluation = skill.last_evaluation;
  const dominant = evaluation?.dominant_error_type ?? skill.last_error_type;

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "المهارات", to: links.skills },
          { label: unit.title, to: links.unit(unit.id) },
        ]}
      />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h3 className="text-2xl font-extrabold leading-relaxed text-[#12302B]">
          {skill.name}
        </h3>
        <StatusChip status={skill.status} />
      </div>

      <div className="mb-9 grid items-start gap-4 lg:grid-cols-2">
        <section className="rounded-2xl bg-white p-5 ring-1 ring-[#E1ECE7]">
          <h4 className="mb-3 font-extrabold text-[#12302B]">نتيجة النظام</h4>
          <dl className="divide-y divide-[#E7F2ED] text-sm">
            <Fact label="الإتقان في آخر تقييم">
              {evaluation?.mastery != null ? (
                <>
                  <b className="text-lg tabular-nums text-[#12302B]">
                    {pct(evaluation.mastery)}٪
                  </b>{" "}
                  <span className="tabular-nums">
                    ({evaluation.correct_answers} من {evaluation.total_attempts}
                    )
                  </span>
                </>
              ) : skill.attempts > 0 ? (
                "لم تُقيَّم بعد"
              ) : (
                "لم يجب بعد"
              )}
            </Fact>
            <Fact label="إجابات صحيحة متتالية">
              <b className="text-lg tabular-nums text-[#12302B]">
                {skill.consecutive_correct}
              </b>{" "}
              (المطلوب {REQUIRED_STREAK})
            </Fact>
            <Fact label="الخطأ الغالب">
              {dominant ? <ErrorChip type={dominant} /> : "لا يوجد"}
            </Fact>
            {skill.intervention && (
              <Fact label="التدخل الجاري">
                الخطوة {skill.intervention.step_index} من{" "}
                {skill.intervention.steps_total}
              </Fact>
            )}
            {skill.missing_prerequisites?.length > 0 && (
              <Fact label="مهارات سابقة تنقصه">
                {skill.missing_prerequisites.map((p) => p.name).join("، ")}
              </Fact>
            )}
          </dl>
        </section>
        <CertificationPanel skill={skill} studentId={studentId} />
      </div>

      <Answers studentId={studentId} skillId={skill.id} />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
      <dt className="text-[#4C6A63]">{label}</dt>
      <dd className="text-[#4C6A63]">{children}</dd>
    </div>
  );
}

function Answers({
  studentId,
  skillId,
}: {
  studentId: number;
  skillId: number;
}) {
  const {
    data: answers = [],
    isLoading,
    isError,
  } = useSkillAnswers(studentId, skillId);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const numbered = answers.map((answer, index) => ({
    answer,
    number: index + 1,
  }));
  const wrong = numbered.filter(({ answer }) => !answer.is_correct);
  const shown = onlyWrong ? wrong : numbered;

  return (
    <Section
      title="إجابات التلميذ"
      aside={
        wrong.length > 0 && (
          <div className="flex gap-2">
            <Pill active={!onlyWrong} onClick={() => setOnlyWrong(false)}>
              الكل ({answers.length})
            </Pill>
            <Pill active={onlyWrong} onClick={() => setOnlyWrong(true)}>
              الخاطئة ({wrong.length})
            </Pill>
          </div>
        )
      }
    >
      {isLoading && <Loading />}
      {isError && (
        <Note tone="error">تعذر تحميل الإجابات. أعد تحميل الصفحة.</Note>
      )}
      {!isLoading && !isError && answers.length === 0 && (
        <Note>لم يُجب التلميذ على أي تمرين من هذه المهارة بعد.</Note>
      )}
      {shown.length > 0 && (
        <ol className="divide-y divide-[#E7F2ED] overflow-hidden rounded-2xl bg-white ring-1 ring-[#E1ECE7]">
          {shown.map(({ answer, number }) => (
            <AnswerRow key={answer.id} answer={answer} number={number} />
          ))}
        </ol>
      )}
    </Section>
  );
}

function AnswerRow({
  answer: a,
  number,
}: {
  answer: SkillAnswer;
  number: number;
}) {
  return (
    <li className="flex gap-4 px-5 py-4">
      <span
        role="img"
        aria-label={a.is_correct ? "صحيح" : "خطأ"}
        className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs ${a.is_correct ? "bg-[#E3F4EC] text-[#1B7F5C]" : "bg-[#FDECEA] text-[#B3392F]"}`}
      >
        {a.is_correct ? <CheckOutlined /> : <CloseOutlined />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="whitespace-pre-line break-words leading-relaxed text-[#12302B]">
          {a.chunk.content || a.chunk.title}
        </p>
        <p className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-[#4C6A63]">
          <span>
            اختار{" "}
            <b className={a.is_correct ? "text-[#1B7F5C]" : "text-[#B3392F]"}>
              {a.selected_option ?? a.answer}
            </b>
          </span>
          {!a.is_correct && a.correct_answer && (
            <span>
              الصحيح <b className="text-[#12302B]">{a.correct_answer}</b>
            </span>
          )}
        </p>
        {!a.is_correct && (a.error_type || a.feedback) && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#4C6A63]">
            {a.error_type && <ErrorChip type={a.error_type} />}
            {a.feedback && <span>{a.feedback}</span>}
          </p>
        )}
      </div>
      <div className="shrink-0 text-end text-xs leading-relaxed text-[#4C6A63]">
        <span className="block">السؤال {number}</span>
        <span className="block">{formatDate(a.timestamp)}</span>
        {a.context === "intervention" && (
          <span className="block">أثناء التدخل</span>
        )}
      </div>
    </li>
  );
}
