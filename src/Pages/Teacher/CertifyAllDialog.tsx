import { useEffect, useId, useRef } from "react";
import {
  CheckCircleFilled,
  CheckCircleOutlined,
  CloseOutlined,
  InfoCircleOutlined,
  LoadingOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import type { ClassUnit } from "../../Services/Fatin/useTeacherClasses";

/** « مهارة واحدة » · « مهارتان » · « 3 مهارات » · « 12 مهارةً » (مؤنث). */
function skillsText(n: number) {
  if (n === 1) return "مهارة واحدة";
  if (n === 2) return "مهارتان";
  if (n >= 3 && n <= 10) return `${n} مهارات`;
  return `${n} مهارةً`;
}

type Props = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  confirming: boolean;
  units: ClassUnit[] | undefined;
  unitsLoading: boolean;
  unitId: number | null;
  onUnitChange: (unitId: number | null) => void;
  pendingLoading: boolean;
  total: number;
  concerned: { studentId: number; name: string; count: number }[];
};

/**
 * Fenêtre « تأكيد المهارات المتقنة » : choisir le périmètre (toute la classe ou
 * une unité), voir l'aperçu (skills et élèves concernés), puis confirmer.
 */
export default function CertifyAllDialog({
  open,
  onClose,
  onConfirm,
  confirming,
  units,
  unitsLoading,
  unitId,
  onUnitChange,
  pendingLoading,
  total,
  concerned,
}: Props) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !confirming) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open, confirming, onClose]);

  if (!open) return null;

  const scopes: { id: number | null; label: string; hint?: string }[] = [
    { id: null, label: "كل وحدات القسم" },
    ...(units ?? []).map((unit) => ({
      id: unit.id,
      label: unit.title,
      hint: `الوحدة ${unit.code}`,
    })),
  ];
  const ready = !pendingLoading && total > 0;
  const sorted = [...concerned].sort((a, b) => b.count - a.count);

  return (
    <div
      className="fatin-fade-in fixed inset-0 z-[80] grid place-items-end bg-[#0B2620]/55 backdrop-blur-[3px] sm:place-items-center sm:p-4"
      onClick={() => !confirming && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        dir="rtl"
        onClick={(event) => event.stopPropagation()}
        className="fatin-pop-in flex max-h-[94vh] w-full max-w-[600px] flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_24px_60px_-12px_rgba(11,38,32,0.45)] outline-none sm:rounded-[28px]"
      >
        {/* En-tête, dans l'esprit de l'en-tête vert de la page */}
        <header className="relative overflow-hidden bg-[#0F5C47] px-5 pb-5 pt-5 text-white sm:px-6">
          <span
            aria-hidden
            className="pointer-events-none absolute -left-10 -top-12 h-40 w-40 rounded-full bg-white/[0.06]"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-16 left-20 h-32 w-32 rounded-full bg-white/[0.04]"
          />
          <div className="relative flex items-start gap-3.5">
            <span
              aria-hidden
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl"
            >
              <SafetyCertificateOutlined />
            </span>
            <div className="min-w-0 flex-1">
              <h2
                id={titleId}
                className="text-xl font-extrabold leading-snug sm:text-2xl"
              >
                تأكيد المهارات المتقنة
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-white/80">
                تشهد بأن التلاميذ أتقنوا فعلاً ما أتقنوه حسب النظام، فيرى الولي:
                «أكّد المعلم الإتقان».
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={confirming}
              aria-label="إغلاق"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50"
            >
              <CloseOutlined />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {/* 1. Périmètre */}
          <fieldset>
            <legend className="mb-2.5 flex items-center gap-2 text-sm font-extrabold text-[#12302B]">
              <Step n={1} />
              ماذا تريد أن تؤكد؟
            </legend>
            {unitsLoading ? (
              <div className="flex flex-wrap gap-2">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-10 w-32 animate-pulse rounded-xl bg-[#EEF4F1]"
                  />
                ))}
              </div>
            ) : (
              <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto p-0.5">
                {scopes.map((scope) => {
                  const active = scope.id === unitId;
                  return (
                    <label
                      key={scope.id ?? "all"}
                      className={`group relative inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-sm transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#0F5C47] ${
                        active
                          ? "border-[#0F5C47] bg-[#0F5C47] text-white shadow-sm"
                          : "border-[#DCE8E3] bg-[#F7FAF8] text-[#12302B] hover:border-[#9FCBB8] hover:bg-[#EEF7F2]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="certify-scope"
                        className="sr-only"
                        checked={active}
                        disabled={confirming}
                        onChange={() => onUnitChange(scope.id)}
                      />
                      {active && (
                        <CheckCircleFilled aria-hidden className="text-xs" />
                      )}
                      {scope.hint && (
                        <span
                          className={`text-xs font-bold ${active ? "text-white/75" : "text-[#4C6A63]"}`}
                        >
                          {scope.hint} ·
                        </span>
                      )}
                      <span className="font-bold">{scope.label}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>

          {/* 2. Aperçu */}
          <section className="mt-6" aria-live="polite">
            <h3 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold text-[#12302B]">
              <Step n={2} />
              ما الذي سيُؤكَّد؟
            </h3>

            {pendingLoading ? (
              <div className="rounded-2xl border border-[#E6EFEB] p-4">
                <div className="grid grid-cols-2 gap-3">
                  {[0, 1].map((i) => (
                    <span
                      key={i}
                      className="h-[74px] animate-pulse rounded-xl bg-[#EEF4F1]"
                    />
                  ))}
                </div>
                <p className="mt-3 flex items-center gap-2 text-sm text-[#4C6A63]">
                  <LoadingOutlined aria-hidden />
                  جارٍ البحث عن المهارات التي تنتظر تأكيدك…
                </p>
              </div>
            ) : total === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#CFE3DA] bg-[#F7FAF8] px-4 py-7 text-center">
                <span
                  aria-hidden
                  className="grid h-12 w-12 place-items-center rounded-full bg-[#E3F4EC] text-2xl text-[#0F5C47]"
                >
                  <CheckCircleOutlined />
                </span>
                <p className="mt-3 font-extrabold text-[#12302B]">
                  لا شيء ينتظر تأكيدك
                </p>
                <p className="mt-1 text-sm text-[#4C6A63]">
                  كل المهارات المتقنة في هذا النطاق مؤكدة أو مرفوضة من قبل.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#D5E9DF]">
                <div className="grid grid-cols-2 divide-x divide-x-reverse divide-[#D5E9DF] bg-[#EEF7F2]">
                  <Stat value={total} label="مهارة متقنة" />
                  <Stat value={sorted.length} label="تلميذ معني" />
                </div>
                <ul className="max-h-56 divide-y divide-[#EEF2F0] overflow-y-auto">
                  {sorted.map((s) => (
                    <li
                      key={s.studentId}
                      className="flex items-center gap-3 px-4 py-2.5"
                    >
                      <span
                        aria-hidden
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#E3F4EC] text-sm font-extrabold text-[#0F5C47]"
                      >
                        {s.name.slice(0, 1)}
                      </span>
                      <bdi className="min-w-0 flex-1 truncate text-sm font-bold text-[#12302B]">
                        {s.name}
                      </bdi>
                      <span className="shrink-0 rounded-full bg-[#F3F7F5] px-2.5 py-0.5 text-xs font-bold text-[#0F5C47]">
                        {skillsText(s.count)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <div className="mt-5 flex gap-2.5 rounded-xl bg-[#F7FAF8] px-3.5 py-3 text-xs leading-relaxed text-[#4C6A63]">
            <InfoCircleOutlined aria-hidden className="mt-0.5 text-[#0F5C47]" />
            <p>
              ما أكدته أو رفضته من قبل لا يتغير. التأكيد لا يغيّر حالة المهارات
              ولا مسار التلاميذ، ويمكنك رفض أي مهارة لاحقاً من ملف التلميذ.
            </p>
          </div>
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-[#EEF2F0] bg-white px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <button
            type="button"
            disabled={!ready || confirming}
            onClick={onConfirm}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0F5C47] px-6 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#0C4A39] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C47] disabled:cursor-not-allowed disabled:bg-[#9DB9AF] disabled:shadow-none"
          >
            {confirming ? (
              <LoadingOutlined aria-hidden />
            ) : (
              <CheckCircleOutlined aria-hidden />
            )}
            {confirming
              ? "جارٍ التأكيد…"
              : ready
                ? `تأكيد ${skillsText(total)}`
                : "تأكيد"}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={confirming}
            className="inline-flex min-h-11 items-center justify-center rounded-xl px-5 text-sm font-extrabold text-[#4C6A63] transition hover:bg-[#F3F7F5] hover:text-[#12302B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C47] disabled:opacity-50"
          >
            إلغاء
          </button>
        </footer>
      </div>
    </div>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span
      aria-hidden
      className="grid h-6 w-6 place-items-center rounded-full bg-[#E3F4EC] text-xs font-extrabold tabular-nums text-[#0F5C47]"
    >
      {n}
    </span>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="px-4 py-3.5 text-center">
      <b className="block text-3xl font-extrabold leading-none tabular-nums text-[#0F5C47]">
        {value}
      </b>
      <span className="mt-1.5 block text-xs font-bold text-[#4C6A63]">
        {label}
      </span>
    </div>
  );
}
