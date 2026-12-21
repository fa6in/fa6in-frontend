/**
 * Nombre + nom accordé selon les règles arabes : singulier, duel, pluriel
 * (3–10), singulier accusatif (11+).
 *   arCount(1, ["قسم", "قسمان", "أقسام", "قسمًا"]) → « قسم واحد »
 *   arCount(2, …) → « قسمان » ; arCount(7, …) → « 7 أقسام » ; arCount(12, …) → « 12 قسمًا »
 * `zero` remplace la forme pour 0 quand il est fourni (« لا تنبيهات »).
 */
export function arCount(
  n: number,
  [one, two, few, many]: [string, string, string, string],
  zero?: string,
) {
  if (n === 0 && zero) return zero;
  if (n === 1) return `${one} واحد`;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}

export const AR_STUDENTS: [string, string, string, string] = ["تلميذ", "تلميذان", "تلاميذ", "تلميذًا"];
export const AR_CLASSES: [string, string, string, string] = ["قسم", "قسمان", "أقسام", "قسمًا"];
export const AR_ALERTS: [string, string, string, string] = ["تنبيه", "تنبيهان", "تنبيهات", "تنبيهًا"];
export const AR_WEEKS: [string, string, string, string] = ["أسبوع", "أسبوعان", "أسابيع", "أسبوعًا"];

/** « تنبيه واحد ينتظر المعالجة » · « تنبيهان ينتظران المعالجة » · « 3 تنبيهات تنتظر المعالجة » · « 12 تنبيهًا ينتظر المعالجة ». */
export function openAlertsText(n: number) {
  if (n === 0) return "لا تنبيهات تنتظر المعالجة";
  if (n === 1) return "تنبيه واحد ينتظر المعالجة";
  if (n === 2) return "تنبيهان ينتظران المعالجة";
  if (n >= 3 && n <= 10) return `${n} تنبيهات تنتظر المعالجة`;
  return `${n} تنبيهًا ينتظر المعالجة`;
}
