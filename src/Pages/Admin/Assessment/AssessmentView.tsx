import { useEffect, useMemo, useState } from "react";
import { Form, InputNumber } from "antd";
import { message } from "antd";
import { useTranslation } from "react-i18next";
import AuthService from "../../../Auth-service/AuthService";
import type { EngineSettings } from "../../../Services/Assessment/typeAssessment";
import { useGetProgress } from "../../../Services/Assessment/useGetProgress";
import { useGetEngineSettings, useUpdateEngineSettings } from "../../../Services/Assessment/useEngineSettings";
import { useGetSkills } from "../../../Services/Skills/useGetSkills";
import { toRelationItems, type RelationItem } from "../../../ui/RelationSelect";
import { useFatinChrome } from "../../../ui/FatinChrome";
import { asPercent, MasteryBar, Stat } from "../../../ui/fatinDashboardUi";
import { Pill } from "../../Teacher/Content/contentUi";
import { EmptyNote, Loading } from "../../Student/fatinStudentUi";

type Tab = "progress" | "settings";

type ProgressRow = {
  id: number;
  student: number;
  student_username: string;
  skill: number;
  skill_code: string;
  skill_name: string;
  attempts: number;
  correct_count: number;
  mastery: string;
  consecutive_correct: number;
  status: string;
};

const STATUS_TEXT: Record<string, string> = {
  active: "جارية",
  in_progress: "جارية",
  mastered: "مُتقَنة",
  blocked: "متعثّرة",
};

// Écran "التقييم" : سجلات تقدّم الطلاب (section 10 du guide : Exercise
// Selection / évaluation) et إعدادات المحرك (section 11 : seuils configurables).
export default function AssessmentView() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("progress");
  const [skillFilter, setSkillFilter] = useState<number | undefined>();

  const { data: skills = [] } = useGetSkills();
  const { data: progress, isLoading: loadingProgress } = useGetProgress(
    skillFilter ? { skill: skillFilter } : undefined,
  );

  const skillOptions = useMemo(() => toRelationItems(skills, (s) => s.name, (s) => s.code), [skills]);
  const progressList: ProgressRow[] = Array.isArray(progress) ? progress : progress?.results ?? [];

  useFatinChrome({ subtitle: `${progressList.length} سجل تقدّم` });

  return (
    <div className="px-3 pb-8 sm:px-4 md:px-7" dir="rtl">
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label={t("assessment.progress_records")} value={progressList.length} hint="سجلات تقدّم الطلاب عبر المهارات" />
        <Stat label="التحكم في المحرك" value="5 إعدادات" hint="عتبات وقيم قابلة للتعديل" />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Pill active={tab === "progress"} onClick={() => setTab("progress")}>{t("assessment.progress")}</Pill>
        <Pill active={tab === "settings"} onClick={() => setTab("settings")}>إعدادات المحرك</Pill>
      </div>

      <div className="mt-3">
        {tab === "progress" && (
          <ProgressPanel
            skillOptions={skillOptions}
            skillFilter={skillFilter}
            onSkillFilter={setSkillFilter}
            loading={loadingProgress}
            rows={progressList}
          />
        )}
        {tab === "settings" && <EngineSettingsPanel />}
      </div>
    </div>
  );
}

