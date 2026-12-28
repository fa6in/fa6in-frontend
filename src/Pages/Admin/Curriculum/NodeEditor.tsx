import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowDownOutlined, ArrowUpOutlined, CloseOutlined, LeftOutlined } from "@ant-design/icons";
import {
  curriculumErrorText,
  useCurriculumReorder,
  useCurriculumSave,
  type LevelNode,
  type StageNode,
  type SubjectNode,
} from "../../../Services/Fatin/useCurriculum";
import { FOCUS } from "../../Teacher/StudentFile/studentFileUi";
import {
  DEFAULT_COLOR,
  DEFAULT_ICON,
  KIND_LABEL,
  NodeFields,
  nodeBody,
  unitsText,
  validateNode,
  type FormErrors,
  type NodeForm,
  type Tree,
} from "./curriculumUi";

export type Selected =
  | { kind: "stage"; item: StageNode }
  | { kind: "level"; item: LevelNode }
  | { kind: "subject"; item: SubjectNode };

function formOf(selected: Selected): NodeForm {
  const { kind, item } = selected;
  return {
    name: item.name,
    description: item.description,
    code: kind === "subject" ? "" : item.code,
    parent: kind === "stage" ? null : kind === "level" ? item.stageId : item.levelId,
    color: (kind === "subject" && item.color) || DEFAULT_COLOR,
    icon: (kind === "subject" && item.icon) || DEFAULT_ICON,
    active: kind !== "subject" || item.active,
  };
}

/** Panneau de modification. À monter avec une `key` par élément (état initial = élément). */
export default function NodeEditor({
  selected,
  tree,
  onDirty,
  onClose,
  onDelete,
}: {
  selected: Selected;
  tree: Tree;
  onDirty: (dirty: boolean) => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  const { kind, item } = selected;
  const saved = formOf(selected);
  const [form, setForm] = useState(saved);
  const [errors, setErrors] = useState<FormErrors>({});
  const save = useCurriculumSave();
  const reorder = useCurriculumReorder();

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const change = (patch: Partial<NodeForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors({});
  };

  const moved = kind !== "stage" && form.parent !== saved.parent;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!dirty || save.isPending) return;
    const found = validateNode(kind, form, tree, item.id);
    setErrors(found);
    if (Object.keys(found).length) return;
    const data = nodeBody(kind, form);
    // Une année déplacée se place à la fin de sa nouvelle étape.
    if (kind === "level" && moved)
      data.order_index = Math.max(0, ...tree.levels.filter((l) => l.stageId === form.parent).map((l) => l.order)) + 1;
    save.mutate(
      { method: "patch", kind, id: item.id, data, success: "تم حفظ التعديلات" },
      {
        // Repart des valeurs enregistrées (espaces retirés).
        onSuccess: () => setForm((f) => ({ ...f, name: f.name.trim(), code: f.code.trim(), description: f.description.trim() })),
        onError: (error) => setErrors({ form: curriculumErrorText(error) }),
      },
    );
  };

  const siblings: StageNode[] =
    kind === "stage" ? tree.stages : kind === "level" ? tree.levels.filter((l) => l.stageId === item.stageId) : [];
  const position = siblings.findIndex((s) => s.id === item.id);
  const shift = (step: -1 | 1) => {
    if (kind === "subject") return;
    const items = [...siblings];
    [items[position], items[position + step]] = [items[position + step], items[position]];
    reorder.mutate({ kind, items });
  };

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-[#12302B]">تعديل {KIND_LABEL[kind]}</h2>
        <button type="button" onClick={onClose} aria-label="إغلاق" className={`grid h-10 w-10 place-items-center rounded-full text-[#4C6A63] hover:bg-[#F3F7F5] ${FOCUS}`}>
          <CloseOutlined />
        </button>
      </div>

      {kind === "subject" && (
        <Link
          to={item.units ? `/content?subject=${item.id}` : "/content?new=1"}
          className={`flex min-h-11 items-center justify-between gap-2 rounded-xl bg-[#E3F4EC] px-3 py-2 text-sm font-bold text-[#0F5C47] hover:bg-[#D3ECE0] ${FOCUS}`}
        >
          {item.units ? `عرض محتوى المادة: ${unitsText(item.units)}` : "لا وحدات بعد. أضف وحدة"}
          <LeftOutlined aria-hidden className="text-xs" />
        </Link>
      )}

      {siblings.length > 1 && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F3F7F5] py-1 pe-1 ps-3 text-sm text-[#12302B]">
          <span>الترتيب: <b className="tabular-nums">{position + 1}</b> من {siblings.length}</span>
          <span className="flex">
            <button type="button" aria-label="تقديم في الترتيب" title="تقديم" disabled={position === 0 || reorder.isPending} onClick={() => shift(-1)} className={ARROW}>
              <ArrowUpOutlined />
            </button>
            <button type="button" aria-label="تأخير في الترتيب" title="تأخير" disabled={position === siblings.length - 1 || reorder.isPending} onClick={() => shift(1)} className={ARROW}>
              <ArrowDownOutlined />
            </button>
          </span>
        </div>
      )}

      <NodeFields idPrefix="edit" kind={kind} form={form} errors={errors} tree={tree} onChange={change} />

      {moved && form.parent !== null && (
        <p role="status" className="rounded-xl bg-[#FFF4D6] px-3 py-2 text-sm leading-relaxed text-[#8A5A00]">
          {kind === "subject"
            ? "ستنتقل المادة بكل وحداتها إلى السنة المختارة، ولن يراها تلاميذ السنة الحالية."
            : "ستنتقل السنة بكل موادها إلى المرحلة المختارة."}
        </p>
      )}

      {/* Toujours visible au bas du panneau (dont le padding est de 1rem). */}
      <div className="sticky -bottom-4 -mx-4 -mb-4 flex gap-2 border-t border-[#E7F2ED] bg-white p-4">
        <button
          type="submit"
          disabled={!dirty || save.isPending}
          className={`min-h-11 flex-1 rounded-xl bg-[#0F5C47] px-4 text-sm font-extrabold text-white hover:bg-[#0C4A39] disabled:opacity-50 ${FOCUS}`}
        >
          {save.isPending ? "جارٍ الحفظ…" : "حفظ التعديلات"}
        </button>
        <button type="button" onClick={onDelete} className={`min-h-11 rounded-xl border border-[#B3392F] px-4 text-sm font-bold text-[#B3392F] hover:bg-[#FDECEA] ${FOCUS}`}>
          حذف
        </button>
      </div>
    </form>
  );
}

const ARROW = `grid h-10 w-10 place-items-center rounded-lg text-[#0F5C47] hover:bg-white disabled:opacity-35 ${FOCUS}`;
