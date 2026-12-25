import { useState } from "react";
import { message } from "antd";
import { FiDownload, FiUploadCloud } from "react-icons/fi";
import {
  curriculumErrorText,
  importText,
  useCurriculumImport,
  useCurriculumTemplate,
  type ImportResult,
} from "../../../Services/Fatin/useCurriculum";
import FatinModal from "../../../ui/FatinModal";

const PARTS = [["stages", "المراحل"], ["levels", "السنوات"], ["subjects", "المواد"]] as const;

const DOWNLOAD =
  "inline-flex min-h-10 items-center gap-2 rounded-full border border-[#0F5C47] px-4 font-bold text-[#0F5C47] hover:bg-[#E3F4EC] disabled:opacity-60";

/**
 * Import Excel des étapes, années et matières : le fichier est d'abord
 * vérifié (aperçu, rien n'est écrit), puis importé sur confirmation.
 */
export default function ImportCurriculumDialog({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [error, setError] = useState("");
  const template = useCurriculumTemplate();
  const run = useCurriculumImport();

  const send = (target: File, dryRun: boolean) => {
    setError("");
    run.mutate(
      { file: target, dryRun },
      {
        onSuccess: (result) => {
          if (result.ok && !result.dry_run) {
            message.success("تم استيراد المنهج");
            onClose();
          } else setPreview(result);
        },
        onError: (e) => setError(importText(curriculumErrorText(e))),
      },
    );
  };

  const pick = (next: File | undefined) => {
    if (!next) return;
    setFile(next);
    setPreview(null);
    send(next, true);
  };

  const changes = preview ? PARTS.reduce((n, [key]) => n + preview[key].created + preview[key].updated, 0) : 0;

  return (
    <FatinModal
      open
      wide
      title="استيراد المنهج من Excel"
      subtitle="المراحل والسنوات والمواد دفعة واحدة"
      okText="استيراد"
      disableOk={!preview?.ok || changes === 0}
      loading={run.isPending}
      onClose={() => !run.isPending && onClose()}
      onOk={() => file && send(file, false)}
    >
      <div className="space-y-4 text-sm leading-relaxed text-[#4C6A63]">
        <p>نزّل النموذج الفارغ لإضافة عناصر جديدة، أو المنهج الحالي لتعديله، ثم ارفع الملف. الاستيراد يضيف ويعدّل فقط، ولا يحذف شيئًا.</p>
        <div className="flex flex-wrap gap-2">
          {/* Fichier statique : le Backend ne fournit que le programme actuel. */}
          <a href="/curriculum-template.xlsx" download="curriculum-template.xlsx" className={DOWNLOAD}>
            <FiDownload aria-hidden /> تنزيل النموذج الفارغ
          </a>
          <button
            type="button"
            disabled={template.isPending}
            onClick={() => template.mutate()}
            className={DOWNLOAD}
          >
            <FiDownload aria-hidden /> {template.isPending ? "جارٍ التنزيل…" : "تنزيل المنهج الحالي"}
          </button>
        </div>

        <label className="flex min-h-20 cursor-pointer items-center justify-center gap-3 rounded-2xl border border-dashed border-[#9FCBB8] bg-[#F7FAF8] px-4 py-4 text-center font-bold text-[#0F5C47] hover:bg-[#E3F4EC] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#0F5C47]">
          <FiUploadCloud aria-hidden className="shrink-0 text-xl" />
          <span className="min-w-0 break-words">{file ? <>{file.name} <span className="font-normal">(تغيير الملف)</span></> : "اختر ملف Excel (.xlsx)"}</span>
          <input
            type="file"
            accept=".xlsx,.xlsm"
            className="sr-only"
            disabled={run.isPending}
            onChange={(event) => {
              pick(event.target.files?.[0]);
              event.target.value = ""; // permet de rechoisir le même fichier après correction
            }}
          />
        </label>

        {run.isPending && <p role="status">{preview ? "جارٍ الاستيراد…" : "جارٍ فحص الملف…"}</p>}
        {error && <p role="alert" className="rounded-xl bg-[#FDECEA] px-3 py-2 text-[#B3392F]">{error}</p>}
        {preview && !preview.ok && <Problems errors={preview.errors} />}
        {preview?.ok && <Preview result={preview} changes={changes} />}
      </div>
    </FatinModal>
  );
}

function Problems({ errors }: { errors: ImportResult["errors"] }) {
  return (
    <div role="alert">
      <p className="mb-2 font-bold text-[#B3392F]">لم يُستورد شيء. صحّح هذه الأخطاء ({errors.length}) في الملف ثم أعد رفعه:</p>
      <ul className="max-h-60 divide-y divide-[#F6D5D1] overflow-y-auto rounded-xl bg-[#FDECEA] px-4 text-[#7A241C]">
        {errors.map((e, index) => (
          <li key={index} className="py-2">
            <b>{e.sheet}، السطر {e.row}:</b> {importText(e.message)}{" "}
            {e.field && <bdi dir="ltr" className="text-xs">({e.field})</bdi>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Preview({ result, changes }: { result: ImportResult; changes: number }) {
  if (changes === 0)
    return <p role="status" className="rounded-xl bg-[#E3F4EC] px-4 py-3 text-[#0F5C47]">لا جديد في الملف: إما أنه فارغ أو مطابق للمنهج الحالي.</p>;
  return (
    <div>
      <p role="status" className="mb-2 font-bold text-[#12302B]">الملف سليم. راجع التغييرات ثم اضغط «استيراد»:</p>
      <table className="w-full text-start text-[#12302B]">
        <thead className="text-[#4C6A63]">
          <tr>
            <th className="py-1 text-start font-normal" />
            <th className="py-1 text-start font-normal">جديدة</th>
            <th className="py-1 text-start font-normal">معدّلة</th>
            <th className="py-1 text-start font-normal">دون تغيير</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {PARTS.map(([key, label]) => (
            <tr key={key} className="border-t border-[#E7F2ED]">
              <th className="py-2 text-start">{label}</th>
              <td>{result[key].created}</td>
              <td>{result[key].updated}</td>
              <td>{result[key].unchanged}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-3 max-h-48 divide-y divide-[#E7F2ED] overflow-y-auto rounded-xl bg-[#F7FAF8] px-4">
        {PARTS.flatMap(([key]) =>
          result[key].rows
            .filter((row) => row.action !== "unchanged")
            .map((row) => (
              <li key={`${key}-${row.row}`} className="flex items-center justify-between gap-3 py-2 text-[#12302B]">
                <span>
                  {row.name} <bdi dir="ltr" className="text-xs text-[#4C6A63]">{row.code || row.level_code}</bdi>
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${row.action === "created" ? "bg-[#E3F4EC] text-[#0F5C47]" : "bg-[#FFF4D6] text-[#8A5A00]"}`}>
                  {row.action === "created" ? "جديدة" : "معدّلة"}
                </span>
              </li>
            )),
        )}
      </ul>
    </div>
  );
}
