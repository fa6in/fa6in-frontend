import { useEffect, useState } from "react";
import { API_ENDPOINTS } from "../../../api/endpoints";
import { nextOrder, useContentSave, useContentUnit } from "../../../Services/Fatin/useTeacherContent";
import { getMatiereLevelId } from "../../../Services/Admin/Matieres/typeMatiere";
import type { CUnit } from "../../../Services/Fatin/types";
import AudiencePicker from "./AudiencePicker";
import LevelSubjectFields from "./LevelSubjectFields";
import { useLevelSubject } from "./useLevelSubject";
import { audienceIds, useAudience } from "./useAudience";
import { Field, StepFooter, nextCode } from "./contentUi";

const subjectIdOf = (unit: CUnit) => (typeof unit.subject === "number" ? unit.subject : unit.subject.id);

type Props = {
  unitId: number | null;
  units: CUnit[];
  onSaved: (unitId: number) => void;
  onCancel: () => void;
};

// Étape 1 (écran T3) : informations de l'unité.
export default function StepUnit({ unitId, units, onSaved, onCancel }: Props) {
  const { data: unit } = useContentUnit(unitId);
  const save = useContentSave();
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [removeThumbnail, setRemoveThumbnail] = useState(false);
  const [form, setForm] = useState({
    subject: "",
    code: nextCode("U", units.map((item) => item.code)),
    title: "",
    description: "",
    main_goal_description: "",
    central_question: "",
    main_skill_domain: "",
    term: "",
    competency_ref: "",
  });

  useEffect(() => {
    if (!unit) return;
    setForm({
      subject: String(subjectIdOf(unit)),
      code: unit.code,
      title: unit.title,
      description: unit.description ?? "",
      main_goal_description: unit.main_goal_description ?? "",
      central_question: unit.central_question ?? "",
      main_skill_domain: unit.main_skill_domain ?? "",
      term: unit.term ?? "",
      competency_ref: unit.competency_ref ?? "",
    });
  }, [unit]);

  useEffect(() => {
    if (!thumbnail) {
      setThumbnailUrl(null);
      return;
    }
    const url = URL.createObjectURL(thumbnail);
    setThumbnailUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [thumbnail]);

  const level = useLevelSubject(form.subject, {
    editing: !!unitId,
    savedLevel: unit && typeof unit.subject !== "number" ? getMatiereLevelId(unit.subject.level) : undefined,
  });
  const { levelId, levelName } = level;
  const sameLevel = !!unit && levelId !== undefined && level.levelOf(subjectIdOf(unit)) === levelId;
  const savedIds = unit?.classrooms ?? [];
  const audience = useAudience(levelId, sameLevel ? { all: savedIds.length === 0, ids: savedIds } : undefined);
  const shownThumbnail = thumbnailUrl ?? (removeThumbnail ? null : unit?.thumbnail ?? null);

  // En modification, attendre l'unité : sinon ses destinataires seraient écrasés par le choix par défaut.
  const loaded = !unitId || !!unit;
  const valid = loaded && form.subject && form.code.trim() && form.title.trim() && audience.ready;

  const submit = async () => {
    const fields: Record<string, string | number> = {
      ...form,
      subject: Number(form.subject),
      ...(unitId ? {} : { order_index: nextOrder(units.filter((item) => String(subjectIdOf(item)) === form.subject)) }),
    };
    const classrooms = audienceIds(audience.audience);
    try {
      if (unitId) {
        const url = API_ENDPOINTS.content.unitDetail(unitId);
        // L'image part seule : un formulaire multipart ne sait pas vider `classrooms`.
        if (thumbnail) {
          const image = new FormData();
          image.append("thumbnail", thumbnail);
          await save.mutateAsync({ method: "patch", url, data: image });
        }
        await save.mutateAsync({
          method: "patch",
          url,
          data: {
            ...fields,
            ...(audience.changed ? { classrooms } : {}),
            ...(removeThumbnail && !thumbnail ? { thumbnail: null } : {}),
          },
          success: "تم حفظ الوحدة",
        });
        onSaved(unitId);
        return;
      }
      let data: FormData | Record<string, unknown> = { ...fields, classrooms };
      if (thumbnail) {
        const body = new FormData();
        Object.entries(fields).forEach(([key, value]) => body.append(key, String(value)));
        classrooms.forEach((id) => body.append("classrooms", String(id)));
        body.append("thumbnail", thumbnail);
        data = body;
      }
      const saved: { id: number } = await save.mutateAsync({ method: "post", url: API_ENDPOINTS.curriculum.units, data, success: "تم إنشاء الوحدة" });
      onSaved(saved.id);
    } catch {
      // Message déjà affiché par useContentSave.
    }
  };

  return (
    <div>
      {unit?.created_by_username && (
        <p className="mb-3 text-sm text-[#4C6A63]">
          أنشأ هذه الوحدة: <b className="text-[#12302B]"><bdi>{unit.created_by_username}</bdi></b>
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <LevelSubjectFields state={level} subject={form.subject} onSubject={(subject) => setForm({ ...form, subject })} />
        {!level.needsClass && (
          <AudiencePicker state={audience} hasSubject={!!form.subject} levelName={levelName} assigned={sameLevel ? unit?.classrooms_detail : []} />
        )}
        <Field label="رمز الوحدة">
          <input className="fatin-field" dir="ltr" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} />
        </Field>
        <Field label="عنوان الوحدة">
          <input className="fatin-field" value={form.title} placeholder="الأعداد العشرية" onChange={(event) => setForm({ ...form, title: event.target.value })} />
        </Field>
        <Field label="وصف الوحدة" className="sm:col-span-2">
          <textarea className="fatin-field h-20" value={form.description} placeholder="وصف موجز لمحتوى الوحدة" onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </Field>
        <Field label="الهدف الرئيسي" className="sm:col-span-2">
          <textarea className="fatin-field h-20" value={form.main_goal_description} placeholder="ما الذي سيتقنه الطالب في نهاية الوحدة؟" onChange={(event) => setForm({ ...form, main_goal_description: event.target.value })} />
        </Field>
        <Field label="السؤال المركزي" className="sm:col-span-2">
          <textarea className="fatin-field h-20" value={form.central_question} placeholder="السؤال الذي يوجّه التعلّم" onChange={(event) => setForm({ ...form, central_question: event.target.value })} />
        </Field>
        <Field label="مجال المهارة الرئيسي">
          <input className="fatin-field" value={form.main_skill_domain} placeholder="مثال: الهندسة" onChange={(event) => setForm({ ...form, main_skill_domain: event.target.value })} />
        </Field>
        <Field label="الفصل الدراسي">
          <input className="fatin-field" value={form.term} placeholder="مثال: الفصل الأول" onChange={(event) => setForm({ ...form, term: event.target.value })} />
        </Field>
        <Field label="مرجع الكفاءة" className="sm:col-span-2">
          <input className="fatin-field" dir="ltr" value={form.competency_ref} placeholder="مثال: d2-k1" onChange={(event) => setForm({ ...form, competency_ref: event.target.value })} />
        </Field>
        {shownThumbnail && (
          <div className="flex items-center gap-3 sm:col-span-2">
            <img src={shownThumbnail} alt="الصورة المصغرة للوحدة" className="h-20 w-28 rounded-xl border border-[#E7F2ED] object-cover" />
            <button
              type="button"
              className="text-sm font-bold text-[#B3392F]"
              onClick={() => (thumbnail ? setThumbnail(null) : setRemoveThumbnail(true))}
            >
              {thumbnail ? "إلغاء الصورة الجديدة" : "حذف الصورة"}
            </button>
          </div>
        )}
        {removeThumbnail && !thumbnail && unit?.thumbnail && (
          <p className="text-sm text-[#8A5A00] sm:col-span-2">
            ستُحذف الصورة عند الحفظ.{" "}
            <button type="button" className="font-bold underline" onClick={() => setRemoveThumbnail(false)}>تراجع</button>
          </p>
        )}
        <label className="grid min-h-24 cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-[#CFE0DA] bg-[#F3F7F5] p-4 text-center text-sm text-[#4C6A63] sm:col-span-2">
          <input type="file" accept="image/*" className="hidden" onChange={(event) => { setThumbnail(event.target.files?.[0] ?? null); event.target.value = ""; }} />
          {thumbnail ? thumbnail.name : shownThumbnail ? "اضغط لتغيير الصورة المصغرة" : "اضغط لرفع صورة مصغرة"}
        </label>
      </div>
      <StepFooter
        onBack={onCancel}
        onNext={submit}
        loading={save.isPending}
        disabled={!valid}
        blockedReason={!loaded ? "جارٍ تحميل الوحدة…" : !form.subject || !form.code.trim() || !form.title.trim() ? "اختر المستوى والمادة، وأدخل الرمز والعنوان." : "حدّد لمن تظهر الوحدة."}
        nextLabel="حفظ ← الخطوة التالية: الدرس"
      />
    </div>
  );
}
