import { useState } from "react";
import { Link } from "react-router-dom";
import { Input, Modal } from "antd";
import { useTeacherAlerts, useUpdateAlert } from "../../Services/Fatin/useTeacherContent";
import type { AlertCode, TeacherAlert } from "../../Services/Fatin/types";
import { useFatinChrome } from "../../ui/FatinChrome";
import { formatDate } from "../../ui/fatinDashboardUi";
import { EmptyNote, Loading } from "../Student/fatinStudentUi";
import { Pill } from "./Content/contentUi";

type Filter = "open" | "closed" | "all";

// Spécification « دور المعلم في فطين », 5.2 : ce que le moteur ne peut pas
// régler seul est remonté à l'enseignant.
const CODE_TEXT: Record<AlertCode, { title: string; hint: string }> = {
  NO_PREREQ: {
    title: "استنفد التمارين دون إتقان",
    hint: "أنهى كل تمارين المهارة ولا يوجد مكتسب قبلي يرجع إليه. يحتاج شرحًا منك.",
  },
  PREREQ_CHAIN: {
    title: "سلسلة رجوع طويلة إلى المكتسبات القبلية",
    hint: "رجع عدة مرات متتالية إلى مكتسبات قبلية؛ أوقف المحرك الرجوع وينتظر تدخلك.",
  },
  BEHIND_CLASS: { title: "متأخر عن القسم", hint: "" },
  LESSON_BLOCKED: { title: "درس مغلق", hint: "" },
  PLACEMENT_DONE: { title: "أنهى اختبار التموضع", hint: "" },
};

export default function FatinTeacherAlerts() {
  const [filter, setFilter] = useState<Filter>("open");
  const { data = [], isLoading, isError } = useTeacherAlerts(filter);
  const update = useUpdateAlert();
  const [closing, setClosing] = useState<TeacherAlert | null>(null);
  const [note, setNote] = useState("");
  useFatinChrome({ subtitle: filter === "open" ? `${data.length} تنبيهات مفتوحة` : "التنبيهات" });

  const close = () => {
    if (!closing) return;
    update.mutate({ id: closing.id, status: "closed", note: note.trim() }, { onSuccess: () => setClosing(null) });
  };

  return (
    <div className="px-3 pb-8 sm:px-4 md:px-7" dir="rtl">
      <div className="mb-3 flex flex-wrap gap-2">
        <Pill active={filter === "open"} onClick={() => setFilter("open")}>مفتوحة</Pill>
        <Pill active={filter === "closed"} onClick={() => setFilter("closed")}>مغلقة</Pill>
        <Pill active={filter === "all"} onClick={() => setFilter("all")}>الكل</Pill>
      </div>

      {isLoading && <Loading />}
      {isError && <EmptyNote>تعذر تحميل التنبيهات.</EmptyNote>}
      {!isLoading && !isError && data.length === 0 && (
        <EmptyNote>{filter === "open" ? "لا توجد تنبيهات مفتوحة. المحرك يتكفل بالباقي." : "لا توجد تنبيهات في هذا العرض."}</EmptyNote>
      )}

      <ul className="space-y-2">
        {data.map((alert) => {
          const text = CODE_TEXT[alert.code] ?? { title: alert.code_label, hint: "" };
          const chain = alert.data?.chain ?? [];
          return (
            <li key={alert.id} className="fatin-panel">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${alert.status === "open" ? "bg-[#FDECEA] text-[#B3392F]" : "bg-[#E7F2ED] text-[#4C6A63]"}`}
                  >
                    {alert.status === "open" ? "مفتوح" : "مغلق"}
                  </span>
                  <h3 className="mt-1 font-extrabold text-[#12302B]">{text.title}</h3>
                  <p className="text-sm text-[#12302B]">
                    <Link to={`/students?student=${alert.student}`} className="font-bold text-[#0F5C47] underline">
                      {alert.student_name}
                    </Link>
                    {alert.skill_name && <> · المهارة: <b>{alert.skill_name}</b></>}
                  </p>
                  {text.hint && <p className="mt-1 text-xs text-[#4C6A63]">{text.hint}</p>}
                  {chain.length > 0 && (
                    <p className="mt-1 text-xs text-[#8A5A00]">السلسلة: {chain.map((item) => item.name).join(" ← ")}</p>
                  )}
                  {typeof alert.data?.mastery === "number" && (
                    <p className="mt-1 text-xs text-[#4C6A63]">الإتقان: {Math.round(alert.data.mastery * 100)}٪</p>
                  )}
                  {alert.note && <p className="mt-1 text-xs text-[#4C6A63]">ملاحظتك: «{alert.note}»</p>}
                  <p className="mt-1 text-xs text-[#8CA39C]">
                    {formatDate(alert.created_at)}
                    {alert.closed_at ? ` · أُغلق ${formatDate(alert.closed_at)}` : ""}
                  </p>
                </div>
                {alert.status === "open" ? (
                  <button
                    type="button"
                    onClick={() => (setClosing(alert), setNote(""))}
                    className="rounded-full bg-[#0F5C47] px-4 py-1.5 text-sm font-bold text-white"
                  >
                    تمت المعالجة
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={update.isPending}
                    onClick={() => update.mutate({ id: alert.id, status: "open" })}
                    className="rounded-full border border-[#DCE8E3] px-4 py-1.5 text-sm font-bold text-[#4C6A63]"
                  >
                    إعادة الفتح
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <Modal
        open={!!closing}
        title="إغلاق التنبيه"
        okText="إغلاق"
        cancelText="إلغاء"
        confirmLoading={update.isPending}
        onOk={close}
        onCancel={() => setClosing(null)}
      >
        <div dir="rtl" className="space-y-2">
          <p>
            {closing && (CODE_TEXT[closing.code]?.title ?? closing.code_label)} · <b>{closing?.student_name}</b>
          </p>
          <Input.TextArea
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="ماذا فعلت؟ (اختياري) مثال: شرحت له القاعدة في القسم"
            maxLength={500}
          />
        </div>
      </Modal>
    </div>
  );
}
