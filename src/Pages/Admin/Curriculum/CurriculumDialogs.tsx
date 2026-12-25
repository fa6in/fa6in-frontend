import { useState, type FormEvent } from "react";
import { curriculumErrorText, useCurriculumSave } from "../../../Services/Fatin/useCurriculum";
import { AR_CLASSES, arCount } from "../../../utils/arabicCount";
import FatinModal from "../../../ui/FatinModal";
import { Pill } from "../../Teacher/Content/contentUi";
import {
  DEFAULT_COLOR,
  DEFAULT_ICON,
  KIND_LABEL,
  NodeFields,
  levelsText,
  nodeBody,
  subjectsText,
  unitsText,
  validateNode,
  type FormErrors,
  type Kind,
  type NodeForm,
  type Tree,
} from "./curriculumUi";
import type { Selected } from "./NodeEditor";

/** Code proposé pour une nouvelle année : PRIM → PRIM-7. */
function suggestCode(tree: Tree, stageId: number | null) {
  const stage = tree.stages.find((s) => s.id === stageId);
  if (!stage) return "";
  const used = new Set(tree.levels.map((l) => l.code.toLowerCase()));
  let n = tree.levels.filter((l) => l.stageId === stageId).length + 1;
  while (used.has(`${stage.code}-${n}`.toLowerCase())) n += 1;
  return `${stage.code}-${n}`.slice(0, 20);
}

/** À monter à l'ouverture. */
export function AddDialog({
  initialKind,
  initialParent,
  tree,
  onClose,
  onCreated,
}: {
  initialKind: Kind;
  initialParent: number | null;
  tree: Tree;
  onClose: () => void;
  onCreated: (kind: Kind, id: number) => void;
}) {
  const blank = (kind: Kind, parent: number | null): NodeForm => ({
    name: "",
    code: kind === "level" ? suggestCode(tree, parent) : "",
    description: "",
    parent,
    color: DEFAULT_COLOR,
    icon: DEFAULT_ICON,
    active: true,
  });
  const [kind, setKind] = useState(initialKind);
  const [form, setForm] = useState(() => blank(initialKind, initialParent));
  const [errors, setErrors] = useState<FormErrors>({});
  const save = useCurriculumSave();

  const change = (patch: Partial<NodeForm>) => {
    setErrors({});
    setForm((current) => {
      const next = { ...current, ...patch };
      // Le code proposé suit l'étape tant qu'il n'a pas été modifié à la main.
      if (kind === "level" && "parent" in patch && current.code === suggestCode(tree, current.parent))
        next.code = suggestCode(tree, next.parent);
      return next;
    });
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (save.isPending) return;
    const found = validateNode(kind, form, tree);
    setErrors(found);
    if (Object.keys(found).length) return;
    const data = nodeBody(kind, form);
    if (kind !== "subject") {
      const siblings = kind === "stage" ? tree.stages : tree.levels.filter((l) => l.stageId === form.parent);
      data.order_index = Math.max(0, ...siblings.map((s) => s.order)) + 1;
    }
    save.mutate(
      { method: "post", kind, data, success: `تمت إضافة ${KIND_LABEL[kind]}: ${form.name.trim()}` },
      {
        onSuccess: (created) => {
          onClose();
          if (created) onCreated(kind, created.id);
        },
        onError: (error) => setErrors({ form: curriculumErrorText(error) }),
      },
    );
  };

  return (
    <FatinModal
      open
      title="إضافة إلى المنهج"
      okText={`إضافة ${KIND_LABEL[kind]}`}
      loading={save.isPending}
      onClose={() => !save.isPending && onClose()}
      onOk={() => submit()}
    >
      <form noValidate onSubmit={submit}>
        <div className="mb-4 flex flex-wrap gap-2">
          {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
            <Pill
              key={k}
              active={kind === k}
              onClick={() => {
                setKind(k);
                setForm({ ...blank(k, null), name: form.name, description: form.description });
                setErrors({});
              }}
            >
              {KIND_LABEL[k]}
            </Pill>
          ))}
        </div>
        <NodeFields idPrefix="add" kind={kind} form={form} errors={errors} tree={tree} onChange={change} />
        {/* Permet de valider avec Entrée : le bouton visible est hors du formulaire. */}
        <button type="submit" className="hidden" tabIndex={-1} aria-hidden />
      </form>
    </FatinModal>
  );
}

