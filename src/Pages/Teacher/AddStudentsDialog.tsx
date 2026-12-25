import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { message } from "antd";
import {
  CheckCircleFilled,
  CloseOutlined,
  CopyOutlined,
  DeleteOutlined,
  LoadingOutlined,
  PlusOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { apiErrorText } from "../../Services/Fatin/apiErrorText";
import type { ClassDashboard } from "../../Services/Fatin/types";
import {
  studentRowErrors,
  useCreateStudents,
  type NewStudent,
} from "../../Services/Fatin/useTeacherClasses";
import { AR_STUDENTS, arCount } from "../../utils/arabicCount";
import { isLocalPhone, LOCAL_PHONE_EXAMPLE, LOCAL_PHONE_HINT, normalizeLocalPhone } from "../../utils/phone";
import { FOCUS } from "./StudentFile/studentFileUi";

type Row = NewStudent & { key: number };
type RowErrors = Partial<Record<keyof NewStudent, string>>;

const emptyRow = (key: number): Row => ({
  key,
  first_name: "",
  last_name: "",
  email: "",
  phone_number: "",
  username: "",
  password: "",
});

const isEmpty = (row: Row) =>
  !row.first_name && !row.last_name && !row.email && !row.phone_number && !row.username && !row.password;

// Sans caractères ambigus (0/O, 1/l/I) : l'élève recopie son mot de passe.
const LETTERS = "abcdefghjkmnpqrstuvwxyz";
const DIGITS = "23456789";

/** Ex. « kmtrs-4827 » : facile à recopier, accepté par le Backend (8+ caractères, pas que des chiffres). */
function generatePassword() {
  const random = crypto.getRandomValues(new Uint32Array(9));
  const pick = (chars: string, i: number) => chars[random[i] % chars.length];
  const letters = [0, 1, 2, 3, 4].map((i) => pick(LETTERS, i)).join("");
  const digits = [5, 6, 7, 8].map((i) => pick(DIGITS, i)).join("");
  return `${letters}-${digits}`;
}

function validate(rows: Row[]): Record<number, RowErrors> {
  const errors: Record<number, RowErrors> = {};
  const seen = new Set<string>();
  const seenEmails = new Set<string>();
  for (const row of rows) {
    const e: RowErrors = {};
    const username = row.username.trim();
    const email = row.email.trim();
    if (!row.first_name.trim()) e.first_name = "أدخل الاسم";
    if (!email) e.email = "أدخل البريد الإلكتروني";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "بريد إلكتروني غير صالح";
    else if (seenEmails.has(email.toLowerCase())) e.email = "مكرر في القائمة";
    seenEmails.add(email.toLowerCase());
    if (!row.phone_number) e.phone_number = "أدخل رقم الهاتف";
    else if (!isLocalPhone(row.phone_number)) e.phone_number = LOCAL_PHONE_HINT;
    if (!username) e.username = "أدخل اسم المستخدم";
    else if (!/^[\p{L}\p{M}\p{N}_.@+-]+$/u.test(username))
      e.username = "حروف وأرقام دون مسافات";
    else if (seen.has(username.toLowerCase())) e.username = "مكرر في القائمة";
    seen.add(username.toLowerCase());
    if (row.password.length < 8) e.password = "8 أحرف على الأقل";
    else if (/^\d+$/.test(row.password)) e.password = "أضف حروفًا إلى الأرقام";
    if (Object.keys(e).length) errors[row.key] = e;
  }
  return errors;
}

type Props = {
  classroom: ClassDashboard["classroom"];
  onClose: () => void;
};

/**
 * « إضافة تلاميذ » : l'enseignant crée les comptes de ses élèves dans sa classe.
 * Après la création, les identifiants restent affichés pour être distribués :
 * les mots de passe ne pourront plus être relus. À monter à l'ouverture.
 */
export default function AddStudentsDialog({ classroom, onClose }: Props) {
  const titleId = useId();
  const panelRef = useRef<HTMLFormElement>(null);
  const nextKey = useRef(1);
  const create = useCreateStudents(classroom);

  const [rows, setRows] = useState<Row[]>([emptyRow(0)]);
  const [errors, setErrors] = useState<Record<number, RowErrors>>({});
  const [formError, setFormError] = useState("");
  const [created, setCreated] = useState<NewStudent[] | null>(null);

  const pending = create.isPending;
  // Échap ne doit jamais faire perdre une saisie ni les identifiants créés.
  const canEscape = !pending && !created && rows.every(isEmpty);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector("input")?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  useEffect(() => {
    if (!canEscape) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canEscape, onClose]);

  const change = (key: number, field: keyof NewStudent, value: string) => {
    setRows((all) => all.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
    setErrors((all) => ({ ...all, [key]: { ...all[key], [field]: undefined } }));
    setFormError("");
  };

  const addRow = () => {
    const key = nextKey.current++;
    setRows((all) => [...all, emptyRow(key)]);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    // Les lignes laissées vides sont ignorées, sauf s'il n'y a rien d'autre.
    const filled = rows.filter((r) => !isEmpty(r));
    const sent = filled.length ? filled : rows.slice(0, 1);
    const found = validate(sent);
    setErrors(found);
    setFormError("");
    if (Object.keys(found).length) return;

    const students = sent.map((r) => ({
      first_name: r.first_name.trim(),
      last_name: r.last_name.trim(),
      email: r.email.trim(),
      phone_number: r.phone_number,
      username: r.username.trim(),
      password: r.password,
    }));
    create.mutate(students, {
      onSuccess: () => setCreated(students),
      onError: (error) => {
        const byRow = studentRowErrors(error);
        if (!byRow) {
          setFormError(apiErrorText(error));
          return;
        }
        setErrors(Object.fromEntries(sent.map((r, i) => [r.key, byRow[i] ?? {}])));
        setFormError("لم يُنشأ أي حساب. صحّح الحقول المشار إليها ثم أعد المحاولة.");
      },
    });
  };

  const copyAll = async () => {
    const text = (created ?? [])
      .map((s) => `${s.first_name} ${s.last_name}`.trim() + `\nاسم المستخدم: ${s.username}\nكلمة المرور: ${s.password}`)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      message.success("تم نسخ بيانات الدخول");
    } catch {
      message.error("تعذر النسخ. حدّد البيانات وانسخها يدويًا.");
    }
  };

  return (
    <div className="fatin-fade-in fixed inset-0 z-[80] grid place-items-end bg-[#0B2620]/55 sm:place-items-center sm:p-4">
      <form
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        dir="rtl"
        noValidate
        autoComplete="off"
        onSubmit={submit}
        className="fatin-pop-in flex max-h-[94vh] w-full max-w-[760px] flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]"
      >
        <header className="flex items-start gap-3.5 bg-[#0F5C47] px-5 py-5 text-white sm:px-6">
          <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl">
            <UserAddOutlined />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-xl font-extrabold leading-snug sm:text-2xl">
              إضافة تلاميذ
            </h2>
            <p className="mt-1 text-sm text-white/85">
              إلى القسم <bdi>{classroom.name}</bdi> · <bdi>{classroom.level_name}</bdi>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            aria-label="إغلاق"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/80 hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50"
          >
            <CloseOutlined />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto bg-[#F3F7F5] p-3 sm:p-5">
          {created ? (
            <Credentials students={created} />
          ) : (
            <>
              <ul className="space-y-3">
                {rows.map((row, index) => {
                  const field = (name: keyof NewStudent) => ({
                    id: `${titleId}-${row.key}-${name}`,
                    error: errors[row.key]?.[name],
                    value: row[name],
                    disabled: pending,
                    onChange: (value: string) => change(row.key, name, value),
                  });
                  return (
                    <li key={row.key} className="rounded-2xl bg-white p-4 ring-1 ring-[#E1ECE7]">
                      <div className="mb-3 flex min-h-8 items-center justify-between">
                        <b className="text-sm text-[#12302B]">التلميذ {index + 1}</b>
                        {rows.length > 1 && (
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => setRows((all) => all.filter((r) => r.key !== row.key))}
                            aria-label={`حذف التلميذ ${index + 1} من القائمة`}
                            className={`grid h-8 w-8 place-items-center rounded-lg text-[#B3392F] hover:bg-[#FDECEA] ${FOCUS}`}
                          >
                            <DeleteOutlined />
                          </button>
                        )}
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="الاسم" {...field("first_name")} />
                        <Field label="اللقب (اختياري)" {...field("last_name")} />
                        <Field label="البريد الإلكتروني" ltr inputMode="email" placeholder="" {...field("email")} />
                        <Field
                          label="رقم الهاتف"
                          ltr
                          inputMode="numeric"
                          placeholder={LOCAL_PHONE_EXAMPLE}
                          {...field("phone_number")}
                          onChange={(value) => change(row.key, "phone_number", normalizeLocalPhone(value))}
                        />
                        <Field label="اسم المستخدم" ltr {...field("username")} />
                        <Field
                          label="كلمة المرور"
                          ltr
                          {...field("password")}
                          action={
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => change(row.key, "password", generatePassword())}
                              className={`rounded text-xs font-bold text-[#0F5C47] hover:underline ${FOCUS}`}
                            >
                              توليد تلقائي
                            </button>
                          }
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={addRow}
                disabled={pending}
                className={`mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#9FCBB8] text-sm font-extrabold text-[#0F5C47] hover:bg-[#E3F4EC] ${FOCUS}`}
              >
                <PlusOutlined aria-hidden />
                تلميذ آخر
              </button>
            </>
          )}
        </div>

        <footer className="border-t border-[#E1ECE7] px-5 py-4 sm:px-6">
          {formError && (
            <p role="alert" className="mb-3 rounded-xl bg-[#FDECEA] px-3 py-2 text-sm text-[#B3392F]">
              {formError}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {created ? (
              <>
                <button type="button" onClick={copyAll} className={PRIMARY}>
                  <CopyOutlined aria-hidden />
                  نسخ بيانات الدخول
                </button>
                <button type="button" onClick={onClose} className={SECONDARY}>
                  تم
                </button>
              </>
            ) : (
              <>
                <button type="submit" disabled={pending} className={PRIMARY}>
                  {pending ? <LoadingOutlined aria-hidden /> : <UserAddOutlined aria-hidden />}
                  {pending ? "جارٍ الإنشاء…" : "إنشاء الحسابات"}
                </button>
                <button type="button" onClick={onClose} disabled={pending} className={SECONDARY}>
                  إلغاء
                </button>
              </>
            )}
          </div>
        </footer>
      </form>
    </div>
  );
}

const PRIMARY = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0F5C47] px-6 text-sm font-extrabold text-white hover:bg-[#0C4A39] disabled:opacity-60 ${FOCUS}`;
const SECONDARY = `inline-flex min-h-11 items-center justify-center rounded-xl px-5 text-sm font-extrabold text-[#4C6A63] hover:bg-[#F3F7F5] disabled:opacity-50 ${FOCUS}`;

function Field({
  id,
  label,
  value,
  onChange,
  error,
  ltr,
  inputMode,
  placeholder,
  disabled,
  action,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  ltr?: boolean;
  inputMode?: "email" | "numeric";
  placeholder?: string;
  disabled?: boolean;
  action?: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-bold text-[#12302B]">
          {label}
        </label>
        {action}
      </div>
      {/* type="text" même pour le mot de passe : l'enseignant doit le lire, et le
          navigateur ne doit pas y mettre ses propres identifiants. */}
      <input
        id={id}
        type="text"
        dir={ltr ? "ltr" : undefined}
        inputMode={inputMode}
        placeholder={placeholder}
        autoComplete="off"
        autoCapitalize={ltr ? "none" : undefined}
        spellCheck={false}
        maxLength={150}
        className={`fatin-field focus:!border-[#1B7F5C] ${error ? "!border-[#B3392F]" : ""}`}
        value={value}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs font-bold text-[#B3392F]">
          {error}
        </p>
      )}
    </div>
  );
}

function Credentials({ students }: { students: NewStudent[] }) {
  return (
    <>
      <div role="status" className="mb-3 flex gap-3 rounded-2xl bg-[#E3F4EC] p-4 text-[#12302B]">
        <CheckCircleFilled aria-hidden className="mt-1 text-xl text-[#1B7F5C]" />
        <div>
          <b>أُضيف إلى القسم: {arCount(students.length, AR_STUDENTS)}</b>
          <p className="mt-1 text-sm text-[#4C6A63]">
            انسخ بيانات الدخول الآن وسلّمها للتلاميذ. لن تظهر كلمات المرور بعد إغلاق هذه النافذة.
          </p>
        </div>
      </div>
      <ul className="space-y-2">
        {students.map((s) => (
          <li key={s.username} className="grid gap-x-4 gap-y-1 rounded-2xl bg-white px-4 py-3 ring-1 ring-[#E1ECE7] sm:grid-cols-3">
            <bdi className="break-words font-bold text-[#12302B]">{`${s.first_name} ${s.last_name}`.trim()}</bdi>
            <Credential label="اسم المستخدم" value={s.username} />
            <Credential label="كلمة المرور" value={s.password} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Credential({ label, value }: { label: string; value: string }) {
  return (
    <span className="min-w-0 text-sm text-[#4C6A63]">
      {label}: <bdi dir="ltr" className="select-all break-all font-bold text-[#12302B]">{value}</bdi>
    </span>
  );
}
