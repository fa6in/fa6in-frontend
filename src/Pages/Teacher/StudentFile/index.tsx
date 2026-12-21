import { useEffect } from "react";
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ArrowRightOutlined } from "@ant-design/icons";
import {
  useStudentErrors,
  useStudentFile,
  useStudentLearningTrace,
  useStudentSummary,
  useTeacherStudents,
} from "../../../Services/Fatin/useTeacherContent";
import {
  attentionText,
  formatDate,
  personName,
} from "../../../ui/fatinDashboardUi";
import { Loading } from "../../Student/fatinStudentUi";
import StudentErrors from "./StudentErrors";
import StudentOverview from "./StudentOverview";
import StudentSkill from "./StudentSkill";
import StudentTrace from "./StudentTrace";
import StudentUnit from "./StudentUnit";
import StudentUnits from "./StudentUnits";
import { FOCUS, Note, useFileLinks } from "./studentFileUi";

// Fiche élève, vue enseignant (spéc. 3.3), une page par question :
//   /students/:id                          vue d'ensemble
//   /students/:id/skills                   unités
//   /students/:id/skills/:unitId           skills d'une unité
//   /students/:id/skills/:unitId/:skillId  une skill : résultat, attestation, réponses
//   /students/:id/errors, /trace           erreurs, parcours
export default function StudentFilePages() {
  const studentId = Number(useParams().studentId);
  const { pathname, state } = useLocation();
  const links = useFileLinks();
  const { data: list = [] } = useTeacherStudents();
  const { data: summary, isLoading, isError } = useStudentSummary(studentId);
  const row = list.find((item) => item.student_id === studentId);

  // Chargés dès l'ouverture : changer d'onglet n'affiche plus d'indicateur de chargement.
  useStudentFile(studentId);
  useStudentErrors(studentId);
  useStudentLearningTrace(studentId);

  // Une unité ou une skill s'ouvre en haut de page ; un onglet garde la position.
  const keepScroll = (state as { tab?: boolean } | null)?.tab === true;
  useEffect(() => {
    if (!keepScroll) window.scrollTo(0, 0);
  }, [pathname, keepScroll]);

  if (isLoading) return <Loading />;

  const name = summary ? personName(summary) : "";
  const reason = row?.needs_attention ? attentionText(row) : "";
  const tabs = [
    { to: links.overview, label: "نظرة عامة", end: true },
    { to: links.skills, label: "المهارات" },
    { to: links.errors, label: "الأخطاء" },
    { to: links.trace, label: "مسار التعلم" },
  ];

  return (
    <div className="px-3 pb-12 sm:px-4 md:px-7" dir="rtl">
      <div className="mx-auto max-w-[1080px]">
        <BackLink />
        {isError || !summary ? (
          <Note tone="error">تعذر تحميل ملف هذا التلميذ.</Note>
        ) : (
          <>
            <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
              <span
                aria-hidden
                className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#0F5C47] text-2xl font-extrabold text-white"
              >
                {name.slice(0, 1)}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-2xl font-extrabold text-[#12302B]">
                  {name}
                </h2>
                <p className="text-sm text-[#4C6A63]">
                  {summary.wilaya_name && `${summary.wilaya_name}، `}
                  آخر نشاط {formatDate(summary.last_active)}
                </p>
              </div>
              {reason && (
                <p className="rounded-xl bg-[#FDECEA] px-4 py-2 text-sm font-bold text-[#B3392F]">
                  {reason}
                </p>
              )}
            </header>

            <nav
              aria-label="صفحات ملف التلميذ"
              className="mb-7 overflow-x-auto border-b border-[#D5E3DD]"
            >
              <ul className="flex min-w-max gap-6">
                {tabs.map((tab) => (
                  <li key={tab.label}>
                    <NavLink
                      to={tab.to}
                      end={tab.end}
                      state={{ tab: true }}
                      className={({ isActive }) =>
                        `block border-b-[3px] px-1 pb-3 pt-2 ${FOCUS} focus-visible:-outline-offset-2 ${isActive ? "border-[#0F5C47] font-extrabold text-[#0F5C47]" : "border-transparent text-[#4C6A63] hover:text-[#12302B]"}`
                      }
                    >
                      {tab.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>

            <Routes>
              <Route
                index
                element={
                  <StudentOverview studentId={studentId} summary={summary} />
                }
              />
              <Route
                path="skills"
                element={<StudentUnits studentId={studentId} />}
              />
              <Route
                path="skills/:unitId"
                element={<StudentUnit studentId={studentId} />}
              />
              <Route
                path="skills/:unitId/:skillId"
                element={<StudentSkill key={pathname} studentId={studentId} />}
              />
              <Route
                path="errors"
                element={
                  <StudentErrors studentId={studentId} summary={summary} />
                }
              />
              <Route
                path="trace"
                element={<StudentTrace studentId={studentId} />}
              />
              <Route
                path="*"
                element={<Navigate to={links.overview} replace />}
              />
            </Routes>
          </>
        )}
      </div>
    </div>
  );
}

/** Retour à la page d'origine : tableau de la classe, ou liste des élèves avec ses filtres. */
function BackLink() {
  const [params] = useSearchParams();
  const classroom = params.get("classroom");
  const fromClass = params.get("from") === "class" && classroom;
  const listParams = new URLSearchParams(params);
  listParams.delete("from");
  const to = fromClass
    ? `/classes/${classroom}`
    : `/students${listParams.size ? `?${listParams}` : ""}`;
  return (
    <Link
      to={to}
      className={`mb-4 inline-flex items-center gap-2 rounded text-sm font-bold text-[#0F5C47] hover:underline hover:underline-offset-4 ${FOCUS}`}
    >
      <ArrowRightOutlined aria-hidden className="text-xs" />
      {fromClass ? "لوحة القسم" : classroom ? "تلاميذ القسم" : "التلاميذ"}
    </Link>
  );
}
