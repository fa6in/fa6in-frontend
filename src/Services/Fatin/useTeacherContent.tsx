import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { message } from "antd";
import api from "../../Auth-service/axios";
import AuthService from "../../Auth-service/AuthService";
import { API_ENDPOINTS } from "../../api/endpoints";
import { unwrapList } from "../../api/unwrapList";
import { apiErrorText } from "./apiErrorText";
import type {
  CChunk,
  CGoal,
  CLesson,
  CPrerequisite,
  CSkill,
  CSkillError,
  CUnit,
  PrereqCandidate,
  PublicationCheck,
  CertificationHistoryEntry,
  SkillAnswer,
  StudentFile,
  StudentErrorRow,
  StudentLearningTrace,
  StudentRow,
  StudentSummary,
  TeacherOverview,
  UnitPerformance,
} from "./types";

export const CONTENT_KEY = ["fatin-content"];
export const TEACHER_STATS_KEY = ["fatin-teacher-stats"];

// L'éditeur charge des listes complètes (la pagination par défaut est de 20).
const ALL = { page_size: 500 };

async function list<T>(
  url: string,
  params: Record<string, unknown>,
): Promise<T[]> {
  return unwrapList<T>(
    (await api.get(url, { params: { ...ALL, ...params } })).data,
  );
}

// ==================== Tableaux de bord ====================

export function useTeacherOverview() {
  return useQuery({
    queryKey: [...TEACHER_STATS_KEY, "overview"],
    queryFn: async (): Promise<TeacherOverview> =>
      (await api.get(API_ENDPOINTS.dashboards.teacherOverview)).data,
  });
}

/** Élèves suivis ; `classroomId` restreint la liste aux élèves de cette classe. */
export function useTeacherStudents(classroomId?: number | null) {
  return useQuery({
    queryKey: [...TEACHER_STATS_KEY, "students", classroomId ?? "all"],
    queryFn: async (): Promise<StudentRow[]> =>
      unwrapList<StudentRow>(
        (
          await api.get(API_ENDPOINTS.dashboards.teacherStudents, {
            params: classroomId ? { classroom: classroomId } : {},
          })
        ).data,
      ),
  });
}

export function useUnitsPerformance() {
  return useQuery({
    queryKey: [...TEACHER_STATS_KEY, "units"],
    queryFn: async (): Promise<UnitPerformance[]> =>
      unwrapList<UnitPerformance>(
        (await api.get(API_ENDPOINTS.dashboards.teacherUnits)).data,
      ),
  });
}

/** Fiche élève (spéc. 3.3) : matières → unités → leçons → skills. */
export function useStudentFile(studentId?: number) {
  return useQuery({
    queryKey: [...TEACHER_STATS_KEY, "student-file", studentId],
    enabled: !!studentId,
    queryFn: async (): Promise<StudentFile> =>
      (await api.get(API_ENDPOINTS.dashboards.studentSkills(studentId!))).data,
  });
}

/**
 * Skills maîtrisées sans attestation, par élève : ce que « تأكيد الكل » confirmerait
 * (même règle que le Backend : maîtrisée et aucune attestation, ni confirmée ni refusée).
 * `unitId` limite le décompte à une unité. Les fiches sont partagées avec useStudentFile.
 */
export function usePendingConfirmations(
  studentIds: number[],
  unitId: number | null,
  enabled: boolean,
) {
  const queries = useQueries({
    queries: studentIds.map((id) => ({
      queryKey: [...TEACHER_STATS_KEY, "student-file", id],
      enabled,
      queryFn: async (): Promise<StudentFile> =>
        (await api.get(API_ENDPOINTS.dashboards.studentSkills(id))).data,
    })),
  });
  const isLoading = enabled && queries.some((q) => q.isLoading);
  const perStudent = studentIds.map((id, i) => {
    const file = queries[i]?.data;
    let count = 0;
    for (const subject of file?.subjects ?? []) {
      for (const unit of subject.units) {
        if (unitId && unit.id !== unitId) continue;
        for (const lesson of unit.lessons) {
          for (const skill of lesson.skills) {
            if (
              skill.status === "mastered" &&
              skill.teacher_confirmation.value === "none"
            )
              count += 1;
          }
        }
      }
    }
    return { studentId: id, count };
  });
  return {
    isLoading,
    perStudent,
    total: perStudent.reduce((n, s) => n + s.count, 0),
  };
}

