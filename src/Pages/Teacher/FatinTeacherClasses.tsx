import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Tooltip } from "antd";
import {
  ArrowLeftOutlined,
  BellOutlined,
  CalendarOutlined,
  PlusOutlined,
  ReadOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { useClassroomsOverview, type ClassroomOverview } from "../../Services/Fatin/useTeacherClasses";
import { useFatinChrome, useFatinQuery } from "../../ui/FatinChrome";
import { EmptyNote, Loading } from "../Student/fatinStudentUi";
import { AR_CLASSES, AR_STUDENTS, arCount } from "../../utils/arabicCount";

// Écran « أقسامي » (spéc. 3.1) : nom, niveau, matière, nombre d'élèves,
// semaine courante et alertes ouvertes de chaque classe, + « إنشاء قسم ».
// Ce que le Backend ne fournit pas encore est affiché vide (NotYet) ou
// désactivé, et se remplit seul dès que le champ arrive dans l'API.

/** Couleur fixe de chaque information, identique sur toutes les cartes. */
const TONES = {
  subject: "bg-[#E3F4EC] text-[#0F5C47]",
  students: "bg-[#EAF2FB] text-[#2A6AA8]",
  week: "bg-[#FFF4D6] text-[#8A5A00]",
  alert: "bg-[#FDECEA] text-[#B3392F]",
  calm: "bg-[#F3F7F5] text-[#4C6A63]",
} as const;

/** Marque de la classe : le nom entier s'il est court (« 1ب », « 5A »), sinon la 1re lettre du 1er mot, sans l'article « ال ». */
function initials(name: string) {
  const compact = name.replace(/[^\p{L}\p{N}]/gu, "");
  if (compact.length > 0 && compact.length <= 3) return compact;
  const first = (name.match(/[\p{L}\p{N}]+/u)?.[0] ?? "").replace(/^ال(?=\p{L}{2})/u, "");
  return first.slice(0, 1) || "؟";
}

export default function FatinTeacherClasses() {
  const { overviews, isLoading, isError } = useClassroomsOverview();
  const query = useFatinQuery();

  const totalStudents = overviews.reduce((sum, o) => sum + o.classroom.students_count, 0);
  useFatinChrome({
    subtitle: overviews.length
      ? `${arCount(overviews.length, AR_CLASSES)} · ${arCount(totalStudents, AR_STUDENTS)}`
      : "",
  });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return overviews
      .filter((o) => !q || `${o.classroom.name} ${o.classroom.level_name} ${o.classroom.school}`.toLowerCase().includes(q))
      .sort((a, b) => a.classroom.name.localeCompare(b.classroom.name, "ar"));
  }, [overviews, query]);

  if (isLoading) return <Loading />;

  return (
    <div className="px-3 pb-8 sm:px-4 md:px-7" dir="rtl">
      <div className="mb-3 flex justify-end">
        {/* 3.6 : la création de classe par l'enseignant n'est pas encore permise par le Backend (403). */}
        <Tooltip title="إنشاء القسم من حساب المعلم غير متاح بعد. يُنشئ مدير النظام الأقسام حالياً.">
          <span>
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="inline-flex h-10 cursor-not-allowed items-center gap-2 rounded-full bg-[#0F5C47] px-4 text-sm font-extrabold text-white opacity-40"
            >
              <PlusOutlined aria-hidden />
              إنشاء قسم
            </button>
          </span>
        </Tooltip>
      </div>

      {isError && (
        <p className="mb-3 rounded-2xl bg-[#FDECEA] px-4 py-3 text-sm text-[#B3392F]">تعذر تحميل الأقسام.</p>
      )}
      {!isError && overviews.length === 0 && (
        <EmptyNote>لا توجد أقسام مرتبطة بحسابك بعد. يربط مدير النظام المعلم بأقسامه.</EmptyNote>
      )}
      {overviews.length > 0 && rows.length === 0 && <EmptyNote>لا يوجد قسم يطابق البحث.</EmptyNote>}

      <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((overview) => (
          <ClassCard key={overview.classroom.id} overview={overview} />
        ))}
      </div>
    </div>
  );
}

