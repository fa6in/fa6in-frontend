/**
 * Semaine courante du programme selon le calendrier scolaire.
 *
 * TEMPORAIRE : le Backend calcule la même valeur (AcademicYear.current_week())
 * mais ne l'expose dans aucune API. En attendant, la date de début de la
 * semaine 1 est lue dans VITE_SCHOOL_YEAR_START (YYYY-MM-DD) et doit rester
 * identique à l'AcademicYear « courante » du Backend.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Date de début (minuit local) lue dans l'environnement, ou null si absente / invalide. */
export function schoolYearStart(): Date | null {
  const raw = (import.meta.env.VITE_SCHOOL_YEAR_START as string | undefined)?.trim();
  const match = raw?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = new Date(y, m - 1, d);
  // Rejette les dates impossibles (ex. 2026-02-31).
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

/** Même formule que le Backend : max(0, jours // 7 + 1). null si le calendrier n'est pas configuré. */
export function currentProgrammeWeek(today: Date = new Date()): number | null {
  const start = schoolYearStart();
  if (!start) return null;
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // Math.round absorbe le décalage d'une heure des changements d'heure.
  const days = Math.round((day.getTime() - start.getTime()) / DAY_MS);
  return Math.max(0, Math.floor(days / 7) + 1);
}
