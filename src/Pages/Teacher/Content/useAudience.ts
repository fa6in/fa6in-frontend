import { useMemo, useState } from "react";
import AuthService from "../../../Auth-service/AuthService";
import type { CUnit } from "../../../Services/Fatin/types";
import { useTeacherClassrooms } from "../../../Services/Fatin/useTeacherClasses";

/** Destinataires d'une unité : tous les élèves du niveau, ou certaines classes. */
export type Audience = { all: boolean; ids: number[] };

export const audienceIds = (audience: Audience) => (audience.all ? [] : audience.ids);

/**
 * Raison d'interdire à un enseignant de publier l'unité : elle atteindrait des
 * élèves qui ne sont pas les siens. null = publication permise.
 */
export function usePublishGuard() {
  const isTeacher = AuthService.getRole() === "teacher";
  const { data } = useTeacherClassrooms();
  return (unit?: CUnit | null): string | null => {
    if (!isTeacher || !unit || unit.is_published) return null;
    if (!unit.classrooms?.length) return "اختر أقسام الوحدة أولًا من خطوة «الوحدة»، ثم انشرها.";
    if (!data) return "جارٍ التحقق من أقسامك…";
    return unit.classrooms.every((id) => data.some((item) => item.id === id))
      ? null
      : "هذه الوحدة مخصصة لأقسام ليست من أقسامك النشطة، فلا يمكنك نشرها.";
  };
}

/**
 * `saved` = destinataires déjà enregistrés (unité existante, même niveau).
 * L'enseignant ne vise que ses propres classes (toutes par défaut) ; seul
 * l'administrateur peut viser tout le niveau.
 */
export function useAudience(levelId?: number, saved?: Audience) {
  const isTeacher = AuthService.getRole() === "teacher";
  const { data, isLoading, isError, refetch } = useTeacherClassrooms();
  const classes = useMemo(() => (data ?? []).filter((item) => item.level === levelId), [data, levelId]);
  // Le choix vaut pour un niveau : changer de matière dans le même niveau le garde.
  const [choice, setChoice] = useState<{ level: number; value: Audience } | null>(null);
  const touched = choice !== null && choice.level === levelId;

  const fallback: Audience =
    saved ?? (isTeacher ? { all: false, ids: classes.map((item) => item.id) } : { all: true, ids: [] });
  const audience = touched ? choice.value : fallback;
  // À envoyer : nouvelle unité, choix modifié, ou niveau changé.
  const changed = touched || !saved;

  return {
    isTeacher,
    noClasses: data?.length === 0,
    classes,
    audience,
    changed,
    isLoading,
    isError,
    refetch,
    ready: !changed || (!isLoading && !isError && (audience.all || audience.ids.length > 0)),
    setAudience: (value: Audience) => levelId && setChoice({ level: levelId, value }),
  };
}

export type AudienceState = ReturnType<typeof useAudience>;