function ClassCard({ overview }: { overview: ClassroomOverview }) {
  const { classroom, subject, week, weekFromCalendar, openAlerts } = overview;
  const hasAlerts = (openAlerts ?? 0) > 0;
  const where = [classroom.level_name, classroom.school].filter(Boolean).join(" · ");

  return (
    <Link
      to={`/classes/${classroom.id}`}
      className="group flex min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-[0_1px_6px_rgba(0,0,0,0.06)] ring-1 ring-[#E7F2ED] transition-[box-shadow,transform] duration-200 ease-out hover:shadow-[0_8px_22px_rgba(15,92,71,0.12)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C47] motion-safe:hover:-translate-y-0.5"
    >
      <header className="flex items-start gap-3 bg-gradient-to-l from-[#0F5C47] to-[#1B7F5C] px-4 py-4">
        <span
          aria-hidden
          className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-base font-extrabold text-white ring-1 ring-white/25"
        >
          {initials(classroom.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 break-words text-lg font-extrabold leading-snug text-white md:min-h-[2.75em]" title={classroom.name}>
            {classroom.name}
          </h2>
          <p className="mt-0.5 truncate text-xs text-white/85" title={where}>
            {where}
          </p>
        </div>
      </header>

      <dl className="grid flex-1 grid-cols-2 gap-x-3 gap-y-4 px-4 py-4">
        <Metric icon={<ReadOutlined />} tone={TONES.subject} label="المادة">
          {subject ?? <NotYet text="غير محددة" why="لم تُحدَّد مادة القسم بعد." />}
        </Metric>
        <Metric icon={<TeamOutlined />} tone={TONES.students} label="عدد التلاميذ">
          <span className="tabular-nums">{classroom.students_count}</span>
        </Metric>
        <Metric icon={<CalendarOutlined />} tone={TONES.week} label="الأسبوع الحالي">
          {week === null ? (
            <NotYet text="غير محدد" why="لم يُضبط تاريخ بداية السنة الدراسية." />
          ) : (
            <Tooltip title={weekFromCalendar ? "حسب تقويم السنة الدراسية" : "أسبوع القسم"}>
              <span>
                الأسبوع <span className="tabular-nums">{week}</span>
              </span>
            </Tooltip>
          )}
        </Metric>
        <Metric
          icon={<BellOutlined />}
          tone={hasAlerts ? TONES.alert : TONES.calm}
          label="تنبيهات تنتظر المعالجة"
          valueClass={hasAlerts ? "text-[#B3392F]" : undefined}
        >
          {openAlerts === null ? (
            <NotYet text="غير متوفرة" why="التنبيهات غير متوفرة بعد." />
          ) : (
            <span className="tabular-nums">{openAlerts}</span>
          )}
        </Metric>
      </dl>

      <footer className="flex items-center justify-between border-t border-[#E7F2ED] px-4 py-3 text-sm font-bold text-[#0F5C47]">
        <span>لوحة القسم</span>
        <ArrowLeftOutlined
          aria-hidden
          className="transition-transform duration-200 ease-out motion-safe:group-hover:-translate-x-1"
        />
      </footer>
    </Link>
  );
}

function Metric({
  icon,
  tone,
  label,
  valueClass,
  children,
}: {
  icon: ReactNode;
  tone: string;
  label: string;
  valueClass?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span aria-hidden className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-base ${tone}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="truncate text-xs text-[#4C6A63]">{label}</dt>
        <dd className={`truncate font-extrabold ${valueClass ?? "text-[#12302B]"}`}>{children}</dd>
      </div>
    </div>
  );
}

/** Champ prévu par la spécification mais pas encore fourni : libellé discret, explication au survol. */
function NotYet({ text, why }: { text: string; why: string }) {
  return (
    <Tooltip title={why}>
      <span className="text-sm font-semibold text-[#8CA39C]">{text}</span>
    </Tooltip>
  );
}
