import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LeftOutlined } from "@ant-design/icons";
import { useStudentFile } from "../../../Services/Fatin/useTeacherContent";
import type { StudentFileSkill } from "../../../Services/Fatin/types";
import { Loading, pct } from "../../Student/fatinStudentUi";
import {
  Breadcrumb,
  CertChip,
  FOCUS,
  Note,
  SkillStrip,
  StatusChip,
  StripLegend,
  allUnits,
  awaitsTeacher,
  isWorked,
  unitSkills,
  useFileLinks,
} from "./studentFileUi";

/** Page 3 : les skills d'une unité, leçon par leçon. */
export default function StudentUnit({ studentId }: { studentId: number }) {
  const links = useFileLinks();
  const unitId = Number(useParams().unitId);
  const { data, isLoading, isError } = useStudentFile(studentId);
  const [showLocked, setShowLocked] = useState(false);

  if (isLoading) return <Loading />;
  if (isError)
    return <Note tone="error">تعذر تحميل الوحدة. أعد تحميل الصفحة.</Note>;

  const crumbs = [{ label: "المهارات", to: links.skills }];
  const unit = allUnits(data).find((u) => u.id === unitId);
  if (!unit)
    return (
      <>
        <Breadcrumb items={crumbs} />
        <Note>هذه الوحدة غير موجودة في ملف التلميذ.</Note>
      </>
    );

  const skills = unitSkills(unit);
  const isHidden = (s: StudentFileSkill) =>
    s.status === "locked" && !isWorked(s);
  const lockedCount = skills.filter(isHidden).length;
  const lessons = unit.lessons
    .map((lesson) => ({
      ...lesson,
      skills: lesson.skills.filter((s) => showLocked || !isHidden(s)),
    }))
    .filter((lesson) => lesson.skills.length > 0);

  return (
    <div>
      <Breadcrumb items={crumbs} />
      <h3 className="mb-4 text-2xl font-extrabold text-[#12302B]">
        {unit.title}
      </h3>
      {skills.length === 0 ? (
        <Note>لا مهارات في هذه الوحدة.</Note>
      ) : (
        <div className="mb-8 space-y-3">
          <SkillStrip skills={skills} tall />
          <StripLegend />
        </div>
      )}

      <div className="space-y-7">
        {lessons.map((lesson) => (
          <section key={lesson.id}>
            <h4 className="mb-2.5 font-bold text-[#4C6A63]">{lesson.title}</h4>
            <ul className="divide-y divide-[#E7F2ED] overflow-hidden rounded-2xl bg-white ring-1 ring-[#E1ECE7]">
              {lesson.skills.map((skill) => (
                <li key={skill.id}>
                  <SkillRow skill={skill} to={links.skill(unit.id, skill.id)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {lockedCount > 0 && (
        <button
          type="button"
          onClick={() => setShowLocked((v) => !v)}
          aria-expanded={showLocked}
          className={`mt-5 rounded text-sm font-bold text-[#0F5C47] underline-offset-4 hover:underline ${FOCUS}`}
        >
          {showLocked
            ? "إخفاء المهارات المقفلة"
            : `عرض المهارات المقفلة (${lockedCount})`}
        </button>
      )}
    </div>
  );
}

function SkillRow({ skill, to }: { skill: StudentFileSkill; to: string }) {
  if (!isWorked(skill))
    return (
      <div className="flex items-center justify-between gap-4 px-5 py-4 text-[#4C6A63]">
        <span>{skill.name}</span>
        <StatusChip status={skill.status} />
      </div>
    );

  const mastery = skill.last_evaluation?.mastery;
  return (
    <Link
      to={to}
      className={`flex flex-col gap-3 px-5 py-4 hover:bg-[#F3F9F6] sm:flex-row sm:items-center sm:justify-between ${FOCUS} focus-visible:-outline-offset-2`}
    >
      <b className="min-w-0 leading-relaxed text-[#12302B]">{skill.name}</b>
      <span className="flex shrink-0 flex-wrap items-center gap-2.5">
        {mastery != null && (
          <span className="text-sm text-[#4C6A63]">
            الإتقان{" "}
            <b className="tabular-nums text-[#12302B]">{pct(mastery)}٪</b>
          </span>
        )}
        <StatusChip status={skill.status} />
        {awaitsTeacher(skill) ? (
          <span className="text-xs font-bold text-[#8A5A00]">بانتظار رأيك</span>
        ) : (
          skill.teacher_confirmation.value !== "none" && (
            <span className="flex items-center gap-1.5 text-xs text-[#4C6A63]">
              شهادتك <CertChip value={skill.teacher_confirmation.value} />
            </span>
          )
        )}
        <LeftOutlined
          aria-hidden
          className="ms-auto text-xs text-[#4C6A63] sm:ms-1"
        />
      </span>
    </Link>
  );
}
