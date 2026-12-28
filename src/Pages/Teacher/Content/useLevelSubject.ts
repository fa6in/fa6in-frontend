import { useMemo, useState } from "react";
import AuthService from "../../../Auth-service/AuthService";
import { useGetMatiere } from "../../../Services/Admin/Matieres/useGetMatiere";
import { getMatiereLevelId, getMatiereLevelName } from "../../../Services/Admin/Matieres/typeMatiere";
import { useTeacherClassrooms } from "../../../Services/Fatin/useTeacherClasses";

/**
 * Choix niveau → matière. Le niveau n'est pas enregistré sur l'unité : il vient
 * de la matière ; le choisir d'abord réduit la liste des matières. L'enseignant
 * ne voit que les niveaux de ses classes, plus `savedLevel` (unité existante).
 */
export function useLevelSubject(subject: string, { editing = false, savedLevel }: { editing?: boolean; savedLevel?: number } = {}) {
  const isTeacher = AuthService.getRole() === "teacher";
  const { data: subjects = [] } = useGetMatiere();
  const { data: myClasses } = useTeacherClassrooms();
  const [pickedLevel, setPickedLevel] = useState<number | null>(null);

  const levels = useMemo(() => {
    const names = new Map<number, string>();
    subjects.forEach((item) => {
      const id = getMatiereLevelId(item.level);
      if (id !== undefined) names.set(id, getMatiereLevelName(item.level, item.level_name));
    });
    const mine = new Set((myClasses ?? []).map((item) => item.level));
    // Ordre du programme, donné par le Backend.
    return [...names]
      .map(([id, name]) => ({ id, name }))
      .filter((item) => !isTeacher || mine.has(item.id) || item.id === savedLevel);
  }, [subjects, myClasses, isTeacher, savedLevel]);

  const levelOf = (subjectId: number) => getMatiereLevelId(subjects.find((item) => item.id === subjectId)?.level);
  const levelId =
    (subject ? levelOf(Number(subject)) : undefined) ??
    pickedLevel ??
    (!editing && levels.length === 1 ? levels[0].id : undefined);

  return {
    levels,
    /** Nouvelle unité d'un enseignant sans classe active : aucun niveau à proposer. */
    needsClass: isTeacher && !editing && myClasses?.length === 0,
    levelId,
    levelName: levels.find((item) => item.id === levelId)?.name,
    subjects: subjects.filter((item) => levelId !== undefined && getMatiereLevelId(item.level) === levelId),
    levelOf,
    setPickedLevel,
  };
}

export type LevelSubjectState = ReturnType<typeof useLevelSubject>;
