import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { message } from "antd";
import axios from "axios";
import api from "../../Auth-service/axios";
import { API_ENDPOINTS } from "../../api/endpoints";
import { unwrapList } from "../../api/unwrapList";
import { apiErrorText, knownErrorText } from "./apiErrorText";
import { getMatiereLevelId } from "../Admin/Matieres/typeMatiere";
import { CONTENT_KEY, TEACHER_STATS_KEY, useContentUnits } from "./useTeacherContent";
import type {
  ClassDashboard,
  CUnit,
  StudentPath,
  TeacherClassroom,
} from "./types";

export const TEACHER_CLASSES_KEY = ["fatin-teacher-classes"];

const ALL = { page_size: 500 };

/**
 * Une ligne de l'écran « أقسامي » (spéc. 3.1). Chaque champ vient du
 * Backend ; null = pas encore fourni par le Backend (affiché vide).
 */
export type ClassroomOverview = {
  classroom: TeacherClassroom;
  /** Unités publiées que voient ses élèves ; undefined = chargement, null = échec. */
  publishedUnits: number | null | undefined;
  week: number | null;
  /** La semaine vient du calendrier scolaire, pas de l'enseignant. */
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

/** Classes arrêtées de l'enseignant (is_active = false). */
export function useStoppedClassrooms() {
  return useQuery({
    queryKey: [...TEACHER_CLASSES_KEY, "stopped"],
    queryFn: async (): Promise<TeacherClassroom[]> =>
      unwrapList<TeacherClassroom>(
        (
          await api.get(API_ENDPOINTS.classrooms.list, {
            params: { ...ALL, is_active: false },
          })
        ).data,
      ),
  });
}

/** Niveaux que l'enseignant connecté peut choisir (vide = tous). */
export function useMyLevelIds() {
  return useQuery({
    queryKey: [...TEACHER_CLASSES_KEY, "my-levels"],
    queryFn: async (): Promise<number[]> =>
      (await api.get(API_ENDPOINTS.auth.me)).data.teacher_profile?.levels ?? [],
  });
}

/**
 * Le Backend refuse une classe d'un niveau absent du profil de l'enseignant :
 * on l'y ajoute d'abord (profil relu, pour ne perdre aucun niveau).
 */
async function ensureMyLevel(level: number) {
  const profile = (await api.get(API_ENDPOINTS.auth.me)).data.teacher_profile;
  const levels: number[] = profile?.levels ?? [];
  // Profil sans niveau : tout est accepté, le Backend ajoute le niveau lui-même.
  if (!levels.length || levels.includes(level)) return;
  await api.patch(API_ENDPOINTS.auth.teacherProfileDetail(profile.id), { levels: [...levels, level] });
}

const classroomUnits = async (classroomId: number) =>
  unwrapList<CUnit>(
    (
      await api.get(API_ENDPOINTS.curriculum.units, {
        params: { ...ALL, classrooms: classroomId },
      })
    ).data,
  );

/** Unités affectées à la classe. */
export function useClassroomUnits(classroomId: number, enabled = true) {
  return useQuery({
    queryKey: [...TEACHER_CLASSES_KEY, "assigned-units", classroomId],
    enabled,
    staleTime: 0,
    queryFn: () => classroomUnits(classroomId),
  });
}

/**
 * Unités publiées dont c'est la seule classe : la supprimer les laisserait sans
 * classe, donc visibles par tout le niveau (règle du Backend).
 */
export const exposedUnits = (units: CUnit[]) =>
  units.filter((unit) => unit.is_published && unit.classrooms?.length === 1);

export type ClassroomChange =
  | { action: "create"; data: { name: string; level: number; school: string } }
  | {
      action: "update";
      id: number;
      data: { name?: string; level?: number; school?: string; is_active?: boolean };
    }
  | { action: "delete"; id: number };

const EXPOSED = "EXPOSED_UNITS";

/** Création, modification, arrêt / reprise et suppression d'une classe par son enseignant. */
export function useClassroomChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      change: ClassroomChange & { success: string },
    ): Promise<TeacherClassroom | undefined> => {
      if (change.action === "create") {
        await ensureMyLevel(change.data.level);
        return (await api.post(API_ENDPOINTS.classrooms.list, change.data)).data;
      }
      const url = API_ENDPOINTS.classrooms.detail(change.id);
      if (change.action === "update")
        return (await api.patch(url, change.data)).data;
      // Revérifié juste avant : une unité a pu être publiée depuis l'ouverture.
      if (exposedUnits(await classroomUnits(change.id)).length)
        throw new Error(EXPOSED);
      await api.delete(url);
    },
    // Accolades voulues : renvoyer le message ferait attendre sa disparition (3 s).
    onSuccess: (_data, variables) => {
      message.success(variables.success);
    },
    onError: (error) => {
      message.error(
        error.message === EXPOSED
          ? "لم يُحذف القسم: توجد وحدة منشورة مخصصة له وحده."
          : apiErrorText(error),
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: TEACHER_CLASSES_KEY });
      queryClient.invalidateQueries({ queryKey: CONTENT_KEY });
      queryClient.invalidateQueries({ queryKey: TEACHER_STATS_KEY });
    },
  });
}

/** Semaine d'une classe, uniquement depuis le Backend : celle de l'enseignant, sinon le calendrier. */
export function classroomWeek(classroom: TeacherClassroom) {
  const own = classroom.current_week ?? null;
  return {
    week: own ?? classroom.calendar_week ?? null,
    fromCalendar: own === null,
  };
}

