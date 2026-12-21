/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  /** Début de la semaine 1 du programme (YYYY-MM-DD), voir src/utils/schoolCalendar.ts. */
  readonly VITE_SCHOOL_YEAR_START?: string;
}
