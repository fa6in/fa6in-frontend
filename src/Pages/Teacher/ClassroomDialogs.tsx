import { useState } from "react";
import { Select } from "antd";
import { Link } from "react-router-dom";
import AuthService from "../../Auth-service/AuthService";
import { useGetLevels } from "../../Services/Curriculum/Levels/useGetLevels";
import {
  exposedUnits,
  useClassroomChange,
  useClassroomUnits,
  useMyLevelIds,
} from "../../Services/Fatin/useTeacherClasses";
import type { TeacherClassroom } from "../../Services/Fatin/types";
import FatinModal from "../../ui/FatinModal";
import { AR_STUDENTS, arCount } from "../../utils/arabicCount";
import { Field } from "./Content/contentUi";

const LINK = "font-bold text-[#0F5C47] underline underline-offset-4";

/** Création (sans `classroom`) ou modification d'une classe. À monter à l'ouverture. */
export function ClassroomFormDialog({ classroom, onClose }: { classroom?: TeacherClassroom; onClose: () => void }) {
  const change = useClassroomChange();
  const levels = useGetLevels();
  const myLevels = useMyLevelIds();
  const units = useClassroomUnits(classroom?.id ?? 0, !!classroom);
  const [form, setForm] = useState({
    name: classroom?.name ?? "",
    level: classroom ? String(classroom.level) : "",
    school: classroom ? classroom.school : AuthService.getSchool() ?? "",
  });

  // Création : tous les niveaux (le niveau choisi rejoint le profil). Modification : les siens.
  const allowed = (levels.data ?? []).filter(
    (item) => !classroom || !myLevels.data?.length || myLevels.data.includes(item.id!) || item.id === classroom.level,
  );
  const level = form.level || (allowed.length === 1 ? String(allowed[0].id) : "");
  // Élèves : refusé par le Backend. Unités : elles passeraient à des élèves d'un autre niveau.
  const levelLock = !classroom
    ? null
    : classroom.students_count > 0
      ? "لا يمكن تغيير المستوى لأن في القسم تلاميذ."
      : units.data?.length
        ? "لا يمكن تغيير المستوى لأن للقسم وحدات مخصصة له."
        : null;
  const levelDisabled = !!levelLock || (!!classroom && !units.data);
  const failed = levels.isError || (!!classroom && myLevels.isError);

  const submit = () => {
    const name = form.name.trim();
    const school = form.school.trim();
    if (!classroom) {
      change.mutate({ action: "create", data: { name, level: Number(level), school }, success: "تم إنشاء القسم" }, { onSuccess: onClose });
      return;
    }
    // Seulement ce qui change : le Backend revérifie le niveau dès qu'il est envoyé.
    const data = {
      ...(name !== classroom.name ? { name } : {}),
      ...(school !== classroom.school ? { school } : {}),
      ...(Number(level) !== classroom.level ? { level: Number(level) } : {}),
    };
    if (!Object.keys(data).length) return onClose();
    change.mutate({ action: "update", id: classroom.id, data, success: "تم حفظ القسم" }, { onSuccess: onClose });
  };

  return (
    <FatinModal
      open
      title={classroom ? "تعديل القسم" : "قسم جديد"}
      subtitle={classroom?.name}
      onClose={() => !change.isPending && onClose()}
      okText={classroom ? "حفظ" : "إنشاء القسم"}
      loading={change.isPending}
      disableOk={!form.name.trim() || !level}
      onOk={submit}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="اسم القسم">
          <input className="fatin-field" autoFocus maxLength={100} value={form.name} placeholder="مثال: 1أ" onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </Field>
        <Field label="المستوى" group>
          {/* Pas de <select> natif : sa liste, longue, sortait de l'écran. */}
          <Select
            aria-label="المستوى"
            className="h-11 w-full"
            placeholder="اختر المستوى"
            virtual={false}
            loading={levels.isLoading}
            disabled={levelDisabled}
            value={level || undefined}
            onChange={(value: string) => setForm({ ...form, level: value })}
            options={allowed.map((item) => ({ value: String(item.id), label: item.name }))}
          />
          {levelLock && <p className="mt-1 text-xs text-[#4C6A63]">{levelLock}</p>}
          {failed && <p role="alert" className="mt-1 text-xs text-[#B3392F]">تعذر تحميل المستويات.</p>}
        </Field>
        <Field label="المدرسة" className="sm:col-span-2">
          <input className="fatin-field" maxLength={200} value={form.school} onChange={(event) => setForm({ ...form, school: event.target.value })} />
        </Field>
      </div>
    </FatinModal>
  );
}

