import { useMemo, useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Spin } from "antd";
import {
  ArrowRightOutlined,
  BellOutlined,
  CheckCircleOutlined,
  LeftOutlined,
  ReadOutlined,
} from "@ant-design/icons";
import {
  useCertifyAll,
  useClassUnits,
  useClassroomDashboard,
  useStudentsPathSummary,
  type StudentPathSummary,
} from "../../Services/Fatin/useTeacherClasses";
import type {
  ClassStudentRow,
  ErrorCategory,
  StrugglingSkill,
} from "../../Services/Fatin/types";
import { usePendingConfirmations } from "../../Services/Fatin/useTeacherContent";
import { useFatinQuery } from "../../ui/FatinChrome";
import FatinModal from "../../ui/FatinModal";
import {
  ERROR_TEXT,
  ERROR_TINT,
  attentionText,
  formatDate,
  personName,
} from "../../ui/fatinDashboardUi";
import { currentProgrammeWeek } from "../../utils/schoolCalendar";
import { Loading } from "../Student/fatinStudentUi";
import {
  AR_STUDENTS,
  AR_WEEKS,
  arCount,
  openAlertsText,
} from "../../utils/arabicCount";
import { ErrorChip, FOCUS, Note, Section } from "./StudentFile/studentFileUi";

// Écran « لوحة القسم » (spéc. 3.2), un onglet par question :
//   التلاميذ     qui a besoin de moi ? (à suivre d'abord, puis le reste de la classe)
//   صورة القسم   que faut-il réexpliquer ? (skills difficiles, répartition des erreurs)

/** Écart (en semaines) au-delà duquel un élève est signalé en retard (spéc. 6.6 BEHIND_CLASS_WEEKS). */
const BEHIND_CLASS_WEEKS = 3;
const ERROR_ORDER: ErrorCategory[] = ["concept", "procedure", "careless"];

const FOCUS_ON_GREEN =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

type Paths = Map<number, StudentPathSummary | null | undefined>;

const needsTeacher = (row: ClassStudentRow) =>
  row.needs_attention || row.open_alerts > 0;

const fileUrl = (studentId: number, classroomId: number) =>
  `/students/${studentId}?classroom=${classroomId}&from=class`;

