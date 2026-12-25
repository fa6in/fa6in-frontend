import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Tooltip } from "antd";
import {
  ArrowLeftOutlined,
  BellOutlined,
  CalendarOutlined,
  DeleteOutlined,
  EditOutlined,
  InboxOutlined,
  PlusOutlined,
  ReadOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import {
  useClassroomChange,
  useClassroomsOverview,
  useStoppedClassrooms,
  type ClassroomOverview,
} from "../../Services/Fatin/useTeacherClasses";
import type { TeacherClassroom } from "../../Services/Fatin/types";
import { ClassroomFormDialog, DeleteClassroomDialog, StopClassroomDialog } from "./ClassroomDialogs";
import { FOCUS } from "./StudentFile/studentFileUi";
import { useFatinChrome, useFatinQuery } from "../../ui/FatinChrome";
import { EmptyNote, Loading } from "../Student/fatinStudentUi";
import { AR_CLASSES, AR_STUDENTS, arCount } from "../../utils/arabicCount";

// Écran « أقسامي » (spéc. 3.1) : nom, niveau, unités publiées, nombre d'élèves,
// semaine courante et alertes ouvertes de chaque classe, + « إنشاء قسم ».
// Ce que le Backend ne fournit pas encore est affiché vide (NotYet), et se
// remplit seul dès que le champ arrive dans l'API.

/** Couleur fixe de chaque information, identique sur toutes les cartes. */
const TONES = {
  units: "bg-[#E3F4EC] text-[#0F5C47]",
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

type DialogState =
  | { kind: "form"; classroom?: TeacherClassroom }
  | { kind: "stop" | "delete"; classroom: TeacherClassroom };

export default function FatinTeacherClasses() {
  const { overviews, isLoading, isError } = useClassroomsOverview();
  const { data: stopped = [] } = useStoppedClassrooms();
  const query = useFatinQuery();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const close = () => setDialog(null);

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
        <button
          type="button"
          onClick={() => setDialog({ kind: "form" })}
          className={`inline-flex h-10 items-center gap-2 rounded-full bg-[#0F5C47] px-4 text-sm font-extrabold text-white hover:bg-[#0B4737] ${FOCUS}`}
        >
          <PlusOutlined aria-hidden />
          إنشاء قسم
        </button>
      </div>

      {isError && (
        <p className="mb-3 rounded-2xl bg-[#FDECEA] px-4 py-3 text-sm text-[#B3392F]">تعذر تحميل الأقسام.</p>
      )}
      {!isError && overviews.length === 0 && (
        <EmptyNote>لا أقسام نشطة لديك. اضغط «إنشاء قسم» للبدء.</EmptyNote>
      )}
      {overviews.length > 0 && rows.length === 0 && <EmptyNote>لا يوجد قسم يطابق البحث.</EmptyNote>}

      <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((overview) => (
          <ClassCard key={overview.classroom.id} overview={overview} onAction={setDialog} />
        ))}
      </div>

      {stopped.length > 0 && <StoppedClasses classrooms={stopped} onDelete={(classroom) => setDialog({ kind: "delete", classroom })} />}

      {dialog?.kind === "form" && <ClassroomFormDialog classroom={dialog.classroom} onClose={close} />}
      {dialog?.kind === "stop" && <StopClassroomDialog classroom={dialog.classroom} onClose={close} />}
      {dialog?.kind === "delete" && <DeleteClassroomDialog classroom={dialog.classroom} onClose={close} />}
    </div>
  );
}