/** Réponses d'un élève à une skill, dans l'ordre chronologique (spéc. 3.3, 3e niveau). */
export function useSkillAnswers(studentId: number, skillId: number | null) {
  return useQuery({
    queryKey: [...TEACHER_STATS_KEY, "skill-answers", studentId, skillId],
    enabled: !!skillId,
    queryFn: async (): Promise<SkillAnswer[]> =>
      (
        await api.get(
          API_ENDPOINTS.dashboards.skillAnswers(studentId, skillId!),
        )
      ).data?.answers ?? [],
  });
}

/** Raison de refus minimale (EngineSettings.reject_reason_min_chars ; le Backend revérifie). */
export const REJECT_REASON_MIN_CHARS = 10;

/** Messages arabes des refus du Backend (codes de CertificationError). */
const CERTIFICATION_ERRORS: Record<string, string> = {
  not_mastered: "لا يمكن تأكيد مهارة لم يتقنها التلميذ بعد.",
  already_confirmed: "هذه المهارة مؤكدة من قبل.",
  not_started: "لم يعمل التلميذ على هذه المهارة بعد، فلا يمكن رفضها.",
  reason_required: `سبب الرفض إلزامي (${REJECT_REASON_MIN_CHARS} أحرف على الأقل).`,
  unchanged: "هذه الشهادة مسجلة من قبل بالسبب نفسه.",
  invalid_value: "قيمة الشهادة غير صحيحة.",
};

export function certificationErrorText(error: unknown) {
  const code = (error as { response?: { data?: { code?: string } } })?.response
    ?.data?.code;
  return (code && CERTIFICATION_ERRORS[code]) || apiErrorText(error);
}

/** Historique des attestations d'une skill (spéc. 2.2 : chaque changement est conservé). */
export function useCertificationHistory(
  studentId: number,
  skillId: number | null,
) {
  return useQuery({
    queryKey: [...TEACHER_STATS_KEY, "certification", studentId, skillId],
    enabled: !!skillId,
    queryFn: async (): Promise<CertificationHistoryEntry[]> =>
      (
        await api.get(
          API_ENDPOINTS.dashboards.skillCertification(studentId, skillId!),
        )
      ).data?.history ?? [],
  });
}

/** Confirmer ou refuser une maîtrise (spéc. 3.5). Ne change ni le statut ni le parcours de l'élève. */
export function useCertifySkill(studentId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      skillId,
      value,
      reason,
    }: {
      skillId: number;
      value: "confirmed" | "rejected";
      reason?: string;
    }) =>
      (
        await api.post(
          API_ENDPOINTS.dashboards.skillCertification(studentId, skillId),
          { value, reason: reason ?? "" },
        )
      ).data,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: [...TEACHER_STATS_KEY, "student-file", studentId],
      });
      queryClient.invalidateQueries({
        queryKey: [
          ...TEACHER_STATS_KEY,
          "certification",
          studentId,
          variables.skillId,
        ],
      });
      message.success(
        variables.value === "confirmed" ? "تم تأكيد الإتقان" : "تم تسجيل الرفض",
      );
    },
    onError: (error) => message.error(certificationErrorText(error)),
  });
}

export function useStudentSummary(studentId?: number) {
  return useQuery({
    queryKey: [...TEACHER_STATS_KEY, "summary", studentId],
    queryFn: async (): Promise<StudentSummary> =>
      (await api.get(API_ENDPOINTS.dashboards.studentSummary(studentId!))).data,
    enabled: !!studentId,
  });
}