export default function FatinClassDashboard() {
  const classroomId = Number(useParams().classroomId) || null;
  const { data, isLoading, isError } = useClassroomDashboard(classroomId);
  const [params, setParams] = useSearchParams();
  const picture = params.get("view") === "picture";
  const classWeek = currentProgrammeWeek();

  const students = useMemo(() => data?.students ?? [], [data]);
  const paths = useStudentsPathSummary(students.map((s) => s.student_id));

  // Les élèves à surveiller d'abord : alertes ouvertes, puis signal de suivi, puis nom.
  const rows = useMemo(
    () =>
      [...students].sort(
        (a, b) =>
          (b.open_alerts ?? 0) - (a.open_alerts ?? 0) ||
          Number(b.needs_attention) - Number(a.needs_attention) ||
          personName(a).localeCompare(personName(b), "ar"),
      ),
    [students],
  );

  if (isLoading) return <Loading />;

  if (isError || !data) {
    return (
      <Page>
        <Note tone="error">تعذر تحميل القسم. قد لا يكون من أقسامك.</Note>
      </Page>
    );
  }

  const { classroom, overview } = data;
  const openAlerts =
    overview.open_alerts ??
    students.reduce((n, s) => n + (s.open_alerts ?? 0), 0);
  // Le Backend trie par nombre d'élèves qui n'ont pas maîtrisé la skill.
  const hardest = overview.struggling_skills[0];
  const setPicture = (next: boolean) =>
    setParams(next ? { view: "picture" } : {}, { replace: true });

  return (
    <Page>
      <header className="mb-4 rounded-3xl bg-[#0F5C47] text-white">
        <div className="flex flex-wrap items-start justify-between gap-4 px-5 pt-6 sm:px-7 sm:pt-7">
          <div className="min-w-0">
            <h2 className="break-words text-3xl font-extrabold leading-tight sm:text-4xl">
              {classroom.name}
            </h2>
            <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-white/85">
              {[
                classroom.level_name,
                classroom.school,
                arCount(overview.class_size, AR_STUDENTS, "لا تلاميذ"),
              ]
                .filter(Boolean)
                .map((text) => (
                  <bdi key={text}>{text}</bdi>
                ))}
            </p>
          </div>
          <CertifyAllButton
            classroomId={classroom.id}
            levelId={classroom.level}
            students={students.map((s) => ({
              id: s.student_id,
              name: personName(s),
            }))}
          />
        </div>
        <ProgrammePace
          rows={rows}
          paths={paths}
          classWeek={classWeek}
          classroomId={classroom.id}
        />
      </header>

      <div className="mb-7 grid gap-4 md:grid-cols-2">
        <NextStep
          icon={<BellOutlined />}
          tone={openAlerts > 0 ? "alert" : "calm"}
          title={openAlertsText(openAlerts)}
          action={openAlerts > 0 ? "افتح التنبيهات" : undefined}
          to={`/alerts?classroom=${classroom.id}`}
        />
        <NextStep
          icon={<ReadOutlined />}
          tone={hardest ? "warn" : "calm"}
          title={
            hardest
              ? `أعد شرح «${hardest.skill.name}»`
              : "لا مهارة تحتاج إلى إعادة شرح"
          }
          detail={
            hardest
              ? `لم يتقنها ${hardest.students_not_mastered} من ${overview.class_size}`
              : undefined
          }
          action={hardest ? "صورة القسم" : undefined}
          to="?view=picture"
        />
      </div>

      <div
        role="tablist"
        aria-label="أقسام لوحة القسم"
        className="mb-7 flex gap-6 border-b border-[#D5E3DD]"
      >
        <Tab id="students" active={!picture} onClick={() => setPicture(false)}>
          التلاميذ
        </Tab>
        <Tab id="picture" active={picture} onClick={() => setPicture(true)}>
          صورة القسم
        </Tab>
      </div>

      <div
        role="tabpanel"
        id="class-panel"
        aria-labelledby={picture ? "tab-picture" : "tab-students"}
        className="space-y-9"
      >
        {picture ? (
          <>
            <StrugglingSkills
              skills={overview.struggling_skills}
              classSize={overview.class_size}
              days={overview.period_days}
            />
            <ErrorDistribution distribution={overview.error_distribution} />
          </>
        ) : rows.length === 0 ? (
          <Note>لا يوجد تلاميذ في هذا القسم بعد.</Note>
        ) : (
          <Students
            rows={rows}
            paths={paths}
            classWeek={classWeek}
            classroomId={classroom.id}
          />
        )}
      </div>
    </Page>
  );
}

function Page({ children }: { children: ReactNode }) {
  return (
    <div className="px-3 pb-12 sm:px-4 md:px-7" dir="rtl">
      <div className="mx-auto max-w-[1080px]">
        <Link
          to="/classes"
          className={`mb-4 inline-flex items-center gap-2 rounded text-sm font-bold text-[#0F5C47] hover:underline hover:underline-offset-4 ${FOCUS}`}
        >
          <ArrowRightOutlined aria-hidden className="text-xs" />
          أقسامي
        </Link>
        {children}
      </div>
    </div>
  );
}

function Tab({
  id,
  active,
  onClick,
  children,
}: {
  id: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      id={`tab-${id}`}
      aria-selected={active}
      aria-controls="class-panel"
      onClick={onClick}
      className={`-mb-px border-b-[3px] px-1 pb-3 pt-2 ${FOCUS} ${active ? "border-[#0F5C47] font-extrabold text-[#0F5C47]" : "border-transparent text-[#4C6A63] hover:text-[#12302B]"}`}
    >
      {children}
    </button>
  );
}

