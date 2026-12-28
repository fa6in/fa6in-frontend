import { useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { message } from "antd";
import axios from "axios";
import api from "../../Auth-service/axios";
import { API_ENDPOINTS } from "../../api/endpoints";
import { normalizeRelationId } from "../../ui/RelationSelect";
import { useGetMatiere } from "../Admin/Matieres/useGetMatiere";
import { getMatiereLevelId } from "../Admin/Matieres/typeMatiere";
import { useGetLevels } from "../Curriculum/Levels/useGetLevels";
import { useGetStages } from "../Curriculum/Stages/useGetStages";
import { apiErrorText } from "./apiErrorText";
import { useAdminClassrooms } from "./useClassroomAdmin";
import { useContentUnits } from "./useTeacherContent";

// Écran « المنهج » : étapes › années › matières, avec ce qui en dépend
// (unités, classes) pour annoncer l'effet d'une suppression.

export type CurriculumKind = "stage" | "level" | "subject";

export type StageNode = { id: number; name: string; code: string; description: string; order: number };
export type LevelNode = StageNode & { stageId: number; classrooms: number };
export type SubjectNode = {
  id: number;
  name: string;
  description: string;
  levelId: number;
  color: string;
  icon: string;
  active: boolean;
  units: number;
};

const byOrder = (a: StageNode, b: StageNode) => a.order - b.order || a.id - b.id;

export function useCurriculumTree() {
  const stages = useGetStages();
  const levels = useGetLevels();
  const subjects = useGetMatiere();
  const units = useContentUnits();
  const classrooms = useAdminClassrooms();
  const queries = [stages, levels, subjects, units, classrooms];

  const tree = useMemo(() => {
    const count = (ids: (number | undefined)[]) => {
      const totals = new Map<number, number>();
      ids.forEach((id) => id !== undefined && totals.set(id, (totals.get(id) ?? 0) + 1));
      return totals;
    };
    const unitsOf = count((units.data ?? []).map((u) => normalizeRelationId(u.subject)));
    const classroomsOf = count((classrooms.data ?? []).map((c) => c.level));
    return {
      stages: (stages.data ?? [])
        .map((s): StageNode => ({ id: s.id!, name: s.name, code: s.code, description: s.description ?? "", order: s.order_index }))
        .sort(byOrder),
      levels: (levels.data ?? [])
        .map((l): LevelNode => ({
          id: l.id!,
          name: l.name,
          code: l.code,
          description: l.description ?? "",
          order: l.order_index,
          stageId: normalizeRelationId(l.stage)!,
          classrooms: classroomsOf.get(l.id!) ?? 0,
        }))
        .sort(byOrder),
      subjects: (subjects.data ?? []).map((s): SubjectNode => ({
        id: s.id!,
        name: s.name,
        description: s.description ?? "",
        levelId: getMatiereLevelId(s.level)!,
        color: s.color,
        icon: s.icon,
        active: s.is_active,
        units: unitsOf.get(s.id!) ?? 0,
      })),
    };
  }, [stages.data, levels.data, subjects.data, units.data, classrooms.data]);

  return {
    ...tree,
    isLoading: queries.some((q) => q.isLoading),
    isError: queries.some((q) => q.isError),
    refetch: () => queries.forEach((q) => q.isError && q.refetch()),
  };
}

const LIST_URL: Record<CurriculumKind, string> = {
  stage: API_ENDPOINTS.curriculum.stages,
  level: API_ENDPOINTS.curriculum.levels,
  subject: API_ENDPOINTS.curriculum.subjects,
};
const DETAIL_URL: Record<CurriculumKind, (id: number) => string> = {
  stage: API_ENDPOINTS.curriculum.stageDetail,
  level: API_ENDPOINTS.curriculum.levelDetail,
  subject: API_ENDPOINTS.curriculum.subjectDetail,
};

/** Message d'une écriture refusée ; un 500 à la suppression = élément encore utilisé (PROTECT). */
export function curriculumErrorText(error: unknown, deleting = false) {
  if (deleting && axios.isAxiosError(error) && error.response?.status === 500)
    return "تعذر الحذف. قد يكون العنصر مرتبطًا بقسم.";
  return apiErrorText(error);
}

type CurriculumRequest =
  | { method: "post"; kind: CurriculumKind; data: Record<string, unknown>; success: string }
  | { method: "patch"; kind: CurriculumKind; id: number; data: Record<string, unknown>; success: string }
  | { method: "delete"; kind: CurriculumKind; id: number; success: string };

/** Création, modification partielle ou suppression. L'écran affiche lui-même les erreurs. */
export function useCurriculumSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (request: CurriculumRequest) =>
      (await api.request({
        method: request.method,
        url: request.method === "post" ? LIST_URL[request.kind] : DETAIL_URL[request.kind](request.id),
        data: request.method === "delete" ? undefined : request.data,
      })).data as { id: number } | undefined,
    onSuccess: async (_data, { success }) => {
      message.success(success);
      // Contenus, classes et élèves dépendent du programme.
      await queryClient.invalidateQueries();
    },
  });
}

