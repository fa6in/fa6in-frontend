import type { ReactNode } from "react";
import type { IconType } from "react-icons";
import {
  LuAtom, LuBook, LuBrain, LuCalculator, LuCpu, LuFlaskConical, LuGlobe, LuLandmark, LuLanguages, LuLaptop, LuLeaf,
} from "react-icons/lu";
import type { LevelNode, StageNode, SubjectNode } from "../../../Services/Fatin/useCurriculum";
import { FOCUS } from "../../Teacher/StudentFile/studentFileUi";

export const KIND_LABEL = { stage: "مرحلة", level: "سنة دراسية", subject: "مادة" } as const;

/** Comptage au féminin : مادة واحدة · مادتان · 3 مواد · 12 مادة. */
function count(n: number, [one, two, few]: [string, string, string]) {
  if (n === 1) return `${one} واحدة`;
  if (n === 2) return two;
  return n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${one}`;
}
export const stagesText = (n: number) => count(n, ["مرحلة", "مرحلتان", "مراحل"]);
export const levelsText = (n: number) => count(n, ["سنة", "سنتان", "سنوات"]);
export const subjectsText = (n: number) => count(n, ["مادة", "مادتان", "مواد"]);
export const unitsText = (n: number) => count(n, ["وحدة", "وحدتان", "وحدات"]);

export const DEFAULT_COLOR = "#1B7F5C";
export const DEFAULT_ICON = "book";
const COLORS = [
  ["#1B7F5C", "أخضر"], ["#2874A6", "أزرق"], ["#E0A526", "أصفر"], ["#7A5AF8", "بنفسجي"], ["#C4564A", "أحمر"], ["#12302B", "داكن"],
];
const ICONS: Record<string, [IconType, string]> = {
  book: [LuBook, "كتاب"],
  calculator: [LuCalculator, "آلة حاسبة"],
  languages: [LuLanguages, "لغات"],
  landmark: [LuLandmark, "معلم تاريخي"],
  globe: [LuGlobe, "كرة أرضية"],
  leaf: [LuLeaf, "ورقة نبات"],
  flask: [LuFlaskConical, "قارورة مخبر"],
  atom: [LuAtom, "ذرة"],
  cpu: [LuCpu, "معالج"],
  laptop: [LuLaptop, "حاسوب"],
  brain: [LuBrain, "دماغ"],
};

export function SubjectIcon({ icon, className }: { icon: string; className?: string }) {
  const Icon = (ICONS[icon] ?? ICONS[DEFAULT_ICON])[0];
  return <Icon aria-hidden className={className} />;
}

// Formulaire commun à l'ajout et à la modification -------------------------

export type NodeForm = {
  name: string;
  code: string;
  description: string;
  /** Étape d'une année, ou année d'une matière. */
  parent: number | null;
  color: string;
  icon: string;
  active: boolean;
};
export type FormErrors = Partial<Record<"name" | "code" | "parent" | "form", string>>;
export type Tree = { stages: StageNode[]; levels: LevelNode[]; subjects: SubjectNode[] };
export type Kind = keyof typeof KIND_LABEL;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function validateNode(kind: Kind, form: NodeForm, tree: Tree, id?: number): FormErrors {
  const errors: FormErrors = {};
  if (!form.name.trim()) errors.name = "أدخل الاسم";
  if (kind !== "stage" && form.parent === null) errors.parent = kind === "level" ? "اختر المرحلة" : "اختر السنة الدراسية";
  if (kind === "subject") {
    if (tree.subjects.some((s) => s.id !== id && s.levelId === form.parent && same(s.name, form.name)))
      errors.name = "توجد مادة بهذا الاسم في السنة نفسها";
  } else {
    const siblings: StageNode[] = kind === "stage" ? tree.stages : tree.levels;
    if (!form.code.trim()) errors.code = "أدخل الرمز";
    else if (siblings.some((s) => s.id !== id && same(s.code, form.code))) errors.code = "هذا الرمز مستخدم من قبل";
  }
  return errors;
}

export function nodeBody(kind: Kind, form: NodeForm): Record<string, unknown> {
  const base = { name: form.name.trim(), description: form.description.trim() };
  if (kind === "stage") return { ...base, code: form.code.trim() };
  if (kind === "level") return { ...base, code: form.code.trim(), stage: form.parent };
  return { ...base, level: form.parent, color: form.color, icon: form.icon, is_active: form.active };
}

export function NodeFields({
  idPrefix,
  kind,
  form,
  errors,
  tree,
  onChange,
}: {
  idPrefix: string;
  kind: Kind;
  form: NodeForm;
  errors: FormErrors;
  tree: Tree;
  onChange: (patch: Partial<NodeForm>) => void;
}) {
  const field = (name: "name" | "code" | "parent") => ({
    id: `${idPrefix}-${name}`,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${idPrefix}-${name}-error` : undefined,
    className: `fatin-field focus:!border-[#1B7F5C] ${errors[name] ? "!border-[#B3392F]" : ""}`,
  });
  return (
    <div className="space-y-3">
      {kind !== "stage" && (
        <Labelled id={`${idPrefix}-parent`} label={kind === "level" ? "المرحلة" : "السنة الدراسية"} error={errors.parent}>
          <select
            {...field("parent")}
            value={form.parent ?? ""}
            onChange={(event) => onChange({ parent: Number(event.target.value) || null })}
          >
            <option value="">اختر</option>
            {kind === "level"
              ? tree.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)
              : tree.stages.map((s) => (
                  <optgroup key={s.id} label={s.name}>
                    {tree.levels.filter((l) => l.stageId === s.id).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </optgroup>
                ))}
          </select>
        </Labelled>
      )}
      <Labelled id={`${idPrefix}-name`} label="الاسم" error={errors.name}>
        <input {...field("name")} maxLength={100} value={form.name} onChange={(event) => onChange({ name: event.target.value })} />
      </Labelled>
      {kind !== "subject" && (
        <Labelled id={`${idPrefix}-code`} label="الرمز" error={errors.code} hint="رمز قصير وفريد، يُستعمل في ملف Excel.">
          <input
            {...field("code")}
            dir="ltr"
            maxLength={20}
            placeholder={kind === "stage" ? "PRIM" : "PRIM-1"}
            value={form.code}
            onChange={(event) => onChange({ code: event.target.value })}
          />
        </Labelled>
      )}
      <Labelled id={`${idPrefix}-description`} label="الوصف (اختياري)">
        <textarea
          id={`${idPrefix}-description`}
          className="fatin-field h-20 focus:!border-[#1B7F5C]"
          value={form.description}
          onChange={(event) => onChange({ description: event.target.value })}
        />
      </Labelled>
      {kind === "subject" && (
        <>
          <Swatches label="اللون">
            {[...COLORS, ...(COLORS.some(([c]) => same(c, form.color)) || !form.color ? [] : [[form.color, "لون مخصص"]])].map(([color, name]) => (
              <Swatch key={color} label={name} active={same(color, form.color)} onClick={() => onChange({ color })}>
                <span className="h-6 w-6 rounded-full" style={{ background: color }} />
              </Swatch>
            ))}
          </Swatches>
          <Swatches label="الأيقونة">
            {Object.entries(ICONS).map(([icon, [, name]]) => (
              <Swatch key={icon} label={name} active={icon === form.icon} onClick={() => onChange({ icon })}>
                <SubjectIcon icon={icon} className="text-lg" />
              </Swatch>
            ))}
          </Swatches>
          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl bg-[#F3F7F5] px-3 py-2 text-sm text-[#12302B]">
            <span>{form.active ? "نشطة: تظهر للطلاب" : "متوقفة: مخفية عن الطلاب"}</span>
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) => onChange({ active: event.target.checked })}
              className="h-5 w-5 accent-[#0F5C47]"
            />
          </label>
        </>
      )}
      {errors.form && <p role="alert" className="rounded-xl bg-[#FDECEA] px-3 py-2 text-sm text-[#B3392F]">{errors.form}</p>}
    </div>
  );
}

function Labelled({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-bold text-[#12302B]">{label}</label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs font-bold text-[#B3392F]">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-[#4C6A63]">{hint}</p>
      )}
    </div>
  );
}

function Swatches({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-bold text-[#12302B]">{label}</legend>
      <div className="flex flex-wrap gap-1">{children}</div>
    </fieldset>
  );
}

function Swatch({ label, active, onClick, children }: { label: string; active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={`grid h-10 w-10 place-items-center rounded-xl text-[#12302B] ${FOCUS} ${active ? "bg-[#E3F4EC] ring-2 ring-[#0F5C47]" : "hover:bg-[#F3F7F5]"}`}
    >
      {children}
    </button>
  );
}
