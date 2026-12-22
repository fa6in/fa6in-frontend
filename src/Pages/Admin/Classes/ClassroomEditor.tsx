import { useMemo, useState, type ReactNode } from "react";
import { ConfigProvider, Select } from "antd";
import { ApartmentOutlined, CheckCircleFilled, CloseOutlined, DownOutlined, InfoCircleOutlined, TeamOutlined, UserOutlined } from "@ant-design/icons";
import type { AppUser, TeacherClassroom } from "../../../Services/Fatin/types";
import { useClassroomSave, useUsersByRole, type ClassroomBody } from "../../../Services/Fatin/useClassroomAdmin";
import { useGetLevels } from "../../../Services/Curriculum/Levels/useGetLevels";
import { useGetWilaya } from "../../../Services/Admin/Student/useGetWilaya";
import { apiErrorText } from "../../../Services/Fatin/apiErrorText";
import { BRAND } from "../../../theme/AppTheme";
import { personName } from "../../../ui/fatinDashboardUi";
import { AR_STUDENTS, arCount } from "../../../utils/arabicCount";

type Form = {
  name: string;
  level: number | null;
  school: string;
  wilaya: number | null;
  teacher: number | null;
  students: number[];
};

type PersonOption = { value: number; label: string; name: string; username: string; hint: string };

function initialForm(classroom: TeacherClassroom | null): Form {
  return {
    name: classroom?.name ?? "",
    level: classroom?.level ?? null,
    school: classroom?.school ?? "",
    wilaya: classroom?.wilaya ?? null,
    teacher: classroom?.teachers[0] ?? null,
    students: classroom?.students ?? [],
  };
}

// Listes déroulantes alignées sur .fatin-field (hauteur, fond) et sur la palette Fatin.
const SELECT_THEME = {
  token: { controlHeight: 44, fontSize: 15, colorBorder: BRAND.line, colorTextPlaceholder: "#6B857D" },
  components: {
    Select: {
      selectorBg: BRAND.surface,
      clearBg: BRAND.surface,
      optionActiveBg: BRAND.surface,
      optionSelectedBg: "#E7F2ED",
      optionSelectedColor: BRAND.primaryDark,
      optionPadding: "9px 12px",
      multipleItemBg: "#D5EADF",
      multipleItemHeight: 30,
    },
  },
};

// Aspect commun des listes : panneau arrondi, options espacées, coche verte.
const SELECT_UI = {
  classNames: {
    popup: {
      root: "!rounded-2xl border border-[#DCE8E3] !p-1.5 !shadow-[0_16px_40px_rgba(18,48,43,0.18)] [&_.ant-select-item-option]:!rounded-xl [&_.ant-select-item-option]:!items-center",
    },
  },
  menuItemSelectedIcon: <CheckCircleFilled className="text-base text-[#1B7F5C]" />,
  listHeight: 280,
};
const ARROW = <DownOutlined className="pointer-events-none text-xs text-[#1B7F5C]" />;

const FIELD = "fatin-field text-[15px] transition-colors placeholder:text-[#6B857D] hover:border-[#1B7F5C] focus:border-[#1B7F5C] focus:ring-2 focus:ring-[#1B7F5C]/15";

type Props = {
  /** null = nouvelle classe. */
  classroom: TeacherClassroom | null;
  /** Toutes les classes : sert à masquer les élèves déjà placés ailleurs. */
  classrooms: TeacherClassroom[];
  onClose: () => void;
};