export function useStudentErrors(studentId?: number) {
  return useQuery({
    queryKey: [...TEACHER_STATS_KEY, "errors", studentId],
    queryFn: async (): Promise<StudentErrorRow[]> =>
      unwrapList<StudentErrorRow>(
        (
          await api.get(API_ENDPOINTS.dashboards.studentErrors(studentId!), {
            params: { days: 90 },
          })
        ).data,
      ),
    enabled: !!studentId,
  });
}

// Student Learning Trace (section 9) : historique brut des évaluations
// (mastery avant/après) et des retours à une skill préalable.
export function useStudentLearningTrace(
  studentId?: number,
  skillId?: number | null,
) {
  return useQuery({
    queryKey: [
      ...TEACHER_STATS_KEY,
      "learning-trace",
      studentId,
      skillId ?? null,
    ],
    queryFn: async (): Promise<StudentLearningTrace> =>
      (
        await api.get(API_ENDPOINTS.student.learningTrace(studentId!), {
          params: skillId ? { skill: skillId } : {},
        })
      ).data,
    enabled: !!studentId,
  });
}

// ==================== Contenu (T2 → T9) ====================

export function useContentUnits() {
  return useQuery({
    queryKey: [...CONTENT_KEY, "units"],
    queryFn: () => list<CUnit>(API_ENDPOINTS.curriculum.units, {}),
  });
}

export function useContentUnit(unitId?: number | null) {
  return useQuery({
    queryKey: [...CONTENT_KEY, "unit", unitId],
    queryFn: async (): Promise<CUnit> =>
      (await api.get(API_ENDPOINTS.content.unitDetail(unitId!))).data,
    enabled: !!unitId,
  });
}

/** Un enseignant ne gère que les unités qu'il a créées ; l'administrateur, toutes. */
export const isMyContent = (ownerId: number | null | undefined) =>
  AuthService.getRole() !== "teacher" ||
  (ownerId != null && String(ownerId) === AuthService.getUserId());

/**
 * Unités de l'utilisateur (voir isMyContent). La liste du Backend n'indique pas
 * le créateur : il est lu dans le détail de chaque unité, une seule fois car il
 * ne change jamais (clé hors de CONTENT_KEY, donc non rechargée à chaque sauvegarde).
 */
export function useMyContentUnits() {
  const units = useContentUnits();
  const isTeacher = AuthService.getRole() === "teacher";
  const owners = useQueries({
    queries: (isTeacher ? units.data ?? [] : []).map(({ id }) => ({
      queryKey: ["fatin-unit-owner", id],
      staleTime: Infinity,
      gcTime: Infinity,
      queryFn: async (): Promise<number | null> =>
        ((await api.get(API_ENDPOINTS.content.unitDetail(id))).data as CUnit)
          .created_by?.id ?? null,
    })),
  });
  return {
    data: isTeacher
      ? units.data?.filter((_unit, i) => isMyContent(owners[i]?.data))
      : units.data,
    isLoading: units.isLoading || owners.some((owner) => owner.isLoading),
    // Un créateur inconnu masquerait une unité sans le dire : c'est une erreur.
    isError: units.isError || owners.some((owner) => owner.isError),
  };
}

export function useContentLessons(unitId?: number | null) {
  return useQuery({
    queryKey: [...CONTENT_KEY, "lessons", unitId],
    queryFn: () =>
      list<CLesson>(API_ENDPOINTS.curriculum.lessons, { unit: unitId }),
    enabled: !!unitId,
  });
}

// La liste des leçons (ci-dessus) n'expose pas tous les champs (semaine,
// programme...) ; le détail est nécessaire pour les pré-remplir à l'édition.
export function useContentLesson(lessonId?: number | null) {
  return useQuery({
    queryKey: [...CONTENT_KEY, "lesson", lessonId],
    queryFn: async (): Promise<CLesson> =>
      (await api.get(API_ENDPOINTS.content.lessonDetail(lessonId!))).data,
    enabled: !!lessonId,
  });
}