/** Une classe : même source que la carte de « أقسامي ». */
export function useTeacherClassroom(classroomId: number | null) {
  return useQuery({
    queryKey: [...TEACHER_CLASSES_KEY, "detail", classroomId],
    enabled: !!classroomId,
    queryFn: async (): Promise<TeacherClassroom> =>
      (await api.get(API_ENDPOINTS.classrooms.detail(classroomId!))).data,
  });
}

/** Fixe la semaine de la classe (1 à 52) ; null = suivre le calendrier scolaire. */
export function useSetClassroomWeek(classroomId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (week: number | null): Promise<TeacherClassroom> =>
      (await api.patch(API_ENDPOINTS.classrooms.week(classroomId), { current_week: week })).data,
    onSuccess: (classroom) => {
      queryClient.setQueryData([...TEACHER_CLASSES_KEY, "detail", classroomId], classroom);
      queryClient.invalidateQueries({ queryKey: [...TEACHER_CLASSES_KEY, "list"] });
      message.success("تم حفظ أسبوع القسم");
    },
    onError: (error) => message.error(apiErrorText(error)),
  });
}

export function useClassroomsOverview() {
  const classrooms = useTeacherClassrooms();
  const units = useContentUnits();
  const published = units.data?.filter((unit) => unit.is_published);

  const overviews: ClassroomOverview[] = (classrooms.data ?? []).map(
    (classroom) => {
      const { week, fromCalendar } = classroomWeek(classroom);
      return {
        classroom,
        // Même règle que le Backend : ses unités, et celles sans classe de son niveau.
        publishedUnits: units.isError
          ? null
          : published?.filter((unit) =>
              unit.classrooms?.length
                ? unit.classrooms.includes(classroom.id)
                : typeof unit.subject === "object" &&
                  getMatiereLevelId(unit.subject.level) === classroom.level,
            ).length,
        week,
        weekFromCalendar: fromCalendar,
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
  classrooms?: number[];
};

/** Unités que voient les élèves de la classe : les siennes et celles de tout le niveau. */
export function useClassUnits(
  classroomId: number,
  levelId: number | null | undefined,
) {
  return useQuery({
    queryKey: [...TEACHER_CLASSES_KEY, "level-units", levelId, classroomId],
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
        .filter(
          (unit) =>
            !unit.classrooms?.length || unit.classrooms.includes(classroomId),
        )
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

/**
 * Place un élève dans une classe (« add » : il quitte l'ancienne et prend le
 * niveau de la nouvelle) ou l'en retire (« remove » : compte et progrès gardés).
 */
export function useStudentPlacement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      action,
      classroomId,
      studentId,
    }: {
      action: "add" | "remove";
      classroomId: number;
      studentId: number;
      success: string;
    }) => {
      const url =
        action === "add"
          ? API_ENDPOINTS.classrooms.addStudents(classroomId)
          : API_ENDPOINTS.classrooms.removeStudents(classroomId);
      await api.post(url, { students: [studentId] });
    },
    onSuccess: (_data, { success }) => {
      // Classes, élèves, alertes et parcours dépendent tous de l'appartenance.
      queryClient.invalidateQueries();
      message.success(success);
    },
    onError: (error) => message.error(apiErrorText(error)),
  });
}

/** Élève à créer par son enseignant (email et téléphone exigés ici, facultatifs côté Backend). */
export type NewStudent = {
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  username: string;
  password: string;
};

/**
 * Crée les comptes des élèves directement dans la classe (tout ou rien).
 * L'étape et le niveau envoyés sont ceux de la classe, comme l'exige le Backend.
 */
export function useCreateStudents(classroom: ClassDashboard["classroom"]) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (students: NewStudent[]) =>
      (
        await api.post(API_ENDPOINTS.classrooms.createStudents(classroom.id), {
          stage: classroom.stage,
          level: classroom.level,
          students,
        })
      ).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TEACHER_CLASSES_KEY });
      queryClient.invalidateQueries({ queryKey: TEACHER_STATS_KEY });
    },
  });
}

/**
 * Erreurs par élève, dans l'ordre d'envoi : {"students": [{}, {"username": ["…"]}]}.
 * null si l'erreur ne porte pas sur un élève précis.
 */
export function studentRowErrors(
  error: unknown,
): Partial<Record<keyof NewStudent, string>>[] | null {
  if (!axios.isAxiosError(error)) return null;
  const rows = error.response?.data?.students;
  if (!Array.isArray(rows) || !rows.some((r) => r && typeof r === "object"))
    return null;
  return rows.map((row: Record<string, string[]>) =>
    Object.fromEntries(
      Object.entries(row ?? {}).map(([field, lines]) => [
        field,
        field === "username" && /existe déjà/i.test(String(lines))
          ? "اسم المستخدم مستعمل من قبل"
          : field === "email" && /déjà utilisé/i.test(String(lines))
            ? "البريد مستعمل من قبل"
            : [lines].flat().map(knownErrorText).join(" "),
      ]),
    ),
  );
}

/** « تم تأكيد … » : مهارة واحدة، مهارتين، 3 مهارات، 11 مهارة. */
function confirmedSkillsText(n: number) {
  if (n === 1) return "مهارة واحدة";
  if (n === 2) return "مهارتين";
  if (n >= 3 && n <= 10) return `${n} مهارات`;
  return `${n} مهارة`;
}