/** Enregistre le nouvel ordre d'étapes ou d'années sœurs (1, 2, 3…), sans toucher aux rangs déjà bons. */
export function useCurriculumReorder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ kind, items }: { kind: "stage" | "level"; items: StageNode[] }) => {
      for (const [index, item] of items.entries())
        if (item.order !== index + 1) await api.patch(DETAIL_URL[kind](item.id), { order_index: index + 1 });
    },
    onError: (error) => message.error(apiErrorText(error)),
    onSettled: () => queryClient.invalidateQueries(),
  });
}

// Import Excel ------------------------------------------------------------

type ImportAction = "created" | "updated" | "unchanged";
type ImportPart = Record<ImportAction, number> & {
  rows: { row: number; code: string; name: string; action: ImportAction; stage_code?: string; level_code?: string }[];
};
export type ImportResult = {
  dry_run: boolean;
  ok: boolean;
  stages: ImportPart;
  levels: ImportPart;
  subjects: ImportPart;
  errors: { sheet: string; row: number; field: string; message: string }[];
};

/** dryRun = aperçu, rien n'est enregistré. Des lignes invalides donnent un résultat `ok: false`, pas une exception. */
export function useCurriculumImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, dryRun }: { file: File; dryRun: boolean }): Promise<ImportResult> => {
      const body = new FormData();
      body.append("file", file);
      try {
        return (await api.post(API_ENDPOINTS.curriculum.import, body, { params: dryRun ? { dry_run: 1 } : {} })).data;
      } catch (error) {
        if (axios.isAxiosError(error) && Array.isArray(error.response?.data?.errors)) return error.response.data;
        throw error;
      }
    },
    onSuccess: async (result) => {
      if (result.ok && !result.dry_run) await queryClient.invalidateQueries();
    },
  });
}

/** Le programme actuel au format attendu par l'import. */
export function useCurriculumTemplate() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.get<Blob>(API_ENDPOINTS.curriculum.importTemplate, { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "curriculum.xlsx";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    onError: () => message.error("تعذر تنزيل الملف."),
  });
}

// Le Backend répond en français : messages connus de l'import, en arabe.
const IMPORT_TEXT: [RegExp, string][] = [
  [/^Champ obligatoire/, "حقل إجباري."],
  [/^Colonne manquante : (.+)\.$/, "عمود ناقص: $1."],
  [/^L.ordre doit/, "الترتيب يجب أن يكون عددًا صحيحًا."],
  [/^Le code dépasse/, "الرمز أطول من 20 حرفًا."],
  [/^Le nom dépasse/, "الاسم أطول من 100 حرف."],
  [/^L.icône dépasse/, "اسم الأيقونة أطول من 50 حرفًا."],
  [/^Code en double dans le fichier \(ligne (\d+)\)\.$/, "الرمز مكرر في الملف (السطر $1)."],
  [/^Matière en double pour ce niveau \(ligne (\d+)\)\.$/, "المادة مكررة في السنة نفسها (السطر $1)."],
  [/^Étape inconnue : « (.+) »\.$/, "مرحلة غير موجودة: $1"],
  [/^Niveau inconnu : « (.+) »\.$/, "سنة غير موجودة: $1"],
  [/^Couleur invalide.*$/, "لون غير صالح، مثال: \u200e#1B7F5C\u200e"],
  [/^État invalide.*$/, "الحالة غير صالحة: اكتب 1 أو 0."],
  [/^Fichier trop volumineux.*$/, "الملف أكبر من 5 ميغابايت."],
  [/^Format non pris en charge.*$/, "اختر ملف Excel بصيغة ‎.xlsx"],
  [/^Fichier Excel illisible.*$/, "تعذرت قراءة الملف. تأكد من أنه ملف Excel سليم."],
  [/^Aucune feuille.*$/, "لا توجد في الملف ورقة «المراحل» أو «السنوات» أو «المواد»."],
  [/^Trop de lignes.*$/, "عدد الأسطر أكبر من 2000 في ورقة واحدة."],
];

export function importText(line: string) {
  const known = IMPORT_TEXT.find(([pattern]) => pattern.test(line));
  return known ? line.replace(known[0], known[1]) : line;
}
