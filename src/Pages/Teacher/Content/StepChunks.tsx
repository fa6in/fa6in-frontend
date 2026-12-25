import { useEffect, useState } from "react";
import { API_ENDPOINTS } from "../../../api/endpoints";
import { byOrder, nextOrder, useContentChunks, useContentSave, useContentSkills } from "../../../Services/Fatin/useTeacherContent";
import type { CChunk, CChunkOption, CSkill, ChunkType, ErrorCategory } from "../../../Services/Fatin/types";
import FatinModal from "../../../ui/FatinModal";
import { ERROR_COLOR, ERROR_LABEL } from "../../Student/fatinStudentUi";
import { CHUNK_TYPES, Field, Pill, StepFooter, chunkTypeLabel, nextCode } from "./contentUi";

const ERROR_CATEGORIES: ErrorCategory[] = ["concept", "procedure", "careless"];
const TIME_PRESETS = [30, 60, 90, 120, 180];
const formatTime = (seconds: number) => {
  if (seconds % 60 === 0) return `${seconds / 60}د`;
  if (seconds < 60) return `${seconds}ث`;
  return `${Math.floor(seconds / 60)}د ${seconds % 60}ث`;
};

// Les lectures élève (et l'API skills/chunks utilisée par cet éditeur,
// voir SK-U02-L03-C01-CH04) aplatissent les options en string[] sans
// is_correct ; on les re-normalise en { text, is_correct } en comparant
// chaque texte à `correct_answer`, seule source fiable de la bonne réponse
// dans ce cas, pour ne pas perdre silencieusement quelle option est correcte.
function normalizeOptions(options: CChunk["options"], correctAnswer?: string | null): CChunkOption[] {
  if (!options) return [];
  return options.map((item) =>
    typeof item === "string" ? { text: item, is_correct: correctAnswer != null && item === correctAnswer } : item,
  );
}

function optionsLabel(options: CChunk["options"]) {
  return normalizeOptions(options).map((item) => item.text).join(" ، ");
}

// Object URL locale pour prévisualiser un fichier image fraîchement
// sélectionné, révoquée proprement au changement/démontage.
function useObjectUrl(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url;
}

type Props = { lessonId: number; onNext: () => void; onBack: () => void };

const skillIdOf = (chunk: CChunk) => (typeof chunk.skill === "number" ? chunk.skill : chunk.skill.id);

// Minimum de publication par skill : 1 règle, 1 exemple, 2 exercices.
const REQUIRED: { type: ChunkType; label: string; min: number }[] = [
  { type: "rule", label: "قاعدة", min: 1 },
  { type: "example", label: "مثال", min: 1 },
  { type: "practice", label: "تمارين", min: 2 },
];

