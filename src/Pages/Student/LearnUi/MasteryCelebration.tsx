import { motion } from "framer-motion";
import { PiCompassFill } from "react-icons/pi";
import type { SubmitResult } from "../../../Services/Fatin/types";
import { Chip, PrimaryButton, SecondaryButton, pct } from "../fatinStudentUi";
import { Confetti } from "./Confetti";

export function MasteryCelebration({
  result,
  onNextSkill,
  onBackToMap,
}: {
  result: SubmitResult;
  onNextSkill: (skillId: number) => void;
  onBackToMap: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-main-deep/85 p-4 backdrop-blur-sm" dir="rtl">
      <Confetti />
      <motion.div
        initial={{ opacity: 0, scale: 0.85, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
        className="relative z-10 flex w-full max-w-[360px] flex-col items-stretch gap-4 rounded-[28px] bg-white p-7 text-center shadow-2xl"
      >
        <motion.span
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 280, damping: 14, delay: 0.15 }}
          className="relative z-10 mx-auto grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-secondary-color to-[#C98A1C] text-3xl text-white shadow-lg"
        >
          <PiCompassFill />
        </motion.span>
        <div className="relative z-10">
          <div className="text-xl font-extrabold text-ink">وصلت إلى وجهتك!</div>
          <p className="mt-1 text-sm text-muted">أتقنت هذه المهارة وأصبحت أقرب لهدفك</p>
        </div>
        <div className="relative z-10 flex flex-wrap justify-center gap-2">
          <Chip bg="#E3F4EC" fg="#1B7F5C">إتقان {pct(result.progress.mastery)}٪</Chip>
          <Chip bg="#E3F4EC" fg="#1B7F5C">{result.progress.consecutive_correct} متتالية</Chip>
          {!!result.points && <Chip bg="#FFF4D6" fg="#8A5A00">+{result.points} نقطة</Chip>}
        </div>
        <div className="relative z-10 flex flex-col gap-2 pt-1">
          {result.next_skill ? (
            <>
              <div className="text-sm text-muted">المحطة التالية في رحلتك: {result.next_skill.name}</div>
              <PrimaryButton onClick={() => onNextSkill(result.next_skill!.id)}>تابع الرحلة ←</PrimaryButton>
            </>
          ) : (
            <div className="text-sm text-muted">أكملت كل المهارات المتاحة حاليًا</div>
          )}
          <SecondaryButton onClick={onBackToMap}>العودة إلى الخريطة</SecondaryButton>
        </div>
      </motion.div>
    </div>
  );
}
