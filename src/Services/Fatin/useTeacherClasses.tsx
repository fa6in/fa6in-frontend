import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { message } from "antd";
import api from "../../Auth-service/axios";
import { API_ENDPOINTS } from "../../api/endpoints";
import { unwrapList } from "../../api/unwrapList";
import { currentProgrammeWeek } from "../../utils/schoolCalendar";
import { apiErrorText } from "./apiErrorText";
import { TEACHER_STATS_KEY } from "./useTeacherContent";
import type { ClassDashboard, StudentPath, TeacherClassroom } from "./types";

export const TEACHER_CLASSES_KEY = ["fatin-teacher-classes"];

const ALL = { page_size: 500 };

/**
 * Une ligne de l'écran « أقسامي » (spéc. 3.1). Chaque champ vient du
 * Backend ; null = pas encore fourni par le Backend (affiché vide).
 */
export type ClassroomOverview = {
  classroom: TeacherClassroom;
  subject: string | null;
  week: number | null;
  /** La semaine vient du calendrier local (VITE_SCHOOL_YEAR_START), pas du Backend. */
  weekFromCalendar: boolean;
  openAlerts: number | null;
};

/** Classes actives de l'enseignant connecté (le Backend ne renvoie que les siennes). */
export function useTeacherClassrooms() {
  return useQuery({
    queryKey: [...TEACHER_CLASSES_KEY, "list"],
    queryFn: async (): Promise<TeacherClassroom[]> =>
      unwrapList<TeacherClassroom>(
        (
          await api.get(API_ENDPOINTS.classrooms.list, {
            params: { ...ALL, is_active: true },
          })
        ).data,
      ),
  });
}

export function useClassroomsOverview() {
  const classrooms = useTeacherClassrooms();
  const calendarWeek = currentProgrammeWeek();

  const overviews: ClassroomOverview[] = (classrooms.data ?? []).map(
    (classroom) => {
      const backendWeek =
        typeof classroom.current_week === "number"
          ? classroom.current_week
          : null;
      return {
        classroom,
        subject: classroom.subject_name || null,
        // Semaine de la classe dès que le Backend la fournit ; sinon calendrier (temporaire).
        week: backendWeek ?? calendarWeek,
        weekFromCalendar: backendWeek === null,
        openAlerts:
          typeof classroom.open_alerts === "number"
            ? classroom.open_alerts
            : null,
      };
    },
  );

  return {
    isLoading: classrooms.isLoading,
    isError: classrooms.isError,
    overviews,
  };
}

/** Tableau de bord d'une classe (spéc. 3.2) : élèves, alertes, « صورة القسم ». */
export function useClassroomDashboard(classroomId: number | null) {
  return useQuery({
    queryKey: [...TEACHER_CLASSES_KEY, "dashboard", classroomId],
    enabled: !!classroomId,
    queryFn: async (): Promise<ClassDashboard> =>
      (await api.get(API_ENDPOINTS.classrooms.dashboard(classroomId!))).data,
  });
}

/** Semaine et skills (maîtrisées / total) d'un élève, depuis son parcours (même source que مساري). */
export type StudentPathSummary = {
  week: number | null;
  mastered: number;
  total: number;
};

export function useStudentsPathSummary(studentIds: number[]) {
  const queries = useQueries({
    queries: studentIds.map((id) => ({
      queryKey: [...TEACHER_CLASSES_KEY, "student-path", id],
      staleTime: 5 * 60 * 1000,
      retry: false,
      queryFn: async (): Promise<StudentPath> =>
        (await api.get(API_ENDPOINTS.student.path(id))).data,
    })),
  });
  const byStudent = new Map<number, StudentPathSummary | null | undefined>();
  studentIds.forEach((id, i) => {
    const q = queries[i];
    if (!q || q.isLoading)
      byStudent.set(id, undefined); // en cours
    else if (!q.data)
      byStudent.set(id, null); // indisponible
    else {
      const units = q.data.units ?? [];
      byStudent.set(id, {
        week: q.data.current_week ?? null,
        mastered: units.reduce((n, u) => n + u.skills_mastered, 0),
        total: units.reduce((n, u) => n + u.skills_total, 0),
      });
    }
  });
  return byStudent;
}

/** Unités publiées des matières du niveau de la classe (portée de « تأكيد الكل »). */
export type ClassUnit = {
  id: number;
  code: string;
  title: string;
  order_index: number;
};

export function useClassUnits(levelId: number | null | undefined) {
  return useQuery({
    queryKey: [...TEACHER_CLASSES_KEY, "level-units", levelId],
    enabled: !!levelId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<ClassUnit[]> => {
      const subjects = unwrapList<{ id: number }>(
        (
          await api.get(API_ENDPOINTS.curriculum.subjects, {
            params: { ...ALL, level: levelId, is_active: true },
          })
        ).data,
      );
      const lists = await Promise.all(
        subjects.map(async (subject) =>
          unwrapList<ClassUnit>(
            (
              await api.get(API_ENDPOINTS.curriculum.units, {
                params: { ...ALL, subject: subject.id, is_published: true },
              })
            ).data,
          ),
        ),
      );
      return lists
        .flat()
        .sort(
          (a, b) =>
            a.order_index - b.order_index || a.code.localeCompare(b.code),
        );
    },
  });
}

/**
 * « تأكيد الكل » (spéc. 3.5) : confirme toutes les skills maîtrisées des élèves
 * de la classe sur lesquelles l'enseignant ne s'est pas encore prononcé,
 * pour toute la classe ou une seule unité. Retourne le nombre d'attestations créées.
 */
export function useCertifyAll(classroomId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      unitId,
    }: {
      unitId: number | null;
    }): Promise<number> =>
      (
        await api.post(
          API_ENDPOINTS.classrooms.certifyAll(classroomId),
          unitId ? { unit: unitId } : {},
          {
            params: unitId ? { unit: unitId } : {},
          },
        )
      ).data?.confirmed ?? 0,
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: TEACHER_STATS_KEY });
      queryClient.invalidateQueries({
        queryKey: [...TEACHER_CLASSES_KEY, "dashboard", classroomId],
      });
      if (count > 0) message.success(`تم تأكيد ${confirmedSkillsText(count)}`);
      else message.info("لا توجد مهارات متقنة جديدة تنتظر التأكيد.");
    },
    onError: (error) => message.error(apiErrorText(error)),
  });
}

/** « تم تأكيد … » : مهارة واحدة، مهارتين، 3 مهارات، 11 مهارة. */
function confirmedSkillsText(n: number) {
  if (n === 1) return "مهارة واحدة";
  if (n === 2) return "مهارتين";
  if (n >= 3 && n <= 10) return `${n} مهارات`;
  return `${n} مهارة`;
}