// Étape 6 (écrans T8 / T8b) : chunks de chaque skill + liste de contrôle.
export default function StepChunks({ lessonId, onNext, onBack }: Props) {
  const { data: skills = [] } = useContentSkills(lessonId);
  const { data: chunks = [] } = useContentChunks(lessonId);
  const save = useContentSave();
  const [skillId, setSkillId] = useState<number | null>(null);
  const [editor, setEditor] = useState<{ chunk?: CChunk } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<CChunk | null>(null);

  useEffect(() => {
    if (!skillId && skills.length) setSkillId(skills[0].id);
  }, [skills, skillId]);

  const skill = skills.find((item) => item.id === skillId);
  const own = chunks.filter((chunk) => skillIdOf(chunk) === skillId).sort(byOrder);
  const count = (type: ChunkType) => own.filter((chunk) => chunk.chunk_type === type).length;
  const missing = REQUIRED.find((rule) => count(rule.type) < rule.min);
  const incompleteSkills = skills.filter((item) => !item.chunks_ready);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {skills.map((item) => (
          <Pill key={item.id} active={item.id === skillId} onClick={() => setSkillId(item.id)}>
            {item.chunks_ready ? "✓ " : "! "}
            {item.name}
          </Pill>
        ))}
      </div>

      {skill && (
        <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
          <section className="rounded-2xl border border-[#E7F2ED] bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-extrabold">قطع المحتوى · <span dir="ltr">{skill.code}</span></h3>
              <button type="button" onClick={() => setEditor({})} className="rounded-full border border-[#0F5C47] px-3 py-1 text-xs font-extrabold text-[#0F5C47]">
                + قطعة
              </button>
            </div>
            {own.length === 0 && <p className="py-4 text-center text-sm text-[#8CA39C]">ابدأ بإضافة قاعدة.</p>}
            <div className="space-y-2">
              {own.map((chunk) => (
                <div key={chunk.id} className="flex items-start justify-between gap-2 rounded-xl bg-[#F3F7F5] px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <span className="me-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#0F5C47]">{chunkTypeLabel(chunk.chunk_type)}</span>
                    {chunk.is_guided && <span className="me-2 rounded-full bg-[#FFF4D6] px-2 py-0.5 text-[11px] font-bold text-[#8A5A00]">موجّه</span>}
                    <span className="text-sm" dir="auto">{chunk.title || chunk.content}</span>
                    {chunk.chunk_type === "practice" && (
                      <div className="mt-1 text-xs text-[#4C6A63]" dir="auto">
                        الإجابة: {chunk.correct_answer} {chunk.options?.length ? `· ${optionsLabel(chunk.options)}` : ""}
                      </div>
                    )}
                    {chunk.image && (
                      <img src={chunk.image} alt={chunk.title || "صورة القطعة"} className="mt-2 max-h-32 rounded-lg border border-[#E7F2ED] object-contain" />
                    )}
                    {chunk.needs_image && !chunk.image && (
                      <span className="mt-1 inline-block rounded-full bg-[#FFF4D6] px-2 py-0.5 text-[11px] font-bold text-[#8A5A00]">
                        🖼 تحتاج صورة
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button type="button" onClick={() => setEditor({ chunk })} aria-label="تعديل">✎</button>
                    <button type="button" className="text-[#C4564A]" onClick={() => setRemoveTarget(chunk)} aria-label="حذف">⌫</button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <aside className="h-fit rounded-2xl bg-[#F3F7F5] p-3">
            <h3 className="mb-2 font-extrabold">قائمة النشر</h3>
            {REQUIRED.map((rule) => {
              const ok = count(rule.type) >= rule.min;
              return (
                <div key={rule.type} className="flex items-center justify-between py-1 text-sm">
                  <span className="flex items-center gap-2">
                    <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold text-white ${ok ? "bg-[#1B7F5C]" : "bg-[#E0A526]"}`}>{ok ? "✓" : "!"}</span>
                    {rule.label}
                  </span>
                  <b>{Math.min(count(rule.type), rule.min)}/{rule.min}</b>
                </div>
              );
            })}
            {missing && (
              <p className="mt-2 text-xs text-[#8A5A00]">
                أضف {missing.type === "practice" && count("practice") === 1 ? "تمرينًا واحدًا" : chunkTypeLabel(missing.type)} لتفعيل النشر
              </p>
            )}
          </aside>
        </div>
      )}

      <StepFooter
        onBack={onBack}
        onNext={onNext}
        disabled={incompleteSkills.length > 0}
        blockedReason={`مهارات ينقصها محتوى: ${incompleteSkills.map((item) => item.name).join("، ")}`}
        nextLabel="التالي ← النشر"
      />

      {editor && skill && (
        <ChunkEditor
          key={editor.chunk?.id ?? "new"}
          skill={skill}
          chunk={editor.chunk}
          usedCodes={chunks.map((chunk) => chunk.code)}
          order={nextOrder(own)}
          defaultType={missing?.type ?? "practice"}
          onClose={() => setEditor(null)}
        />
      )}

      <FatinModal
        open={removeTarget !== null}
        title="حذف القطعة؟"
        onClose={() => setRemoveTarget(null)}
        okText="حذف"
        loading={save.isPending}
        onOk={() =>
          removeTarget &&
          save.mutate(
            { method: "delete", url: API_ENDPOINTS.content.chunkDetail(removeTarget.id), success: "تم حذف القطعة" },
            { onSuccess: () => setRemoveTarget(null) },
          )
        }
      >
        <p className="text-sm text-[#4C6A63]">سيُحذف هذا المحتوى نهائيًا.</p>
      </FatinModal>
    </div>
  );
}

type EditorProps = {
  skill: CSkill;
  chunk?: CChunk;
  usedCodes: string[];
  order: number;
  defaultType: ChunkType;
  onClose: () => void;
};

function ChunkEditor({ skill, chunk, usedCodes, order, defaultType, onClose }: EditorProps) {
  const save = useContentSave();
  const [image, setImage] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const imagePreviewUrl = useObjectUrl(image);
  const shownImage = imagePreviewUrl ?? (removeImage ? null : chunk?.image ?? null);
  const [form, setForm] = useState({
    chunk_type: chunk?.chunk_type ?? defaultType,
    title: chunk?.title ?? "",
    content: chunk?.content ?? "",
    correct_answer: chunk?.correct_answer ?? "",
    options: normalizeOptions(chunk?.options ?? null, chunk?.correct_answer),
    difficulty: chunk?.difficulty ?? 2,
    points: chunk?.points ?? 1,
    time_limit: chunk?.time_limit ?? 60,
    needs_image: chunk?.needs_image ?? false,
    image_note: chunk?.image_note ?? "",
    is_guided: chunk?.is_guided ?? false,
    default_error_category: chunk?.default_error_category ?? "",
  });
  const isPractice = form.chunk_type === "practice";
  const [answerMode, setAnswerMode] = useState<"free" | "mcq">(
    normalizeOptions(chunk?.options ?? null).length > 0 ? "mcq" : "free",
  );

  const addOption = () => setForm({ ...form, options: [...form.options, { text: "", is_correct: form.options.length === 0 }] });
  const updateOption = (index: number, text: string) =>
    setForm({ ...form, options: form.options.map((item, i) => (i === index ? { ...item, text } : item)) });
  const setOptionFeedback = (index: number, feedback: string) =>
    setForm({ ...form, options: form.options.map((item, i) => (i === index ? { ...item, feedback } : item)) });
  const setCorrectOption = (index: number) =>
    setForm({ ...form, options: form.options.map((item, i) => ({ ...item, is_correct: i === index })) });
  const setOptionErrorCategory = (index: number, error_category: ErrorCategory | null) =>
    setForm({ ...form, options: form.options.map((item, i) => (i === index ? { ...item, error_category } : item)) });
  const removeOption = (index: number) => setForm({ ...form, options: form.options.filter((_, i) => i !== index) });

  const submit = () => {
    const useOptions = isPractice && answerMode === "mcq";
    const correctOption = form.options.find((item) => item.is_correct);
    const fields: Record<string, unknown> = {
      skill: skill.id,
      chunk_type: form.chunk_type,
      title: form.title,
      content: form.content,
      difficulty: form.difficulty,
      points: form.points,
      correct_answer: isPractice ? (useOptions ? correctOption?.text ?? "" : form.correct_answer) : null,
      options: useOptions ? form.options.filter((item) => item.text.trim()) : [],
      time_limit: isPractice ? form.time_limit : null,
      needs_image: form.needs_image,
      image_note: form.image_note || null,
      is_guided: isPractice && form.is_guided,
      default_error_category: isPractice ? form.default_error_category : "",
      ...(removeImage && !image ? { image: null } : {}),
      ...(chunk ? {} : { code: nextCode(`${skill.code.replace(/^SK-/, "CH-")}-`, usedCodes), order_index: order }),
    };
    let data: FormData | Record<string, unknown> = fields;
    if (image) {
      const body = new FormData();
      Object.entries(fields).forEach(([key, value]) => {
        if (key === "options") body.append(key, JSON.stringify(value));
        else body.append(key, value === null || value === undefined ? "" : String(value));
      });
      body.append("image", image);
      data = body;
    }
    save.mutate(
      chunk
        ? { method: "patch", url: API_ENDPOINTS.content.chunkDetail(chunk.id), data, success: "تم حفظ القطعة" }
        : { method: "post", url: API_ENDPOINTS.skills.chunks, data, success: "تمت إضافة القطعة" },
      { onSuccess: onClose },
    );
  };

  return (
    <FatinModal open wide title={chunk ? "تعديل القطعة" : "قطعة جديدة"} onClose={onClose} okText="حفظ القطعة" loading={save.isPending} onOk={submit}>
      <div className="mb-3 flex flex-wrap gap-2">
        {CHUNK_TYPES.map((type) => (
          <Pill key={type.id} active={form.chunk_type === type.id} onClick={() => setForm({ ...form, chunk_type: type.id })}>
            {type.label}
          </Pill>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="العنوان" className="sm:col-span-2">
          <input className="fatin-field" value={form.title} placeholder={isPractice ? "تمرين جمع 2" : ""} onChange={(event) => setForm({ ...form, title: event.target.value })} />
        </Field>
        <Field label="المحتوى" className="sm:col-span-2">
          <textarea className="fatin-field h-24" dir="auto" value={form.content} placeholder={isPractice ? "4/9 + 3/9 = ؟" : ""} onChange={(event) => setForm({ ...form, content: event.target.value })} />
        </Field>
        {isPractice && (
          <>
            <Field group label="نوع الإجابة" className="sm:col-span-2">
              <div className="flex gap-2">
                <Pill active={answerMode === "free"} onClick={() => setAnswerMode("free")}>إجابة نصية حرة</Pill>
                <Pill active={answerMode === "mcq"} onClick={() => setAnswerMode("mcq")}>اختيار من متعدد</Pill>
              </div>
            </Field>
            {answerMode === "free" ? (
              <Field label="الإجابة الصحيحة (نصية)" className="sm:col-span-2">
                <input className="fatin-field" dir="auto" value={form.correct_answer} placeholder="7/9" onChange={(event) => setForm({ ...form, correct_answer: event.target.value })} />
                <p className="mt-1 text-xs text-[#8CA39C]">الطالب سيكتب إجابته بنفسه.</p>
              </Field>
            ) : (
              <Field group label="الخيارات — حدّد الدائرة بجانب الخيار الصحيح" className="sm:col-span-2">
                <div className="space-y-2">
                  {form.options.map((option, index) => (
                    <div key={index} className={`rounded-xl border p-2 ${option.is_correct ? "border-[#1B7F5C] bg-[#E3F4EC]" : "border-[#E7F2ED] bg-white"}`}>
                      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setCorrectOption(index)}
                          aria-pressed={!!option.is_correct}
                          aria-label="تحديد كالخيار الصحيح"
                          className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-sm font-extrabold ${
                            option.is_correct ? "border-[#1B7F5C] bg-[#1B7F5C] text-white" : "border-[#CFE0DA] bg-white text-transparent"
                          }`}
                        >
                          ✓
                        </button>
                        <input
                          className="fatin-field"
                          dir="auto"
                          value={option.text}
                          placeholder={`خيار ${index + 1}`}
                          onChange={(event) => updateOption(index, event.target.value)}
                        />
                        <button type="button" onClick={() => removeOption(index)} className="text-[#C4564A]" aria-label="حذف الخيار">⌫</button>
                      </div>
                      {!option.is_correct && (
                        <div className="mt-2 grid grid-cols-[auto_1fr_auto] items-center gap-2">
                          <span />
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs text-[#8CA39C]">نوعية الخطأ:</span>
                            {ERROR_CATEGORIES.map((category) => {
                              const active = option.error_category === category;
                              const color = ERROR_COLOR[category];
                              return (
                                <button
                                  key={category}
                                  type="button"
                                  onClick={() => setOptionErrorCategory(index, active ? null : category)}
                                  className="rounded-full px-2.5 py-1 text-[11px] font-bold"
                                  style={active ? { background: color, color: "#fff" } : { background: "#fff", color, border: `1px solid ${color}` }}
                                >
                                  {ERROR_LABEL[category]}
                                </button>
                              );
                            })}
                            <input
                              className="fatin-field basis-full"
                              dir="auto"
                              value={option.feedback ?? ""}
                              aria-label={`رسالة الخيار ${index + 1}`}
                              placeholder="رسالة تظهر للتلميذ إذا اختاره (اختياري)"
                              onChange={(event) => setOptionFeedback(index, event.target.value)}
                            />
                          </div>
                          <span />
                        </div>
                      )}
                    </div>
                  ))}
                  <button type="button" onClick={addOption} className="rounded-full border border-[#0F5C47] px-3 py-1 text-xs font-extrabold text-[#0F5C47]">
                    + خيار
                  </button>
                  {form.options.length === 1 && (
                    <p className="text-xs text-[#8A5A00]">أضف خيارًا آخر على الأقل — خيار واحد غير كافٍ لاختيار من متعدد.</p>
                  )}
                </div>
              </Field>
            )}
          </>
        )}
        <Field group label="الصعوبة">
          <div className="fatin-field flex items-center gap-1.5" dir="ltr">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setForm({ ...form, difficulty: value })}
                aria-label={`الصعوبة ${value}`}
                aria-pressed={form.difficulty === value}
                className="text-3xl leading-none transition-transform hover:scale-110"
                style={{ color: value <= form.difficulty ? "#E0A526" : "#DCE8E3" }}
              >
                ★
              </button>
            ))}
          </div>
        </Field>
        {isPractice && (
          <>
            <Field label="النقاط">
              <input className="fatin-field" type="number" min={1} max={10} value={form.points} onChange={(event) => setForm({ ...form, points: Number(event.target.value) })} />
            </Field>
            <Field group label="الحد الزمني" className="sm:col-span-2">
              <div className="flex flex-wrap items-center gap-2">
                {TIME_PRESETS.map((seconds) => (
                  <Pill key={seconds} active={form.time_limit === seconds} onClick={() => setForm({ ...form, time_limit: seconds })}>
                    {formatTime(seconds)}
                  </Pill>
                ))}
                <input
                  className="fatin-field w-28"
                  type="number"
                  min={10}
                  value={form.time_limit}
                  placeholder="مخصص (ث)"
                  onChange={(event) => setForm({ ...form, time_limit: Number(event.target.value) })}
                />
              </div>
            </Field>
            <Field label="نوع الخطأ عند إجابة خاطئة" className="sm:col-span-2">
              <select
                className="fatin-field"
                value={form.default_error_category}
                onChange={(event) => setForm({ ...form, default_error_category: event.target.value as ErrorCategory | "" })}
              >
                <option value="">يقدّره النظام تلقائيًا</option>
                {ERROR_CATEGORIES.map((category) => <option key={category} value={category}>{ERROR_LABEL[category]}</option>)}
              </select>
              <p className="mt-1 text-xs text-[#4C6A63]">
                {answerMode === "mcq" ? "يُستعمل للخيارات التي لم تحدد نوع خطئها." : "يساعد النظام على اختيار المراجعة المناسبة للتلميذ."}
              </p>
            </Field>
            <label className="flex cursor-pointer items-start gap-2 text-sm text-[#12302B] sm:col-span-2">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 accent-[#0F5C47]"
                checked={form.is_guided}
                onChange={(event) => setForm({ ...form, is_guided: event.target.checked })}
              />
              <span>
                تمرين موجّه
                <span className="block text-xs text-[#4C6A63]">يكمل فيه التلميذ خطوات ناقصة. يفضّله النظام عند معالجة الأخطاء الإجرائية.</span>
              </span>
            </label>
          </>
        )}
      </div>

      <div className="mt-4 space-y-3 rounded-xl bg-[#F3F7F5] p-3">
        {shownImage && (
          <div className="text-center">
            <img src={shownImage} alt="معاينة صورة القطعة" className="mx-auto max-h-40 rounded-lg border border-[#E7F2ED] object-contain" />
            <button type="button" className="mt-2 text-sm font-bold text-[#B3392F]" onClick={() => (image ? setImage(null) : setRemoveImage(true))}>
              {image ? "إلغاء الصورة الجديدة" : "حذف الصورة"}
            </button>
          </div>
        )}
        {removeImage && !image && (
          <p className="text-center text-sm text-[#8A5A00]">
            ستُحذف الصورة عند الحفظ.{" "}
            <button type="button" className="font-bold underline" onClick={() => setRemoveImage(false)}>تراجع</button>
          </p>
        )}
        <label className="grid min-h-20 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-[#CFE0DA] bg-white p-3 text-center text-sm text-[#4C6A63]">
          <input type="file" accept="image/*" className="hidden" onChange={(event) => { setImage(event.target.files?.[0] ?? null); event.target.value = ""; }} />
          {image ? image.name : shownImage ? "تم رفع صورة لهذه القطعة — اضغط لتغييرها" : "اضغط لرفع صورة توضيحية للقطعة (اختياري)"}
        </label>
        <label className="flex items-center gap-2 text-sm text-[#4C6A63]">
          <input type="checkbox" checked={form.needs_image} onChange={(event) => setForm({ ...form, needs_image: event.target.checked })} />
          هذه القطعة تحتاج صورة ولم تُرفع بعد
        </label>
        {form.needs_image && (
          <Field label="ملاحظة حول الصورة المطلوبة">
            <textarea className="fatin-field h-16" value={form.image_note} placeholder="وصف الرسم المطلوب رفعه لاحقًا" onChange={(event) => setForm({ ...form, image_note: event.target.value })} />
          </Field>
        )}
      </div>

      {isPractice && form.difficulty > 2 && (
        <p className="mt-3 text-xs text-[#8A5A00]">
          تنبيه: يبدأ الطالب بتمارين صعوبتها 1–2، والتمارين الأصعب تظهر بعد ارتفاع الإتقان.
        </p>
      )}
    </FatinModal>
  );
}
