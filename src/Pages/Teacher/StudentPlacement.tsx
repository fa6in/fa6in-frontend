import { useState } from "react";
import { Dropdown } from "antd";
import { MoreOutlined, SwapOutlined, UserDeleteOutlined } from "@ant-design/icons";
import {
  useStudentPlacement,
  useTeacherClassrooms,
} from "../../Services/Fatin/useTeacherClasses";
import type { ClassDashboard } from "../../Services/Fatin/types";
import FatinModal from "../../ui/FatinModal";
import { FOCUS } from "./StudentFile/studentFileUi";

export type PlacementMode = "move" | "remove";

/** « ⋮ » d'un élève : le transférer ou le retirer de la classe. */
export function StudentMenu({
  name,
  onPick,
  className = "",
}: {
  name: string;
  onPick: (mode: PlacementMode) => void;
  className?: string;
}) {
  return (
    <Dropdown
      trigger={["click"]}
      placement="bottomLeft"
      menu={{
        onClick: ({ key }) => onPick(key as PlacementMode),
        items: [
          { key: "move", icon: <SwapOutlined />, label: "نقل إلى قسم آخر" },
          { key: "remove", icon: <UserDeleteOutlined />, label: "إزالة من القسم", danger: true },
        ],
      }}
    >
      <button
        type="button"
        aria-label={`خيارات ${name}`}
        // z-10 : au-dessus du lien étiré de la ligne.
        className={`z-10 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xl text-[#4C6A63] hover:bg-[#E3F4EC] hover:text-[#0F5C47] ${FOCUS} ${className}`}
      >
        <MoreOutlined aria-hidden />
      </button>
    </Dropdown>
  );
}

/** Confirmation du transfert ou du retrait. À monter à l'ouverture. */
export function PlacementDialog({
  mode,
  student,
  classroom,
  onClose,
}: {
  mode: PlacementMode;
  student: { id: number; name: string };
  classroom: ClassDashboard["classroom"];
  onClose: () => void;
}) {
  const [targetId, setTargetId] = useState<number | null>(null);
  const place = useStudentPlacement();
  const classrooms = useTeacherClassrooms();
  const others = (classrooms.data ?? []).filter((c) => c.id !== classroom.id);
  const target = others.find((c) => c.id === targetId);

  const close = () => {
    if (!place.isPending) onClose();
  };

  if (mode === "remove") {
    return (
      <FatinModal
        open
        title="إزالة من القسم؟"
        subtitle={student.name}
        okText="إزالة"
        loading={place.isPending}
        onClose={close}
        onOk={() =>
          place.mutate(
            { action: "remove", classroomId: classroom.id, studentId: student.id, success: "تمت إزالة التلميذ من القسم" },
            { onSuccess: onClose },
          )
        }
      >
        <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-[#4C6A63]">
          <li>لن يظهر في القسم <bdi>{classroom.name}</bdi> ولن تتابعه بعد الآن.</li>
          <li>يبقى حسابه وتقدمه، ويمكنه مواصلة الدروس.</li>
        </ul>
      </FatinModal>
    );
  }

  return (
    <FatinModal
      open
      title="نقل إلى قسم آخر"
      subtitle={student.name}
      okText="نقل"
      disableOk={!target}
      loading={place.isPending}
      onClose={close}
      onOk={() =>
        target &&
        place.mutate(
          { action: "add", classroomId: target.id, studentId: student.id, success: `تم نقل التلميذ إلى ${target.name}` },
          { onSuccess: onClose },
        )
      }
    >
      {classrooms.isLoading ? (
        <p className="text-sm text-[#4C6A63]">جارٍ تحميل أقسامك…</p>
      ) : classrooms.isError ? (
        <p role="alert" className="text-sm text-[#B3392F]">تعذر تحميل أقسامك.</p>
      ) : others.length === 0 ? (
        <p className="text-sm leading-relaxed text-[#4C6A63]">
          ليس لديك قسم آخر. النقل إلى قسم معلم آخر من صلاحيات الإدارة.
        </p>
      ) : (
        <fieldset disabled={place.isPending}>
          <legend className="mb-2 text-sm font-bold text-[#12302B]">اختر القسم الجديد</legend>
          <div className="max-h-64 space-y-2 overflow-y-auto p-0.5">
            {others.map((c) => (
              <label
                key={c.id}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${c.id === targetId ? "border-[#0F5C47] bg-[#E3F4EC]" : "border-[#DCE8E3] hover:bg-[#F3F9F6]"}`}
              >
                <input
                  type="radio"
                  name="target-classroom"
                  className="accent-[#0F5C47]"
                  checked={c.id === targetId}
                  onChange={() => setTargetId(c.id)}
                />
                <span className="min-w-0">
                  <b className="block text-[#12302B]"><bdi>{c.name}</bdi></b>
                  <span className="text-sm text-[#4C6A63]">
                    {[c.level_name, c.school].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {target && target.level !== classroom.level && (
            <p role="status" className="mt-3 rounded-xl bg-[#FFF4D6] px-3 py-2 text-sm leading-relaxed text-[#8A5A00]">
              مستوى هذا القسم مختلف ({target.level_name}). ستتغير مواد التلميذ ووحداته إلى مواد هذا المستوى.
            </p>
          )}
        </fieldset>
      )}
    </FatinModal>
  );
}
