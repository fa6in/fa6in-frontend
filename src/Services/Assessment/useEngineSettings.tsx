import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { message } from "antd";
import api from "../../Auth-service/axios";
import { API_ENDPOINTS } from "../../api/endpoints";
import { handleError } from "../../Auth-service/handleError";
import type { EngineSettings } from "./typeAssessment";

export const ENGINE_SETTINGS_KEY = ["assessment-engine-settings"];

async function getEngineSettings(): Promise<EngineSettings> {
  const res = await api.get(API_ENDPOINTS.assessment.engineSettings);
  return res.data;
}

export function useGetEngineSettings() {
  return useQuery({
    queryKey: ENGINE_SETTINGS_KEY,
    queryFn: getEngineSettings,
  });
}

export function useUpdateEngineSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (patch: Partial<EngineSettings>) => {
      const res = await api.patch(API_ENDPOINTS.assessment.engineSettings, patch);
      return res.data as EngineSettings;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ENGINE_SETTINGS_KEY });
      message.success("تم حفظ إعدادات المحرك بنجاح");
    },
    onError: (err: unknown) => {
      message.error(handleError(err));
    },
  });
}
