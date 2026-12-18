import { useState } from "react";
import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import {
  REJECT_REASON_MIN_CHARS,
  useCertificationHistory,
  useCertifySkill,
} from "../../../Services/Fatin/useTeacherContent";
import type { StudentFileSkill } from "../../../Services/Fatin/types";
import FatinModal from "../../../ui/FatinModal";
import { formatDate } from "../../../ui/fatinDashboardUi";
import { CertChip, FOCUS } from "./studentFileUi";

/** Attestation (spéc. 3.5) : « تأكيد » en un clic, « رفض » avec une raison obligatoire. */
export default function CertificationPanel({
  skill,
  studentId,
}: {
  skill: StudentFileSkill;
  studentId: number;
}) {
  const cert = skill.teacher_confirmation;
  const certify = useCertifySkill(studentId);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const length = reason.trim().length;
  const tooShort = length < REJECT_REASON_MIN_CHARS;

  const submitReject = () => {
    if (tooShort) return;
    certify.mutate(
      { skillId: skill.id, value: "rejected", reason: reason.trim() },
      { onSuccess: () => setRejecting(false) },
    );
  };

  const prompt =
    cert.value === "confirmed"
      ? "أكدت أن التلميذ أتقن هذه المهارة."
      : cert.value === "rejected"
        ? "ترى أن التلميذ لم يتقن هذه المهارة فعلاً."
        : skill.status === "mastered"
          ? "هل ترى أن التلميذ أتقن هذه المهارة فعلاً؟"
          : cert.can_reject
            ? "يمكنك التأكيد بعد أن يتقن التلميذ المهارة."
            : "يمكنك إبداء رأيك بعد أن يعمل التلميذ على المهارة.";

  return (
    <section className="rounded-2xl bg-white p-5 ring-1 ring-[#E1ECE7]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h4 className="font-extrabold text-[#12302B]">شهادة المعلم</h4>
        <CertChip value={cert.value} />
      </div>
      <p className="leading-relaxed text-[#12302B]">{prompt}</p>
      {cert.stale && (
        <p className="mt-2 text-sm text-[#8A5A00]">
          تغيّرت حالة المهارة بعد هذه الشهادة. راجعها من جديد.
        </p>
      )}

      {(cert.can_confirm || cert.can_reject) && (
        <div className="mt-4 flex flex-wrap gap-2.5">
          {cert.can_confirm && (
            <button
              type="button"
              disabled={certify.isPending}
              onClick={() =>
                certify.mutate({ skillId: skill.id, value: "confirmed" })
              }
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0F5C47] px-5 text-sm font-bold text-white hover:bg-[#0B4A39] disabled:opacity-50 ${FOCUS}`}
            >
              <CheckOutlined aria-hidden />
              تأكيد الإتقان
            </button>
          )}
          {cert.can_reject && (
            <button
              type="button"
              disabled={certify.isPending}
              onClick={() => {
                setReason("");
                setRejecting(true);
              }}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#C4564A] px-5 text-sm font-bold text-[#B3392F] hover:bg-[#FDECEA] disabled:opacity-50 ${FOCUS}`}
            >
              <CloseOutlined aria-hidden />
              رفض الإتقان
            </button>
          )}
        </div>
      )}

      {cert.history_count > 0 && (
        <History studentId={studentId} skillId={skill.id} />
      )}

      <FatinModal
        open={rejecting}
        title="رفض الإتقان"
        subtitle={skill.name}
        okText="تسجيل الرفض"
        loading={certify.isPending}
        disableOk={tooShort}
        onOk={submitReject}
        onClose={() => setRejecting(false)}
      >
        <label
          htmlFor={`reject-${skill.id}`}
          className="mb-1.5 block text-sm font-bold text-[#12302B]"
        >
          السبب
        </label>
        <textarea
          id={`reject-${skill.id}`}
          className="fatin-field min-h-28 w-full resize-y py-2"
          placeholder="مثال: يجيب بسرعة دون أن يعدّ، يحتاج إلى تدريب في البيت."
          value={reason}
          autoFocus
          onChange={(event) => setReason(event.target.value)}
        />
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="rounded-lg bg-[#FFF4D6] px-2 py-1 font-bold text-[#8A5A00]">
            هذا السبب سيراه الولي كما تكتبه.
          </span>
          <span
            className={`tabular-nums ${tooShort ? "text-[#B3392F]" : "text-[#1B7F5C]"}`}
          >
            {length} / {REJECT_REASON_MIN_CHARS} على الأقل
          </span>
        </div>
        <p className="mt-3 text-xs text-[#4C6A63]">
          الرفض لا يغيّر حالة المهارة ولا مسار التلميذ. يُحفظ مع تاريخه، ويمكن
          تغييره لاحقاً.
        </p>
      </FatinModal>
    </section>
  );
}

function History({
  studentId,
  skillId,
}: {
  studentId: number;
  skillId: number;
}) {
  const { data: history = [] } = useCertificationHistory(studentId, skillId);
  if (history.length === 0) return null;
  return (
    <div className="mt-5 border-t border-[#E7F2ED] pt-4">
      <h5 className="mb-2.5 text-sm font-bold text-[#4C6A63]">سجل الشهادة</h5>
      <ol className="space-y-3 text-sm">
        {history.map((entry, index) => (
          <li key={`${entry.at}-${index}`}>
            <span className="flex flex-wrap items-center gap-2 text-[#4C6A63]">
              <CertChip value={entry.value} />
              <span>{entry.by?.name ?? "معلم غير معروف"}</span>
              <span>{formatDate(entry.at)}</span>
            </span>
            {entry.reason && (
              <p className="mt-1 leading-relaxed text-[#12302B]">
                «{entry.reason}»
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
