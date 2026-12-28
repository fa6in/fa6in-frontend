import { useCallback, useEffect, useMemo, useState } from "react";
import { PlusOutlined } from "@ant-design/icons";
import { FiUploadCloud } from "react-icons/fi";
import { useCurriculumTree, type SubjectNode } from "../../../Services/Fatin/useCurriculum";
import FatinModal from "../../../ui/FatinModal";
import { useFatinChrome, useFatinQuery } from "../../../ui/FatinChrome";
import { Loading } from "../../Student/fatinStudentUi";
import { Pill } from "../../Teacher/Content/contentUi";
import { FOCUS } from "../../Teacher/StudentFile/studentFileUi";
import { AddDialog, DeleteDialog } from "./CurriculumDialogs";
import ImportCurriculumDialog from "./ImportCurriculumDialog";
import NodeEditor, { type Selected } from "./NodeEditor";
import { DEFAULT_COLOR, SubjectIcon, levelsText, stagesText, subjectsText, unitsText, type Kind, type Tree } from "./curriculumUi";

type Ref = { kind: Kind; id: number };
type Show = "all" | "active" | "stopped" | "empty";

const SHOW: { id: Show; label: string; test: (s: SubjectNode) => boolean }[] = [
  { id: "all", label: "كل المواد", test: () => true },
  { id: "active", label: "النشطة", test: (s) => s.active },
  { id: "stopped", label: "المتوقفة", test: (s) => !s.active },
  { id: "empty", label: "بلا وحدات", test: (s) => s.units === 0 },
];

function resolve(ref: Ref | null, tree: Tree): Selected | null {
  if (!ref) return null;
  const { kind, id } = ref;
  if (kind === "stage") {
    const item = tree.stages.find((s) => s.id === id);
    return item ? { kind, item } : null;
  }
  if (kind === "level") {
    const item = tree.levels.find((l) => l.id === id);
    return item ? { kind, item } : null;
  }
  const item = tree.subjects.find((s) => s.id === id);
  return item ? { kind, item } : null;
}

