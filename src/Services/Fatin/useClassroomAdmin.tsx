import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { message } from "antd";
import api from "../../Auth-service/axios";
import { API_ENDPOINTS } from "../../api/endpoints";
import { unwrapList } from "../../api/unwrapList";
import { apiErrorText } from "./apiErrorText";
import type { AppUser, Page, TeacherClassroom } from "./types";
import { TEACHER_CLASSES_KEY } from "./useTeacherClasses";

// Gestion des classes par l'administrateur : /api/auth/classrooms/
// (création, modification, suppression réservées à admin / regional_admin).

const ADMIN_CLASSES_KEY = ["fatin-admin-classes"];
const MAX_PAGE = 500;

/** Toutes les classes, actives ou non. */
export function useAdminClassrooms() {
  return useQuery({
    queryKey: [...ADMIN_CLASSES_KEY, "list"],
    queryFn: async (): Promise<TeacherClassroom[]> =>
      unwrapList<TeacherClassroom>((await api.get(API_ENDPOINTS.classrooms.list, { params: { page_size: MAX_PAGE } })).data),
  });
}

/** Tous les comptes d'un rôle (l'API pagine à 500 au plus : on suit `next`). */
export function useUsersByRole(role: "teacher" | "student") {
  return useQuery({
    queryKey: [...ADMIN_CLASSES_KEY, "users", role],
    staleTime: 60 * 1000,
    queryFn: async (): Promise<AppUser[]> => {
      const all: AppUser[] = [];
      for (let page = 1; page <= 50; page += 1) {
        const data = (await api.get(API_ENDPOINTS.dashboards.users, {
          params: { role, is_active: true, page_size: MAX_PAGE, page },
        })).data as Page<AppUser> | AppUser[];
        if (Array.isArray(data)) return data;
        all.push(...unwrapList<AppUser>(data));
        if (!data.next) break;
      }
      return all;
    },
  });
}

export type ClassroomBody = {
  name: string;
  level: number;
  school: string;
  wilaya: number | null;
  teachers: number[];
  students: number[];
  is_active?: boolean;
};

type ClassroomRequest =
  | { method: "post"; data: ClassroomBody; success: string }
  | { method: "patch"; id: number; data: Partial<ClassroomBody>; success: string }
  | { method: "delete"; id: number; success: string };

export function useClassroomSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (request: ClassroomRequest) =>
      (await api.request({
        method: request.method,
        url: request.method === "post" ? API_ENDPOINTS.classrooms.list : API_ENDPOINTS.classrooms.detail(request.id),
        data: request.method === "delete" ? undefined : request.data,
      })).data,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ADMIN_CLASSES_KEY });
      queryClient.invalidateQueries({ queryKey: TEACHER_CLASSES_KEY });
      message.success(variables.success);
    },
    onError: (error) => message.error(apiErrorText(error)),
  });
}