export function StopClassroomDialog({ classroom, onClose }: { classroom: TeacherClassroom; onClose: () => void }) {
  const change = useClassroomChange();
  return (
    <FatinModal
      open
      title="أرشفة القسم؟"
      subtitle={classroom.name}
      okText="أرشفة القسم"
      cancelText="رجوع"
      loading={change.isPending}
      onClose={() => !change.isPending && onClose()}
      onOk={() =>
        change.mutate({ action: "update", id: classroom.id, data: { is_active: false }, success: "تمت أرشفة القسم" }, { onSuccess: onClose })
      }
    >
      <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-[#4C6A63]">
        <li>ينتقل إلى «الأقسام المؤرشفة»، ولن تتابع تلاميذه إلا إذا استعدته.</li>
        <li>يبقى تلاميذه وتقدّمهم، ويمكنهم مواصلة دروس وحداته المنشورة.</li>
      </ul>
    </FatinModal>
  );
}

/** Suppression, bloquée tant que la classe a des élèves ou une unité publiée pour elle seule. */
export function DeleteClassroomDialog({ classroom, onClose }: { classroom: TeacherClassroom; onClose: () => void }) {
  const change = useClassroomChange();
  const units = useClassroomUnits(classroom.id);
  const hasStudents = classroom.students_count > 0;
  const exposed = exposedUnits(units.data ?? []);
  const checking = units.isFetching;
  const blocked = hasStudents || exposed.length > 0;

  return (
    <FatinModal
      open
      title={blocked ? "لا يمكن حذف القسم الآن" : "حذف القسم؟"}
      subtitle={classroom.name}
      okText="حذف نهائيًا"
      cancelText="رجوع"
      loading={change.isPending}
      disableOk={blocked || checking || units.isError}
      onClose={() => !change.isPending && onClose()}
      onOk={() => change.mutate({ action: "delete", id: classroom.id, success: "تم حذف القسم" }, { onSuccess: onClose })}
    >
      <div className="space-y-3 text-sm leading-relaxed text-[#4C6A63]">
        {hasStudents && (
          <p>
            في القسم {arCount(classroom.students_count, AR_STUDENTS)}. انقل تلاميذه أو أزلهم أولًا من{" "}
            <Link to={`/classes/${classroom.id}`} className={LINK}>لوحة القسم</Link>.
          </p>
        )}
        {exposed.length > 0 && (
          <div>
            <p>وحدات منشورة لهذا القسم وحده. لو حُذف لظهرت لكل تلاميذ المستوى. اختر لها قسمًا آخر أو ألغِ نشرها:</p>
            <ul className="mt-2 max-h-48 space-y-1.5 overflow-auto">
              {exposed.map((unit) => (
                <li key={unit.id}>
                  <Link to={`/content?unit=${unit.id}&step=0`} className={LINK}>{unit.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {blocked && classroom.is_active && <p>إن أردت إخفاء القسم فقط، أرشفه بدل حذفه.</p>}
        {!blocked && checking && <p>جارٍ التحقق من وحدات القسم…</p>}
        {units.isError && <p role="alert" className="text-[#B3392F]">تعذر التحقق من وحدات القسم. أغلق النافذة وحاول مرة أخرى.</p>}
        {!blocked && !checking && !units.isError && <p>سيُحذف القسم نهائيًا ولا يمكن التراجع.</p>}
      </div>
    </FatinModal>
  );
}