/** Ce que la suppression emporte, ou pourquoi elle est impossible. À monter à l'ouverture. */
export function DeleteDialog({
  selected,
  tree,
  onClose,
  onDeleted,
}: {
  selected: Selected;
  tree: Tree;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { kind, item } = selected;
  const save = useCurriculumSave();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");

  const levels = kind === "stage" ? tree.levels.filter((l) => l.stageId === item.id) : kind === "level" ? [item] : [];
  const levelIds = new Set(levels.map((l) => l.id));
  const subjects = kind === "subject" ? [item] : tree.subjects.filter((s) => levelIds.has(s.levelId));
  const units = subjects.reduce((n, s) => n + s.units, 0);
  const classrooms = levels.reduce((n, l) => n + l.classrooms, 0);

  const close = () => !save.isPending && onClose();
  const title = `حذف ${KIND_LABEL[kind]}؟`;

  if (classrooms > 0)
    return (
      <FatinModal open title={`لا يمكن حذف ال${KIND_LABEL[kind].split(" ")[0]}`} subtitle={item.name} okText="حسنًا" onOk={onClose} onClose={onClose} cancelText="إغلاق">
        <p className="text-sm leading-relaxed text-[#4C6A63]">
          مرتبطة بأقسام: {arCount(classrooms, AR_CLASSES)}. احذف هذه الأقسام أو غيّر مستواها من صفحة «الأقسام» أولًا.
        </p>
      </FatinModal>
    );

  const lost = [
    kind === "stage" && levels.length > 0 && levelsText(levels.length),
    kind !== "subject" && subjects.length > 0 && subjectsText(subjects.length),
    units > 0 && `${unitsText(units)} بكل دروسها ومهاراتها`,
    units > 0 && "تقدّم الطلاب وإجاباتهم في هذه الوحدات",
  ].filter(Boolean);

  const remove = (request: Parameters<typeof save.mutate>[0], deleting: boolean) =>
    save.mutate(request, {
      onSuccess: deleting ? onDeleted : onClose,
      onError: (e) => setError(curriculumErrorText(e, deleting)),
    });

  return (
    <FatinModal
      open
      title={title}
      subtitle={item.name}
      okText="حذف نهائيًا"
      loading={save.isPending}
      disableOk={units > 0 && typed.trim() !== item.name.trim()}
      onClose={close}
      onOk={() => remove({ method: "delete", kind, id: item.id, success: "تم الحذف" }, true)}
    >
      <div className="space-y-3 text-sm leading-relaxed text-[#4C6A63]">
        {lost.length > 0 ? (
          <div className="rounded-xl bg-[#FDECEA] px-4 py-3 text-[#B3392F]">
            <b>سيُحذف معها نهائيًا:</b>
            <ul className="mt-1 list-disc ps-5">
              {lost.map((line) => <li key={String(line)}>{line}</li>)}
            </ul>
          </div>
        ) : (
          <p>لا يوجد محتوى بداخلها. لا يمكن التراجع عن الحذف.</p>
        )}
        {kind === "subject" && item.active && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F3F7F5] px-4 py-3">
            <span>تريد إخفاءها عن الطلاب فقط؟ أوقفها ويبقى محتواها محفوظًا.</span>
            <button
              type="button"
              disabled={save.isPending}
              onClick={() => remove({ method: "patch", kind, id: item.id, data: { is_active: false }, success: "تم إيقاف المادة" }, false)}
              className="min-h-10 rounded-full border border-[#0F5C47] px-4 font-bold text-[#0F5C47] hover:bg-white disabled:opacity-60"
            >
              إيقاف المادة
            </button>
          </div>
        )}
        {units > 0 && (
          <label className="block text-[#12302B]">
            للتأكيد، اكتب الاسم: <b>{item.name}</b>
            <input className="fatin-field mt-1" autoComplete="off" value={typed} onChange={(event) => setTyped(event.target.value)} />
          </label>
        )}
        {error && <p role="alert" className="rounded-xl bg-[#FDECEA] px-3 py-2 text-[#B3392F]">{error}</p>}
      </div>
    </FatinModal>
  );
}