/** Classes arrêtées : reprise ou suppression. */
function StoppedClasses({ classrooms, onDelete }: { classrooms: TeacherClassroom[]; onDelete: (classroom: TeacherClassroom) => void }) {
  const change = useClassroomChange();
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-base font-extrabold text-[#12302B]">الأقسام المؤرشفة</h2>
      <ul className="divide-y divide-[#E7F2ED] rounded-2xl bg-white ring-1 ring-[#E7F2ED]">
        {classrooms.map((classroom) => (
          <li key={classroom.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-0">
              <b className="block break-words text-[#12302B]"><bdi>{classroom.name}</bdi></b>
              <span className="text-sm text-[#4C6A63]">
                {[classroom.level_name, arCount(classroom.students_count, AR_STUDENTS, "لا تلاميذ")].join(" · ")}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={change.isPending}
                onClick={() => change.mutate({ action: "update", id: classroom.id, data: { is_active: true }, success: "تمت استعادة القسم" })}
                className={`min-h-10 rounded-full border border-[#0F5C47] px-4 text-sm font-bold text-[#0F5C47] hover:bg-[#F3F7F5] disabled:opacity-50 ${FOCUS}`}
              >
                استعادة
              </button>
              <button
                type="button"
                onClick={() => onDelete(classroom)}
                className={`min-h-10 rounded-full px-3 text-sm font-bold text-[#B3392F] hover:bg-[#FDECEA] ${FOCUS}`}
              >
                حذف
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ClassCard({ overview, onAction }: { overview: ClassroomOverview; onAction: (dialog: DialogState) => void }) {
  const { classroom, publishedUnits, week, weekFromCalendar, openAlerts } = overview;
  const hasAlerts = (openAlerts ?? 0) > 0;
  const where = [classroom.level_name, classroom.school].filter(Boolean).join(" · ");

  return (
    <article
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-[0_1px_6px_rgba(0,0,0,0.06)] ring-1 ring-[#E7F2ED] transition-[box-shadow,transform] duration-200 ease-out hover:shadow-[0_8px_22px_rgba(15,92,71,0.12)] has-[a:focus-visible]:outline has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-[#0F5C47] motion-safe:hover:-translate-y-0.5"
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
            {/* Lien étiré : toute la carte ouvre la classe, sauf les boutons (z-10). */}
            <Link to={`/classes/${classroom.id}`} className="text-white after:absolute after:inset-0 hover:text-white focus-visible:outline-none">
              {classroom.name}
            </Link>
          </h2>
          <p className="mt-0.5 truncate text-xs text-white/85" title={where}>
            {where}
          </p>
        </div>
      </header>

      <dl className="grid flex-1 grid-cols-2 gap-x-3 gap-y-4 px-4 py-4">
        <Metric icon={<ReadOutlined />} tone={TONES.units} label="الوحدات المنشورة">
          {publishedUnits === null ? (
            <NotYet text="غير متوفرة" why="تعذر تحميل الوحدات." />
          ) : (
            <span className="tabular-nums">{publishedUnits ?? "…"}</span>
          )}
        </Metric>
        <Metric icon={<TeamOutlined />} tone={TONES.students} label="عدد التلاميذ">
          <span className="tabular-nums">{classroom.students_count}</span>
        </Metric>
        <Metric icon={<CalendarOutlined />} tone={TONES.week} label="الأسبوع الحالي">
          {week === null ? (
            <NotYet text="غير محدد" why="حدّد أسبوع القسم من لوحة القسم." />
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
        <span className="flex items-center gap-2">
          لوحة القسم
          <ArrowLeftOutlined
            aria-hidden
            className="transition-transform duration-200 ease-out motion-safe:group-hover:-translate-x-1"
          />
        </span>
        <span className="relative z-10 -my-1 flex gap-1">
          <CardAction label="تعديل" name={classroom.name} icon={<EditOutlined />} onClick={() => onAction({ kind: "form", classroom })} />
          <CardAction label="أرشفة" name={classroom.name} icon={<InboxOutlined />} onClick={() => onAction({ kind: "stop", classroom })} />
          <CardAction label="حذف" name={classroom.name} icon={<DeleteOutlined />} danger onClick={() => onAction({ kind: "delete", classroom })} />
        </span>
      </footer>
    </article>
  );
}

function CardAction({ label, name, icon, danger, onClick }: { label: string; name: string; icon: ReactNode; danger?: boolean; onClick: () => void }) {
  return (
    <Tooltip title={label}>
      <button
        type="button"
        aria-label={`${label} ${name}`}
        onClick={onClick}
        className={`grid h-10 w-10 place-items-center rounded-xl text-base ${danger ? "text-[#B3392F] hover:bg-[#FDECEA]" : "text-[#4C6A63] hover:bg-[#E3F4EC] hover:text-[#0F5C47]"} ${FOCUS}`}
      >
        {icon}
      </button>
    </Tooltip>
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
