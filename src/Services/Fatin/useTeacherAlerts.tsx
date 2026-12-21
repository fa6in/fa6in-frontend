import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { message } from "antd";
import api from "../../Auth-service/axios";
import { API_ENDPOINTS } from "../../api/endpoints";
import { unwrapList } from "../../api/unwrapList";
import { apiErrorText } from "./apiErrorText";
import type { TeacherAlert } from "./types";
import { TEACHER_CLASSES_KEY } from "./useTeacherClasses";

// Alertes de l'enseignant connecté (spéc. 3.4 / 5.2) : le Backend ne renvoie que les siennes.
export const TEACHER_ALERTS_KEY = ["fatin-teacher-alerts"];

export function useTeacherAlerts(status: TeacherAlert["status"]) {
  return useQuery({
    queryKey: [...TEACHER_ALERTS_KEY, status],
    queryFn: async (): Promise<TeacherAlert[]> =>
      unwrapList<TeacherAlert>(
        (
          await api.get(API_ENDPOINTS.alerts.list, {
            params: { status, page_size: 500 },
          })
        ).data,
      ),
  });
}

/** Fermer (« تمت المعالجة ») avec une note facultative, ou rouvrir une alerte. */
export function useUpdateAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
      note,
    }: {
      id: number;
      status: TeacherAlert["status"];
      note?: string;
    }) =>
      (
        await api.patch(
          API_ENDPOINTS.alerts.detail(id),
          note === undefined ? { status } : { status, note },
        )
      ).data as TeacherAlert,
    onSuccess: (_alert, variables) => {
      queryClient.invalidateQueries({ queryKey: TEACHER_ALERTS_KEY });
      // Les compteurs d'alertes ouvertes des classes changent aussi.
      queryClient.invalidateQueries({ queryKey: TEACHER_CLASSES_KEY });
      message.success(
        variables.status === "closed" ? "تم إغلاق التنبيه" : "أُعيد فتح التنبيه",
      );
    },
    onError: (error) => message.error(apiErrorText(error)),
  });
}
