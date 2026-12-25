import axios from "axios";

const KNOWN: [RegExp, string][] = [
  [/too common/i, "كلمة المرور شائعة جداً."],
  [/entirely numeric/i, "كلمة المرور لا يجب أن تكون أرقاماً فقط."],
  [/too short|at least/i, "كلمة المرور قصيرة جداً."],
  [/similar/i, "كلمة المرور قريبة من اسم المستخدم أو البريد."],
  [/already exists|existe déjà|must be unique|unique set/i, "هذا الرمز أو الاسم مستخدم من قبل."],
  [/cycle/i, "هذا المتطلب يُنشئ دورة في المتطلبات."],
  [/au moins une leçon publiée/i, "انشر درسًا واحدًا على الأقل قبل نشر الوحدة."],
  [/autre niveau que la matière/i, "أحد الأقسام المختارة ليس من مستوى المادة."],
  [/n'enseignez pas dans cette classe/i, "يمكنك اختيار أقسامك فقط."],
  [/relation inverse existe/i, "المهارتان مرتبطتان بالفعل في الاتجاه المعاكس."],
  [/déjà une classe avec ce nom/i, "لديك قسم بهذا الاسم في المستوى نفسه."],
  [/partie des niveaux que vous enseignez/i, "هذا المستوى ليس من المستويات التي تدرّسها."],
  [/niveau d'une classe qui a des élèves/i, "لا يمكن تغيير مستوى قسم فيه تلاميذ."],
  [/classe a encore des élèves/i, "في القسم تلاميذ. انقلهم أو أزلهم قبل حذفه."],
  [/Goal de type/i, "هذا الدرس يحتوي بالفعل على هدف من هذا النوع."],
];

function collect(data: unknown): string[] {
  if (typeof data === "string") return [data];
  if (Array.isArray(data)) return data.flatMap(collect);
  if (data && typeof data === "object") return Object.values(data).flatMap(collect);
  return [];
}

/** Traduit une ligne d'erreur du Backend quand elle est connue. */
export const knownErrorText = (line: string) =>
  KNOWN.find(([pattern]) => pattern.test(line))?.[1] ?? line;

/** Message lisible (en arabe quand il est connu) à partir d'une erreur DRF. */
export function apiErrorText(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return "تعذر الاتصال بالخادم.";
    const data = error.response.data as { detail?: string } | undefined;
    const lines = data?.detail ? [data.detail] : collect(data);
    if (lines.length) {
      return lines
        .map(knownErrorText)
        .filter((line, index, all) => all.indexOf(line) === index)
        .join(" ");
    }
    return `خطأ ${error.response.status}`;
  }
  return "حدث خطأ غير متوقع.";
}