// Création / modification d'une classe : un seul enseignant, plusieurs élèves,
// tous de la wilaya de la classe. À monter à l'ouverture (état initial = props).
export default function ClassroomEditor({ classroom, classrooms, onClose }: Props) {
  const { data: levels = [] } = useGetLevels();
  const { data: wilayas = [] } = useGetWilaya();
  const teachers = useUsersByRole("teacher");
  const students = useUsersByRole("student");
  const save = useClassroomSave();

  const [form, setForm] = useState<Form>(() => initialForm(classroom));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");

  // Sans la liste des comptes, on ne sait pas qui appartient à quelle wilaya.
  const loadingUsers = teachers.isLoading || students.isLoading;

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setErrors((current) => ({ ...current, [key]: "", form: "" }));
    setNotice("");
    setForm((current) => ({ ...current, [key]: value }));
  };

  /** Fixe la wilaya et retire de la sélection les personnes d'une autre wilaya. */
  const applyWilaya = (wilaya: number | null, teacher: number | null, auto: boolean) => {
    const outside = (users: AppUser[] | undefined, id: number) => {
      const user = users?.find((u) => u.id === id);
      return wilaya !== null && user !== undefined && user.wilaya !== wilaya;
    };
    const teacherRemoved = teacher !== null && outside(teachers.data, teacher);
    const studentById = new Map((students.data ?? []).map((u) => [u.id, u]));
    const kept = form.students.filter((id) => {
      const user = studentById.get(id);
      return wilaya === null || !user || user.wilaya === wilaya;
    });
    const removed = form.students.length - kept.length;

    const lines: string[] = [];
    if (auto) lines.push("حُدّدت الولاية تلقائيًا حسب ولاية المعلم.");
    const gone = [teacherRemoved ? "المعلم" : "", removed ? arCount(removed, AR_STUDENTS) : ""].filter(Boolean);
    if (gone.length) lines.push(`أُزيل من الاختيار لأنه خارج الولاية: ${gone.join("، ")}.`);

    setNotice(lines.join(" "));
    setErrors((current) => ({ ...current, wilaya: "", teacher: "", students: "", form: "" }));
    setForm((current) => ({ ...current, wilaya, teacher: teacherRemoved ? null : teacher, students: kept }));
  };

  const pickTeacher = (id: number | null) => {
    const wilaya = teachers.data?.find((u) => u.id === id)?.wilaya ?? null;
    if (form.wilaya === null && wilaya !== null) applyWilaya(wilaya, id, true);
    else set("teacher", id);
  };

  const teacherOptions = useMemo(
    () => personOptions(teachers.data, form.wilaya, form.teacher === null ? [] : [form.teacher], (u) => u.wilaya_name ?? "بلا ولاية"),
    [teachers.data, form.wilaya, form.teacher],
  );

  // Un élève n'a qu'une classe : ceux d'une autre classe ne sont pas proposés.
  const studentOptions = useMemo(() => {
    const placed = new Set(classrooms.filter((c) => c.id !== classroom?.id).flatMap((c) => c.students));
    const free = students.data?.filter((u) => !placed.has(u.id));
    return personOptions(free, form.wilaya, form.students, (u) => u.wilaya_name ?? "بلا ولاية");
  }, [students.data, form.wilaya, form.students, classrooms, classroom?.id]);

  const submit = () => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "أدخل اسم القسم";
    if (!form.level) next.level = "اختر المستوى";
    setErrors(next);
    if (Object.keys(next).length || !form.level) return;

    const data: ClassroomBody = {
      name: form.name.trim(),
      level: form.level,
      school: form.school.trim(),
      wilaya: form.wilaya,
      teachers: form.teacher === null ? [] : [form.teacher],
      students: form.students,
    };
    save.mutate(
      classroom
        ? { method: "patch", id: classroom.id, data, success: "تم حفظ التعديل" }
        : { method: "post", data, success: "تم إنشاء القسم" },
      { onSuccess: onClose, onError: (error) => setErrors({ form: apiErrorText(error) }) },
    );
  };

  const emptyText = (failed: boolean, who: string) =>
    failed ? "تعذر تحميل القائمة." : form.wilaya !== null ? `لا يوجد ${who} في هذه الولاية.` : "لا توجد نتائج.";

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-[#12302B]/50 p-3 sm:p-4">
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="classroom-editor-title"
        className="flex max-h-[92vh] w-full max-w-[720px] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
      >
        <header className="flex items-center gap-3 border-b-4 border-[#E0A526] bg-gradient-to-l from-[#0F5C47] to-[#1B7F5C] px-4 py-4 text-white sm:px-6 sm:py-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl">
            <ApartmentOutlined />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="classroom-editor-title" className="text-xl font-extrabold">
              {classroom ? "تعديل القسم" : "قسم جديد"}
            </h2>
            <p className="truncate text-sm text-white/85">
              {classroom ? classroom.name : "معلم واحد لكل قسم، وعدة تلاميذ."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <CloseOutlined />
          </button>
        </header>

        <ConfigProvider theme={SELECT_THEME}>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#F3F7F5] p-3 sm:p-4">
          <Section icon={<InfoCircleOutlined />} title="معلومات القسم">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="classroom-name" label="اسم القسم" required error={errors.name}>
                <input
                  id="classroom-name"
                  className={FIELD}
                  placeholder="مثال: 1أ"
                  autoFocus
                  value={form.name}
                  onChange={(event) => set("name", event.target.value)}
                />
              </FormField>
              <FormField id="classroom-level" label="المستوى" required error={errors.level}>
                <Select
                  {...SELECT_UI}
                  suffixIcon={ARROW}
                  id="classroom-level"
                  className="w-full"
                  placeholder="اختر المستوى"
                  status={errors.level ? "error" : undefined}
                  value={form.level}
                  onChange={(value: number) => set("level", value)}
                  options={[...levels].sort((a, b) => a.order_index - b.order_index).map((l) => ({ value: l.id, label: l.name }))}
                />
              </FormField>
              <FormField id="classroom-school" label="المدرسة">
                <input
                  id="classroom-school"
                  className={FIELD}
                  placeholder="اسم المدرسة"
                  value={form.school}
                  onChange={(event) => set("school", event.target.value)}
                />
              </FormField>
              <FormField id="classroom-wilaya" label="الولاية">
                <Select
                  {...SELECT_UI}
                  suffixIcon={ARROW}
                  id="classroom-wilaya"
                  className="w-full"
                  placeholder="كل الولايات"
                  showSearch
                  allowClear
                  optionFilterProp="label"
                  disabled={loadingUsers}
                  value={form.wilaya}
                  onChange={(value?: number) => applyWilaya(value ?? null, form.teacher, false)}
                  options={wilayas.map((w) => ({ value: w.id, label: w.name }))}
                />
              </FormField>
            </div>
            <p role="status" className={notice ? "mt-3 rounded-xl bg-[#FFF4D6] px-3 py-2 text-sm text-[#8A5A00]" : "mt-2 text-xs text-[#4C6A63]"}>
              {notice || "عند اختيار الولاية يظهر معلموها وتلاميذها فقط."}
            </p>
          </Section>

          <Section icon={<UserOutlined />} title="المعلم" badge="معلم واحد">
            <Select
              {...SELECT_UI}
              suffixIcon={teachers.isLoading ? undefined : ARROW}
              labelRender={({ value, label }) => <PickedPerson name={teacherOptions.find((o) => o.value === value)?.name ?? label} />}
              aria-label="المعلم"
              className="w-full"
              placeholder="ابحث عن معلم واختره"
              showSearch
              allowClear
              optionFilterProp="label"
              disabled={loadingUsers}
              loading={teachers.isLoading}
              value={form.teacher}
              onChange={(value?: number) => pickTeacher(value ?? null)}
              options={teacherOptions}
              optionRender={(option) => <PersonRow person={option.data} />}
              notFoundContent={<EmptyText>{emptyText(teachers.isError, "معلم")}</EmptyText>}
            />
          </Section>

          <Section icon={<TeamOutlined />} title="التلاميذ" badge={arCount(form.students.length, AR_STUDENTS, "لم يُختر أحد")}>
            <Select
              {...SELECT_UI}
              suffixIcon={students.isLoading ? undefined : ARROW}
              mode="multiple"
              tagRender={({ label, onClose: remove }) => (
                <span
                  className="my-0.5 me-1.5 inline-flex max-w-full items-center gap-2 rounded-full border border-[#BFDCCF] bg-[#E7F2ED] py-0.5 pe-1 ps-0.5 text-sm font-bold text-[#0F5C47]"
                  onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); }}
                >
                  <PickedPerson name={label} small />
                  <button
                    type="button"
                    onClick={remove}
                    aria-label={`إزالة ${typeof label === "string" ? label : ""}`}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] hover:bg-[#FDECEA] hover:text-[#B3392F]"
                  >
                    <CloseOutlined />
                  </button>
                </span>
              )}
              aria-label="التلاميذ"
              className="w-full [&_.ant-select-selector]:max-h-40 [&_.ant-select-selector]:overflow-y-auto"
              placeholder="ابحث عن تلميذ أو أكثر واخترهم"
              allowClear
              optionFilterProp="label"
              optionLabelProp="name"
              disabled={loadingUsers}
              loading={students.isLoading}
              value={form.students}
              onChange={(value: number[]) => set("students", value)}
              options={studentOptions}
              optionRender={(option) => <PersonRow person={option.data} />}
              notFoundContent={<EmptyText>{emptyText(students.isError, "تلميذ بلا قسم")}</EmptyText>}
            />
          </Section>
        </div>
        </ConfigProvider>

        <footer className="border-t border-[#DCE8E3] bg-white px-4 py-4 sm:px-6">
          {errors.form && <p role="alert" className="mb-3 rounded-xl bg-[#FDECEA] px-3 py-2 text-sm text-[#B3392F]">{errors.form}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={save.isPending || loadingUsers}
              onClick={submit}
              className="flex-1 rounded-full bg-[#0F5C47] px-6 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-[#1B7F5C] disabled:opacity-60 sm:flex-none"
            >
              {save.isPending ? "جارٍ الحفظ…" : classroom ? "حفظ التعديل" : "إنشاء القسم"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#DCE8E3] bg-white px-6 py-2.5 text-sm font-extrabold text-[#4C6A63] transition-colors hover:bg-[#F3F7F5]"
            >
              إلغاء
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

/** Comptes de la wilaya ; les personnes déjà choisies restent toujours visibles. */
function personOptions(
  users: AppUser[] | undefined,
  wilaya: number | null,
  selected: number[],
  hint: (user: AppUser) => string,
): PersonOption[] {
  const chosen = new Set(selected);
  const known = new Set<number>();
  const options: PersonOption[] = [];
  for (const user of users ?? []) {
    known.add(user.id);
    if (wilaya !== null && user.wilaya !== wilaya && !chosen.has(user.id)) continue;
    const name = personName(user);
    options.push({ value: user.id, label: `${name} · ${user.username}`, name, username: user.username, hint: hint(user) });
  }
  // Compte désactivé : absent de la liste, mais toujours rattaché à la classe.
  for (const id of selected) {
    if (!known.has(id)) options.push({ value: id, label: `حساب #${id}`, name: `حساب #${id}`, username: "", hint: "" });
  }
  return options;
}

function Avatar({ name, className }: { name: string; className: string }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-[#0F5C47] font-bold text-white ${className}`}>
      {name.charAt(0)}
    </span>
  );
}

/** Personne choisie, affichée dans le champ. */
function PickedPerson({ name, small }: { name: ReactNode; small?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar name={typeof name === "string" ? name : ""} className={small ? "h-6 w-6 text-[11px]" : "h-7 w-7 text-xs"} />
      <span className="truncate font-bold">{name}</span>
    </span>
  );
}

function PersonRow({ person }: { person: PersonOption }) {
  return (
    <span className="flex items-center gap-3">
      <Avatar name={person.name} className="h-9 w-9 text-sm" />
      <span className="min-w-0 flex-1 leading-5">
        <span className="block truncate font-bold text-[#12302B]">{person.name}</span>
        {person.username && <span className="block truncate text-xs font-normal text-[#4C6A63]">{person.username}</span>}
      </span>
      {person.hint && (
        <span className="shrink-0 rounded-full bg-[#E7F2ED] px-2.5 py-0.5 text-xs font-bold text-[#0F5C47]">
          {person.hint}
        </span>
      )}
    </span>
  );
}

function Section({ icon, title, badge, children }: { icon: ReactNode; title: string; badge?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#DCE8E3] bg-white p-4">
      <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold text-[#12302B]">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FFF4D6] text-[#8A5A00]">{icon}</span>
        {title}
        {badge && <span className="ms-auto rounded-full bg-[#E7F2ED] px-2.5 py-0.5 text-xs font-bold text-[#0F5C47]">{badge}</span>}
      </h3>
      {children}
    </section>
  );
}

function FormField({ id, label, required, error, children }: { id: string; label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm text-[#4C6A63]">
        {label}
        {required && <span className="text-[#C4564A]"> *</span>}
      </label>
      {children}
      {error && <span className="mt-1 block text-xs text-[#C4564A]">{error}</span>}
    </div>
  );
}

function EmptyText({ children }: { children: ReactNode }) {
  return <p className="py-4 text-center text-sm text-[#4C6A63]">{children}</p>;
}