function ProgressPanel({
  skillOptions,
  skillFilter,
  onSkillFilter,
  loading,
  rows,
}: {
  skillOptions: RelationItem[];
  skillFilter: number | undefined;
  onSkillFilter: (value: number | undefined) => void;
  loading: boolean;
  rows: ProgressRow[];
}) {
  const { t } = useTranslation();
  return (
    <section className="fatin-panel">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="font-extrabold text-[#12302B]">{t("assessment.filter_skill")}</h3>
        <select
          className="fatin-field !h-9 !w-auto !rounded-full !bg-white text-sm"
          value={skillFilter ?? ""}
          onChange={(event) => onSkillFilter(event.target.value ? Number(event.target.value) : undefined)}
        >
          <option value="">كل المهارات</option>
          {skillOptions.map((item) => (
            <option key={item.id} value={item.id}>{item.label}</option>
          ))}
        </select>
        {skillFilter != null && (
          <button type="button" className="text-sm font-bold text-[#0F5C47]" onClick={() => onSkillFilter(undefined)}>
            {t("common.reset")}
          </button>
        )}
      </div>

      {loading && <Loading />}
      {!loading && rows.length === 0 && <EmptyNote>{t("common.no_data")}</EmptyNote>}
      {!loading && rows.length > 0 && (
        <div className="fatin-table-wrap">
          <table className="w-full text-sm">
            <thead className="text-[#4C6A63]">
              <tr>
                <th className="py-2 text-start font-semibold">{t("assessment.student")}</th>
                <th className="py-2 text-start font-semibold">{t("skills.skill")}</th>
                <th className="py-2 text-start font-semibold">{t("assessment.mastery")}</th>
                <th className="py-2 text-start font-semibold">{t("assessment.attempts")}</th>
                <th className="py-2 text-start font-semibold">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-[#E7F2ED]">
                  <td className="py-2.5 font-bold text-[#12302B]">{row.student_username}</td>
                  <td className="py-2.5">{row.skill_name}</td>
                  <td className="py-2.5"><MasteryBar value={asPercent(row.mastery)} width="w-16" /></td>
                  <td className="py-2.5 font-bold">{row.correct_count}/{row.attempts}</td>
                  <td className="py-2.5 text-[#4C6A63]">{STATUS_TEXT[row.status] ?? row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

type SettingsForm = {
  low_threshold: number;
  high_threshold: number;
  required_correct_streak: number;
  min_attempts: number;
  group_size: number;
};

// Section 11 du guide MVP : seuils Low/High, streak requis, minimum de
// tentatives et taille des groupes — lecture pour enseignants/admins,
// modification réservée aux administrateurs (côté backend aussi).
function EngineSettingsPanel() {
  const { data, isPending } = useGetEngineSettings();
  const { mutate: save, isPending: saving } = useUpdateEngineSettings();
  const [form] = Form.useForm<SettingsForm>();
  const canEdit = AuthService.getRole() === "admin";

  useEffect(() => {
    if (data) {
      form.setFieldsValue({
        low_threshold: Math.round(Number(data.low_threshold) * 100),
        high_threshold: Math.round(Number(data.high_threshold) * 100),
        required_correct_streak: data.required_correct_streak,
        min_attempts: data.min_attempts,
        group_size: data.group_size,
      });
    }
  }, [data, form]);

  if (isPending) return <Loading />;

  const handleFinish = (values: SettingsForm) => {
    if (values.group_size < values.min_attempts) {
      message.error("عدد التمارين في المجموعة يجب أن يكون أكبر من أو يساوي الحد الأدنى للمحاولات.");
      return;
    }
    save({
      low_threshold: (values.low_threshold / 100).toFixed(2),
      high_threshold: (values.high_threshold / 100).toFixed(2),
      required_correct_streak: values.required_correct_streak,
      min_attempts: values.min_attempts,
      group_size: values.group_size,
    } as Partial<EngineSettings>);
  };

  return (
    <section className="fatin-panel">
      <h3 className="mb-1 font-extrabold text-[#12302B]">عتبات محرك القرار</h3>
      <p className="mb-4 text-sm text-[#4C6A63]">
        هذه القيم تتحكم في حساب الإتقان ونوع التدخل (القسم 11 من دليل محرك التقييم) — لا تُكتب بشكل ثابت في الكود.
      </p>

      {!canEdit && (
        <div className="mb-4 rounded-xl bg-[#E7F2ED] px-3 py-2 text-sm text-[#0F5C47]">
          القراءة متاحة للمعلمين والمديرين، والتعديل مخصّص للمديرين فقط.
        </div>
      )}

      <Form form={form} layout="vertical" disabled={!canEdit} onFinish={handleFinish}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Form.Item
            name="low_threshold"
            label="حد الإتقان المنخفض (Low) ٪"
            rules={[{ required: true }]}
            tooltip="أقل من هذه النسبة = مستوى منخفض"
          >
            <InputNumber min={1} max={99} addonAfter="٪" style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="high_threshold"
            label="حد الإتقان المرتفع (High) ٪"
            rules={[{ required: true }]}
            tooltip="هذه النسبة أو أعلى = مستوى مرتفع (وهي أيضًا نسبة الإتقان المطلوبة)"
          >
            <InputNumber min={1} max={100} addonAfter="٪" style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="required_correct_streak"
            label="عدد الإجابات الصحيحة المتتالية المطلوبة لتأكيد الإتقان"
            rules={[{ required: true }]}
          >
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="min_attempts"
            label="الحد الأدنى للمحاولات قبل الحكم على الإتقان"
            rules={[{ required: true }]}
          >
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="group_size"
            label="عدد التمارين في مجموعة التقييم"
            rules={[{ required: true }]}
            tooltip="يجب أن يكون أكبر من أو يساوي الحد الأدنى للمحاولات"
          >
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
        </div>
        {canEdit && (
          <button
            type="submit"
            disabled={saving}
            className="mt-2 rounded-full bg-[#0F5C47] px-5 py-2 text-sm font-bold text-white disabled:opacity-60"
          >
            {saving ? "جارٍ الحفظ…" : "حفظ الإعدادات"}
          </button>
        )}
      </Form>
    </section>
  );
}