/** Leçons publiées de toutes les unités : seules celles-ci peuvent servir de prérequis ailleurs. */
export function usePublishedLessons() {
  return useQuery({
    queryKey: [...CONTENT_KEY, "published-lessons"],
    queryFn: () =>
      list<CLesson>(API_ENDPOINTS.curriculum.lessons, { is_published: true }),
  });
}

/** Catalogue d'erreurs d'une skill. */
export function useSkillErrors(skillId: number) {
  return useQuery({
    queryKey: [...CONTENT_KEY, "skill-errors", skillId],
    queryFn: () =>
      list<CSkillError>(API_ENDPOINTS.assessment.errors, { skill: skillId }),
  });
}

export function useContentGoals(lessonId?: number | null) {
  return useQuery({
    queryKey: [...CONTENT_KEY, "goals", lessonId],
    queryFn: () =>
      list<CGoal>(API_ENDPOINTS.curriculum.goals, { lesson: lessonId }),
    enabled: !!lessonId,
  });
}

export function useContentSkills(lessonId?: number | null) {
  return useQuery({
    queryKey: [...CONTENT_KEY, "skills", lessonId],
    queryFn: () =>
      list<CSkill>(API_ENDPOINTS.skills.skills, { goal__lesson: lessonId }),
    enabled: !!lessonId,
  });
}

export function useContentChunks(lessonId?: number | null) {
  return useQuery({
    queryKey: [...CONTENT_KEY, "chunks", lessonId],
    queryFn: () =>
      list<CChunk>(API_ENDPOINTS.skills.chunks, {
        skill__goal__lesson: lessonId,
      }),
    enabled: !!lessonId,
  });
}

export function useContentPrerequisites(lessonId?: number | null) {
  return useQuery({
    queryKey: [...CONTENT_KEY, "prerequisites", lessonId],
    queryFn: () =>
      list<CPrerequisite>(API_ENDPOINTS.skills.prerequisites, {
        skill__goal__lesson: lessonId,
      }),
    enabled: !!lessonId,
  });
}

export function usePrerequisiteCandidates(
  skillId: number | null,
  search: string,
) {
  return useQuery({
    queryKey: [...CONTENT_KEY, "prerequisite-candidates", skillId, search],
    queryFn: async (): Promise<PrereqCandidate[]> =>
      (
        await api.get(API_ENDPOINTS.content.prerequisiteCandidates(skillId!), {
          params: search ? { search } : {},
        })
      ).data,
    enabled: !!skillId,
  });
}

export function usePublicationCheck(lessonId?: number | null) {
  return useQuery({
    queryKey: [...CONTENT_KEY, "publication-check", lessonId],
    queryFn: async (): Promise<PublicationCheck> =>
      (await api.get(API_ENDPOINTS.content.lessonCheck(lessonId!))).data,
    enabled: !!lessonId,
  });
}

type ContentRequest = {
  method: "post" | "patch" | "delete";
  url: string;
  data?: unknown;
  success?: string;
};

/**
 * Écriture générique de l'éditeur de contenu : chaque étape du
 * wizard enchaîne des créations / modifications sur des ressources
 * différentes, puis toutes les listes de contenu sont rafraîchies.
 */
export function useContentSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ method, url, data }: ContentRequest) =>
      (await api.request({ method, url, data })).data,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: CONTENT_KEY });
      if (variables.success) message.success(variables.success);
    },
    onError: (error) => message.error(apiErrorText(error)),
  });
}

type Orderable = { id: number; order_index: number };

/** Tri d'affichage : order_index, puis id pour départager les ex æquo. */
export const byOrder = (a: Orderable, b: Orderable) =>
  a.order_index - b.order_index || a.id - b.id;

/** Rang d'un nouvel élément : après le dernier, même si la liste a des trous. */
export const nextOrder = (items: Orderable[]) =>
  items.reduce((max, item) => Math.max(max, item.order_index), 0) + 1;