// Écran A3 du design : arborescence Étape › Année › Matière, avec édition latérale.
export default function FatinCurriculumPage() {
  const { stages, levels, subjects, isLoading, isError, refetch } = useCurriculumTree();
  const tree = useMemo(() => ({ stages, levels, subjects }), [stages, levels, subjects]);
  const query = useFatinQuery().trim().toLowerCase();

  const [stageId, setStageId] = useState<number | null>(null);
  const [show, setShow] = useState<Show>("all");
  const [current, setCurrent] = useState<Ref | null>(null);
  const [dirty, setDirty] = useState(false);
  /** Sélection demandée pendant une modification non enregistrée. */
  const [pending, setPending] = useState<{ next: Ref | null } | null>(null);
  const [adding, setAdding] = useState<{ kind: Kind; parent: number | null } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [importing, setImporting] = useState(false);

  const openAdd = useCallback(() => setAdding({ kind: "subject", parent: null }), []);
  useFatinChrome({
    subtitle: isLoading || isError ? "" : [stagesText(stages.length), levelsText(levels.length), subjectsText(subjects.length)].join(" · "),
    actionLabel: "+ إضافة",
    onAction: openAdd,
  });

  const selected = useMemo(() => resolve(current, tree), [current, tree]);

  const go = useCallback((next: Ref | null) => {
    setDirty(false);
    setCurrent(next);
  }, []);
  const select = useCallback(
    (next: Ref | null) => {
      if (dirty) setPending({ next });
      else go(next);
    },
    [dirty, go],
  );
  const isCurrent = (kind: Kind, id: number) => selected?.kind === kind && selected.item.id === id;

  // Une fenêtre ouverte par-dessus gère elle-même sa fermeture.
  const overlay = !!(pending || adding || deleting || importing);
  useEffect(() => {
    if (!selected || overlay) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && select(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, overlay, select]);

  if (isLoading) return <Loading />;
  if (isError)
    return (
      <div className="px-3 sm:px-4 md:px-7" dir="rtl">
        <div role="alert" className="rounded-2xl bg-white p-8 text-center">
          <p className="font-extrabold text-[#12302B]">تعذر تحميل المنهج</p>
          <button type="button" onClick={refetch} className={`mt-3 min-h-11 rounded-full bg-[#0F5C47] px-5 text-sm font-extrabold text-white ${FOCUS}`}>
            إعادة المحاولة
          </button>
        </div>
      </div>
    );

  const showTest = SHOW.find((s) => s.id === show)!.test;
  const narrowed = !!query || show !== "all";
  // Recherche : une matière par son nom, une année (avec toutes ses matières) par son nom ou son code.
  const groups = stages
    .filter((stage) => stageId === null || stage.id === stageId)
    .map((stage) => ({
      stage,
      total: levels.filter((l) => l.stageId === stage.id).length,
      rows: levels
        .filter((level) => level.stageId === stage.id)
        .map((level) => {
          const all = subjects.filter((s) => s.levelId === level.id && showTest(s));
          const levelMatches = `${level.name} ${level.code}`.toLowerCase().includes(query);
          return { level, items: levelMatches ? all : all.filter((s) => s.name.toLowerCase().includes(query)) };
        })
        .filter((row) => !narrowed || row.items.length > 0),
    }))
    .filter((group) => !narrowed || group.rows.length > 0);

  return (
    <div className="px-3 pb-8 sm:px-4 md:px-7" dir="rtl">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap gap-2">
          <Pill active={stageId === null} onClick={() => setStageId(null)}>كل المراحل</Pill>
          {stages.map((stage) => (
            <Pill key={stage.id} active={stageId === stage.id} onClick={() => setStageId(stage.id)}>{stage.name}</Pill>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:ms-auto">
          <select
            aria-label="عرض المواد"
            className="fatin-field !h-10 !w-auto !rounded-full !bg-white text-sm"
            value={show}
            onChange={(event) => setShow(event.target.value as Show)}
          >
            {SHOW.map((s) => <option key={s.id} value={s.id}>{s.label} ({subjects.filter(s.test).length})</option>)}
          </select>
          <button
            type="button"
            onClick={() => setImporting(true)}
            className={`flex min-h-10 items-center gap-1.5 rounded-full border border-[#0F5C47] px-4 text-sm font-bold text-[#0F5C47] hover:bg-white ${FOCUS}`}
          >
            <FiUploadCloud aria-hidden /> استيراد من Excel
          </button>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
        <section className="space-y-4">
          {stages.length === 0 && (
            <div className="rounded-2xl bg-white p-8 text-center">
              <p className="text-lg font-extrabold text-[#12302B]">المنهج فارغ</p>
              <p className="mt-1 text-sm text-[#4C6A63]">ابدأ بمرحلة ثم أضف سنواتها وموادها، أو استورد المنهج كاملًا من Excel.</p>
              <button type="button" onClick={() => setAdding({ kind: "stage", parent: null })} className={`mt-4 min-h-11 rounded-full bg-[#0F5C47] px-5 text-sm font-extrabold text-white ${FOCUS}`}>
                أضف مرحلة
              </button>
            </div>
          )}
          {stages.length > 0 && groups.length === 0 && (
            <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#4C6A63]">لا توجد مواد مطابقة لهذا العرض.</div>
          )}

          {groups.map(({ stage, rows, total }) => (
            <div key={stage.id} className="rounded-2xl bg-[#E7F2ED] p-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => select({ kind: "stage", id: stage.id })}
                  aria-pressed={isCurrent("stage", stage.id)}
                  className={`min-h-10 rounded-lg px-2 text-start text-lg font-extrabold hover:bg-white ${FOCUS} ${isCurrent("stage", stage.id) ? "bg-white text-[#0F5C47]" : "text-[#12302B]"}`}
                >
                  {stage.name} <span className="text-sm font-normal text-[#4C6A63]">{total ? levelsText(total) : ""}</span>
                </button>
                <AddButton label="سنة" title={`إضافة سنة إلى ${stage.name}`} onClick={() => setAdding({ kind: "level", parent: stage.id })} />
              </div>
              {total === 0 && <p className="px-2 pb-1 text-sm text-[#4C6A63]">لا سنوات دراسية في هذه المرحلة بعد.</p>}
              <div className="mt-2 grid gap-2 md:grid-cols-2">
                {rows.map(({ level, items }) => (
                  <div key={level.id} className={`rounded-xl bg-white p-3 ${isCurrent("level", level.id) ? "ring-2 ring-[#0F5C47]" : ""}`}>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => select({ kind: "level", id: level.id })}
                        aria-pressed={isCurrent("level", level.id)}
                        className={`min-h-10 rounded-lg px-1 text-start font-bold text-[#12302B] hover:text-[#0F5C47] hover:underline hover:underline-offset-4 ${FOCUS}`}
                      >
                        {level.name}
                      </button>
                      <AddButton label="مادة" title={`إضافة مادة إلى ${level.name}`} onClick={() => setAdding({ kind: "subject", parent: level.id })} />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {items.length === 0 && <span className="px-1 text-sm text-[#4C6A63]">لا مواد بعد</span>}
                      {items.map((subject) => (
                        <SubjectChip
                          key={subject.id}
                          subject={subject}
                          active={isCurrent("subject", subject.id)}
                          onClick={() => select({ kind: "subject", id: subject.id })}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* Grand écran : colonne latérale. Petit écran : feuille en bas, sinon l'éditeur serait sous toute la liste. */}
        {selected && <div aria-hidden onClick={() => select(null)} className="fixed inset-0 z-[70] bg-[#12302B]/50 lg:hidden" />}
        <aside
          aria-label="تعديل العنصر المختار"
          className={`fatin-panel ${
            selected
              ? "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-[71] max-lg:max-h-[88vh] max-lg:!rounded-b-none"
              : "max-lg:hidden"
          } overflow-y-auto lg:sticky lg:top-2 lg:max-h-[calc(100vh-10rem)]`}
        >
          {selected ? (
            <NodeEditor
              // L'état actif peut changer hors de l'éditeur (« إيقاف المادة ») : repartir alors de l'élément.
              key={`${selected.kind}-${selected.item.id}-${selected.kind === "subject" && selected.item.active}`}
              selected={selected}
              tree={tree}
              onDirty={setDirty}
              onClose={() => select(null)}
              onDelete={() => setDeleting(true)}
            />
          ) : (
            <div className="py-6 text-center text-sm text-[#4C6A63]">
              <p className="font-extrabold text-[#12302B]">اختر عنصرًا لتعديله</p>
              <p className="mt-1">اضغط على مرحلة أو سنة دراسية أو مادة لتعديلها أو نقلها أو حذفها.</p>
            </div>
          )}
        </aside>
      </div>

      {adding && (
        <AddDialog
          initialKind={adding.kind}
          initialParent={adding.parent}
          tree={tree}
          onClose={() => setAdding(null)}
          onCreated={(kind, id) => !dirty && window.matchMedia("(min-width: 1024px)").matches && go({ kind, id })}
        />
      )}
      {importing && <ImportCurriculumDialog onClose={() => setImporting(false)} />}
      {deleting && selected && (
        <DeleteDialog
          selected={selected}
          tree={tree}
          onClose={() => setDeleting(false)}
          onDeleted={() => {
            setDeleting(false);
            go(null);
          }}
        />
      )}
      <FatinModal
        open={pending !== null}
        title="تعديلات غير محفوظة"
        subtitle={selected?.item.name}
        okText="تجاهل التعديلات"
        cancelText="متابعة التعديل"
        onClose={() => setPending(null)}
        onOk={() => {
          go(pending?.next ?? null);
          setPending(null);
        }}
      >
        <p className="text-sm text-[#4C6A63]">لم تحفظ ما غيّرته في هذا العنصر. إذا تابعت فستفقده.</p>
      </FatinModal>
    </div>
  );
}

function AddButton({ label, title, onClick }: { label: string; title: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={title} title={title} onClick={onClick} className={`inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-bold text-[#0F5C47] hover:bg-[#E3F4EC] ${FOCUS}`}>
      <PlusOutlined aria-hidden className="text-xs" /> {label}
    </button>
  );
}

function SubjectChip({ subject, active, onClick }: { subject: SubjectNode; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm ${FOCUS} ${
        active ? "bg-[#0F5C47] text-white" : subject.active ? "bg-[#F3F7F5] text-[#12302B] hover:bg-[#E3F4EC]" : "border border-dashed border-[#9DB1AA] text-[#4C6A63] hover:bg-[#F3F7F5]"
      }`}
    >
      <span style={{ color: active ? undefined : subject.color || DEFAULT_COLOR }}>
        <SubjectIcon icon={subject.icon} />
      </span>
      {subject.name}
      {subject.units > 0 && <span className={`text-xs ${active ? "text-white/85" : "text-[#4C6A63]"}`}>{unitsText(subject.units)}</span>}
      {!subject.active && <span className="text-xs font-bold">متوقفة</span>}
    </button>
  );
}
