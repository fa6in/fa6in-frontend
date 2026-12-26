import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../../Auth-service/axios";
import AuthService from "../../Auth-service/AuthService";
import { API_ENDPOINTS } from "../../api/endpoints";
import type { MapSkill, NextAction, ProgressSummary, SkillMap, StudentHome, StudentPath, SubmitResult } from "./types";

// Toutes les données de parcours dépendent de la maîtrise : on les
// invalide ensemble après chaque réponse.
export const STUDENT_LEARNING_KEY = ["student-learning"];

const me = () => AuthService.getUserId() ?? "";

export function useStudentHome() {
  return useQuery({
    queryKey: [...STUDENT_LEARNING_KEY, "home"],
    queryFn: async (): Promise<StudentHome> => (await api.get(API_ENDPOINTS.student.home(me()))).data,
  });
}

/** Parcours de plusieurs matières (une requête chacune) ; `data` n'est fourni que complet. */
export function useStudentPath(subjectId: number) {
  return useQuery({
    queryKey: [...STUDENT_LEARNING_KEY, "path", subjectId],
    queryFn: async (): Promise<StudentPath> =>
      (await api.get(API_ENDPOINTS.student.path(me()), { params: { subject: subjectId } })).data,
  });
}

// Règle du parcours : une skill dont une skill préalable n'est pas encore
// maîtrisée ne peut pas être étudiée. Le Backend ne fait que la signaler
// (missing_prerequisites) ; on la verrouille ici, avec ses prérequis
// manquants dans locked_by (affichés "يتطلب: …" sur la carte).
export function lockByPrerequisites(skill: MapSkill): MapSkill {
  const missing = skill.missing_prerequisites ?? [];
  if (skill.status === "mastered" || missing.length === 0) return skill;
  return { ...skill, status: "locked", locked_by: missing };
}

const skillMapQuery = (unitId?: number) => ({
  queryKey: [...STUDENT_LEARNING_KEY, "skill-map", unitId],
  queryFn: async (): Promise<SkillMap> =>
    (await api.get(API_ENDPOINTS.student.skillMap(me()), { params: { unit: unitId } })).data,
  select: (map: SkillMap): SkillMap => ({
    ...map,
    lessons: map.lessons.map((lesson) => ({ ...lesson, skills: lesson.skills.map(lockByPrerequisites) })),
  }),
  enabled: !!unitId,
});

export function useSkillMap(unitId?: number) {
  return useQuery(skillMapQuery(unitId));
}

/** Skills de chaque leçon des unités données (une requête par unité) ; leçon absente = unité en échec. */
export function useLessonSkills(unitIds: number[]) {
  const queries = useQueries({ queries: unitIds.map((id) => skillMapQuery(id)) });
  return {
    byLesson: new Map(queries.flatMap((q) => q.data?.lessons.map((lesson) => [lesson.id, lesson.skills] as const) ?? [])),
    isLoading: queries.some((q) => q.isLoading),
    refetch: () => queries.filter((q) => q.isError).forEach((q) => q.refetch()),
  };
}

export function useProgressSummary() {
  return useQuery({
    queryKey: [...STUDENT_LEARNING_KEY, "progress-summary"],
    queryFn: async (): Promise<ProgressSummary> => (await api.get(API_ENDPOINTS.student.progressSummary(me()))).data,
  });
}

// next-action fait avancer l'onboarding côté serveur (rule_seen /
// example_seen) : c'est une mutation, pas une simple lecture.
export function useNextAction() {
  return useMutation({
    mutationFn: async (skillId: number): Promise<NextAction> =>
      (await api.get(API_ENDPOINTS.student.nextAction(me()), { params: { skill: skillId } })).data,
  });
}

export function useSubmitAnswer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { chunk_id: number; answer: string; time_taken: number }): Promise<SubmitResult> =>
      (await api.post(API_ENDPOINTS.student.answer(me()), body)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: STUDENT_LEARNING_KEY }),
  });
}