const STEP_TONE = {
  alert: "bg-[#FDECEA] text-[#B3392F]",
  warn: "bg-[#FFF4D6] text-[#8A5A00]",
  calm: "bg-[#E3F4EC] text-[#1B7F5C]",
};

/** Par où commencer : une phrase et, s'il y a quelque chose à faire, le lien pour le faire. */
function NextStep({
  icon,
  tone,
  title,
  detail,
  action,
  to,
}: {
  icon: ReactNode;
  tone: keyof typeof STEP_TONE;
  title: string;
  detail?: string;
  action?: string;
  to: string;
}) {
  const body = (
    <>
      <span
        aria-hidden
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-xl ${STEP_TONE[tone]}`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block leading-relaxed text-[#12302B]">{title}</b>
        {detail && (
          <span className="block text-sm text-[#4C6A63]">{detail}</span>
        )}
        {action && (
          <span className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#0F5C47]">
            {action}
            <LeftOutlined aria-hidden className="text-[10px]" />
          </span>
        )}
      </span>
    </>
  );
  const cls =
    "flex items-center gap-4 rounded-2xl bg-white px-5 py-4 ring-1 ring-[#E1ECE7]";
  return action ? (
    <Link to={to} className={`${cls} hover:ring-[#0F5C47] ${FOCUS}`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/**
 * « تأكيد الكل » (spéc. 3.5) : confirmer d'un coup les maîtrises de la classe
 * (ou d'une unité). L'aperçu montre, avant de valider, combien de skills et
 * quels élèves seront concernés.
 */
function CertifyAllButton({
  classroomId,
  levelId,
  students,
}: {
  classroomId: number;
  levelId: number;
  students: { id: number; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [unitId, setUnitId] = useState<number | null>(null);
  const units = useClassUnits(open ? levelId : null);
  const certify = useCertifyAll(classroomId);
  const pending = usePendingConfirmations(
    students.map((s) => s.id),
    unitId,
    open,
  );
  const names = new Map(students.map((s) => [s.id, s.name]));
  const concerned = pending.perStudent.filter((s) => s.count > 0);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setUnitId(null);
          setOpen(true);
        }}
        className={`inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-extrabold text-[#0F5C47] hover:bg-[#E3F4EC] ${FOCUS_ON_GREEN}`}
      >
        <CheckCircleOutlined aria-hidden />
        تأكيد المهارات المتقنة
      </button>

      <FatinModal
        open={open}
        title="تأكيد الإتقان دفعة واحدة"
        subtitle="تشهد بأن التلاميذ أتقنوا فعلاً المهارات التي أتقنوها حسب النظام. يرى الولي: «أكّد المعلم الإتقان»."
        okText="تأكيد الآن"
        loading={certify.isPending}
        disableOk={pending.isLoading || pending.total === 0}
        onOk={() =>
          certify.mutate({ unitId }, { onSuccess: () => setOpen(false) })
        }
        onClose={() => setOpen(false)}
      >
        <label
          htmlFor="certify-all-scope"
          className="mb-1.5 block text-sm font-bold text-[#12302B]"
        >
          ماذا تريد أن تؤكد؟
        </label>
        <select
          id="certify-all-scope"
          className="fatin-field"
          value={unitId ?? ""}
          disabled={units.isLoading}
          onChange={(event) =>
            setUnitId(event.target.value ? Number(event.target.value) : null)
          }
        >
          <option value="">كل وحدات القسم</option>
          {(units.data ?? []).map((unit) => (
            <option key={unit.id} value={unit.id}>
              الوحدة {unit.code} · {unit.title}
            </option>
          ))}
        </select>

        <div className="mt-4" aria-live="polite">
          {pending.isLoading ? (
            <p className="flex items-center gap-2 rounded-xl bg-[#F3F7F5] px-3 py-3 text-sm text-[#4C6A63]">
              <Spin size="small" /> جارٍ البحث عن المهارات التي تنتظر تأكيدك…
            </p>
          ) : pending.total === 0 ? (
            <p className="rounded-xl bg-[#F3F7F5] px-3 py-3 text-sm text-[#4C6A63]">
              لا توجد مهارات متقنة تنتظر تأكيدك في هذا النطاق.
            </p>
          ) : (
            <div className="rounded-xl bg-[#E3F4EC] px-3 py-3">
              <p className="text-sm text-[#12302B]">
                سيُضاف تأكيدك على:{" "}
                <b className="tabular-nums">{pending.total}</b> من المهارات
                المتقنة، عند <b className="tabular-nums">{concerned.length}</b>{" "}
                من التلاميذ.
              </p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {concerned.map((s) => (
                  <li
                    key={s.studentId}
                    className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#0F5C47]"
                  >
                    {names.get(s.studentId) ?? `#${s.studentId}`} ·{" "}
                    <span className="tabular-nums">{s.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <ul className="mt-3 space-y-1 text-xs leading-relaxed text-[#4C6A63]">
          <li>ما أكدته أو رفضته من قبل لا يتغير.</li>
          <li>
            التأكيد لا يغيّر حالة المهارات ولا مسار التلاميذ، ويمكنك رفض أي مهارة
            لاحقاً من ملف التلميذ.
          </li>
        </ul>
      </FatinModal>
    </>
  );
}

function Avatar({ row }: { row: ClassStudentRow }) {
  return (
    <span
      aria-hidden
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-lg font-extrabold ${needsTeacher(row) ? "bg-[#FDECEA] text-[#B3392F]" : "bg-[#E3F4EC] text-[#0F5C47]"}`}
    >
      {personName(row).slice(0, 1)}
    </span>
  );
}

// Avancement par rapport à la classe ----------------------------------------

const MAX_NAMES = 4;

/** La semaine de la classe, puis qui est en retard, qui suit et qui est en avance, par leur nom. */
function ProgrammePace({
  rows,
  paths,
  classWeek,
  classroomId,
}: {
  rows: ClassStudentRow[];
  paths: Paths;
  classWeek: number | null;
  classroomId: number;
}) {
  if (classWeek === null || rows.length === 0) return <div className="pb-7" />;

  const loading = rows.some((row) => paths.get(row.student_id) === undefined);
  const late: ClassStudentRow[] = [];
  const along: ClassStudentRow[] = [];
  const ahead: ClassStudentRow[] = [];
  let unknown = 0;
  for (const row of rows) {
    const week = paths.get(row.student_id)?.week;
    if (week == null) unknown += 1;
    else if (classWeek - week >= BEHIND_CLASS_WEEKS) late.push(row);
    else if (week > classWeek) ahead.push(row);
    else along.push(row);
  }

  return (
    <div className="px-5 pb-6 pt-6 sm:px-7 sm:pb-7">
      <p className="mb-3 text-lg font-bold">
        القسم الآن في الأسبوع {classWeek} من البرنامج
      </p>
      <dl className="grid gap-3 md:grid-cols-3">
        <PaceGroup
          label="متأخرون عن القسم"
          hint={`${BEHIND_CLASS_WEEKS} أسابيع أو أكثر`}
          rows={late}
          loading={loading}
          classroomId={classroomId}
          highlight
        />
        <PaceGroup
          label="يسيرون مع القسم"
          hint={`بفارق أقل من ${BEHIND_CLASS_WEEKS} أسابيع`}
          rows={along}
          loading={loading}
          classroomId={classroomId}
        />
        <PaceGroup
          label="متقدمون على القسم"
          hint="وصلوا إلى أسبوع لاحق"
          rows={ahead}
          loading={loading}
          classroomId={classroomId}
        />
      </dl>
      {!loading && unknown > 0 && (
        <p className="mt-3 text-sm text-white/85">
          تلاميذ لا أسبوع مفتوح لهم، ولا يدخلون في هذه الأعداد: {unknown}
        </p>
      )}
    </div>
  );
}

function PaceGroup({
  label,
  hint,
  rows,
  loading,
  classroomId,
  highlight,
}: {
  label: string;
  hint: string;
  rows: ClassStudentRow[];
  loading: boolean;
  classroomId: number;
  highlight?: boolean;
}) {
  const alert = highlight && !loading && rows.length > 0;
  return (
    <div
      className={`rounded-2xl px-4 py-4 ${alert ? "bg-[#FFE3DE] text-[#8F2A21]" : "bg-white/10 text-white"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <dt>
          <b className="block">{label}</b>
          <span className={`text-sm ${alert ? "" : "text-white/85"}`}>
            {hint}
          </span>
        </dt>
        <dd className="text-3xl font-extrabold leading-none tabular-nums">
          {loading ? <span className="opacity-50">…</span> : rows.length}
        </dd>
      </div>
      {!loading && rows.length > 0 && (
        <dd className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-bold">
          {rows.slice(0, MAX_NAMES).map((row) => (
            <Link
              key={row.student_id}
              to={fileUrl(row.student_id, classroomId)}
              className={`rounded underline underline-offset-4 hover:no-underline ${alert ? FOCUS : FOCUS_ON_GREEN}`}
            >
              {personName(row)}
            </Link>
          ))}
          {rows.length > MAX_NAMES && (
            <span className="font-normal">
              والباقون: {rows.length - MAX_NAMES}
            </span>
          )}
        </dd>
      )}
    </div>
  );
}

// أ) Liste des élèves -----------------------------------------------------

function Students({
  rows,
  ...rest
}: {
  rows: ClassStudentRow[];
  paths: Paths;
  classWeek: number | null;
  classroomId: number;
}) {
  const query = useFatinQuery().trim().toLowerCase();
  const found = rows.filter((row) =>
    `${personName(row)} ${row.username}`.toLowerCase().includes(query),
  );
  const follow = found.filter(needsTeacher);
  const others = found.filter((row) => !needsTeacher(row));

  if (found.length === 0)
    return <Note>لا يوجد تلميذ بهذا الاسم في القسم.</Note>;

  return (
    <>
      {follow.length > 0 && (
        <Section
          title="يحتاجون إلى متابعتك"
          aside={<Count n={follow.length} />}
        >
          <ul className="grid gap-4 md:grid-cols-2">
            {follow.map((row) => (
              <FollowCard key={row.student_id} row={row} {...rest} />
            ))}
          </ul>
        </Section>
      )}
      {others.length > 0 && (
        <Section
          title={follow.length > 0 ? "بقية التلاميذ" : "التلاميذ"}
          aside={<Count n={others.length} />}
        >
          <StudentList rows={others} {...rest} />
        </Section>
      )}
    </>
  );
}

function Count({ n }: { n: number }) {
  return (
    <span className="text-sm text-[#4C6A63]">{arCount(n, AR_STUDENTS)}</span>
  );
}

const STRETCHED_LINK =
  "block font-bold text-[#12302B] after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-[#0F5C47]";

function lastActivity(row: ClassStudentRow) {
  return row.last_active
    ? `آخر نشاط ${formatDate(row.last_active)}`
    : "لا نشاط بعد";
}

/** Élève à suivre : la raison d'abord, puis où il en est. Toute la carte ouvre sa fiche. */
function FollowCard({
  row,
  paths,
  classWeek,
  classroomId,
}: {
  row: ClassStudentRow;
  paths: Paths;
  classWeek: number | null;
  classroomId: number;
}) {
  const path = paths.get(row.student_id);
  const reason = row.needs_attention ? attentionText(row) : "";
  return (
    <li className="relative flex flex-col justify-between gap-5 rounded-2xl bg-white p-5 ring-1 ring-[#E1ECE7] hover:ring-[#0F5C47]">
      <div className="flex items-start gap-3">
        <Avatar row={row} />
        <div className="min-w-0 flex-1">
          <Link
            to={fileUrl(row.student_id, classroomId)}
            className={`${STRETCHED_LINK} text-lg leading-snug`}
          >
            {personName(row)}
          </Link>
          <span className="text-sm text-[#4C6A63]">{lastActivity(row)}</span>
        </div>
        <AlertsLink row={row} />
      </div>
      {reason && (
        <p className="font-bold leading-relaxed text-[#B3392F]">{reason}</p>
      )}
      <div className="grid grid-cols-2 items-start gap-5 border-t border-[#E7F2ED] pt-4">
        <WeekCell path={path} classWeek={classWeek} />
        <MasteredCell path={path} />
      </div>
    </li>
  );
}

function AlertsLink({ row }: { row: ClassStudentRow }) {
  if (!(row.open_alerts > 0)) return null;
  return (
    <Link
      to={`/alerts?student=${row.student_id}`}
      aria-label={`تنبيهات ${personName(row)}: ${row.open_alerts}`}
      className={`relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#FDECEA] px-3 py-1.5 text-xs font-bold text-[#B3392F] hover:bg-[#F9D9D5] ${FOCUS}`}
    >
      <BellOutlined aria-hidden />
      تنبيهات <span className="tabular-nums">({row.open_alerts})</span>
    </Link>
  );
}

function StudentList({
  rows,
  paths,
  classWeek,
  classroomId,
}: {
  rows: ClassStudentRow[];
  paths: Paths;
  classWeek: number | null;
  classroomId: number;
}) {
  return (
    <ul className="divide-y divide-[#E7F2ED] overflow-hidden rounded-2xl bg-white ring-1 ring-[#E1ECE7]">
      {rows.map((row) => {
        const path = paths.get(row.student_id);
        return (
          // Toute la ligne ouvre la fiche (lien étiré).
          <li
            key={row.student_id}
            className="relative grid grid-cols-2 items-center gap-x-6 gap-y-3 px-5 py-3.5 hover:bg-[#F3F9F6] md:grid-cols-[minmax(0,1fr)_9rem_14rem_1rem]"
          >
            <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
              <Avatar row={row} />
              <div className="min-w-0">
                <Link
                  to={fileUrl(row.student_id, classroomId)}
                  className={STRETCHED_LINK}
                >
                  {personName(row)}
                </Link>
                <span className="block text-sm text-[#4C6A63]">
                  {lastActivity(row)}
                </span>
              </div>
            </div>
            <WeekCell path={path} classWeek={classWeek} />
            <MasteredCell path={path} />
            <LeftOutlined
              aria-hidden
              className="hidden text-xs text-[#4C6A63] md:block"
            />
          </li>
        );
      })}
    </ul>
  );
}

function WeekCell({
  path,
  classWeek,
}: {
  path: StudentPathSummary | null | undefined;
  classWeek: number | null;
}) {
  if (path === undefined) return <Spin size="small" />;
  if (path === null || path.week === null)
    return <span className="text-sm text-[#4C6A63]">لا أسبوع مفتوح</span>;
  const behind = classWeek !== null ? classWeek - path.week : 0;
  return (
    <div className="text-sm text-[#4C6A63]">
      الأسبوع <b className="tabular-nums text-[#12302B]">{path.week}</b>
      {behind >= BEHIND_CLASS_WEEKS && (
        <span className="block text-xs font-bold text-[#8A5A00]">
          متأخر {arCount(behind, AR_WEEKS)}
        </span>
      )}
    </div>
  );
}

function MasteredCell({
  path,
}: {
  path: StudentPathSummary | null | undefined;
}) {
  if (path === undefined) return <Spin size="small" />;
  if (path === null || path.total === 0)
    return <span className="text-sm text-[#4C6A63]">لا مهارات بعد</span>;
  return (
    <div className="text-sm text-[#4C6A63]">
      أتقن <b className="tabular-nums text-[#12302B]">{path.mastered}</b> من{" "}
      <span className="tabular-nums">{path.total}</span>
      <Bar share={path.mastered / path.total} color="#1B7F5C" />
    </div>
  );
}

function Bar({ share, color }: { share: number; color: string }) {
  return (
    <div
      aria-hidden
      className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#E1ECE7]"
    >
      <div
        className="h-full rounded-full"
        style={{ width: `${Math.min(100, share * 100)}%`, background: color }}
      />
    </div>
  );
}

// ب) « صورة القسم » -------------------------------------------------------

function StrugglingSkills({
  skills,
  classSize,
  days,
}: {
  skills: StrugglingSkill[];
  classSize: number;
  days: number;
}) {
  return (
    <Section
      title="مهارات تحتاج إلى إعادة شرح"
      aside={
        <span className="text-sm text-[#4C6A63]">
          آخر <span className="tabular-nums">{days}</span> يومًا
        </span>
      }
    >
      {skills.length === 0 ? (
        <Note>لا تعثر ملحوظ في هذه الفترة.</Note>
      ) : (
        <ul className="divide-y divide-[#E7F2ED] overflow-hidden rounded-2xl bg-white ring-1 ring-[#E1ECE7]">
          {skills.map((row) => (
            <li
              key={row.skill.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8"
            >
              <div className="min-w-0">
                <b className="block leading-relaxed text-[#12302B]">
                  {row.skill.name}
                </b>
                {row.dominant_error_type && (
                  <span className="mt-1.5 flex items-center gap-2 text-sm text-[#4C6A63]">
                    الخطأ الغالب <ErrorChip type={row.dominant_error_type} />
                  </span>
                )}
              </div>
              <div className="w-full shrink-0 text-sm text-[#4C6A63] sm:w-52">
                لم يتقنها{" "}
                <b className="tabular-nums text-[#12302B]">
                  {row.students_not_mastered}
                </b>{" "}
                من <span className="tabular-nums">{classSize}</span>
                <Bar
                  share={classSize ? row.students_not_mastered / classSize : 0}
                  color="#C4564A"
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function ErrorDistribution({
  distribution,
}: {
  distribution: Record<ErrorCategory, number>;
}) {
  const total = ERROR_ORDER.reduce((n, k) => n + (distribution[k] ?? 0), 0);
  return (
    <Section title="أنواع الأخطاء في القسم">
      {total === 0 ? (
        <Note>لا أخطاء مسجلة في هذه الفترة.</Note>
      ) : (
        <div className="rounded-2xl bg-white p-5 ring-1 ring-[#E1ECE7]">
          <div aria-hidden className="flex h-4 gap-1">
            {ERROR_ORDER.filter((k) => distribution[k] > 0).map((k) => (
              <span
                key={k}
                className="rounded-sm first:rounded-s-full last:rounded-e-full"
                style={{ flexGrow: distribution[k], background: ERROR_TINT[k] }}
              />
            ))}
          </div>
          <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3">
            {ERROR_ORDER.map((k) => {
              const n = distribution[k] ?? 0;
              return (
                <div key={k} className="flex items-baseline gap-2">
                  <span
                    aria-hidden
                    className="h-3 w-3 self-center rounded-sm"
                    style={{ background: ERROR_TINT[k] }}
                  />
                  <dt className="text-sm text-[#4C6A63]">{ERROR_TEXT[k]}</dt>
                  <dd className="flex items-baseline gap-1.5 tabular-nums">
                    <b className="text-xl font-extrabold text-[#12302B]">{n}</b>
                    <span className="text-sm text-[#4C6A63]">
                      ({Math.round((n / total) * 100)}٪)
                    </span>
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </Section>
  );
}
