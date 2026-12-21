import { motion } from "framer-motion";
import { PiBookOpenTextFill, PiCheckBold, PiCompassFill, PiPencilSimpleLineFill, PiSparkleFill } from "react-icons/pi";

const ICONS = [PiBookOpenTextFill, PiSparkleFill, PiPencilSimpleLineFill, PiCompassFill];

/**
 * Piste de progression façon "sentier" : chaque étape est un médaillon
 * relié par un trait, pas une barre de chargement classique. Les boutons
 * "rappel" (règle/exemple) restent câblés sur `onShowReminder` sans
 * toucher au Decision Engine.
 */
export function ExplorerTrail({
  labels,
  done,
  current,
  loadingReminder,
  onShowReminder,
}: {
  labels: string[];
  done: boolean[];
  current: number;
  loadingReminder: "rule" | "example" | null;
  onShowReminder: (type: "rule" | "example") => void;
}) {
  return (
    <div className="relative mt-5 flex items-start justify-between px-1" dir="rtl">
      <div className="absolute right-[9%] top-[17px] left-[9%] h-[3px] rounded-full bg-white/20" />
      <motion.div
        className="absolute top-[17px] right-[9%] h-[3px] rounded-full bg-gradient-to-l from-[#F2CE7A] to-[#E0A526]"
        initial={false}
        animate={{ width: `${(Math.max(current, done.filter(Boolean).length - 1) / (labels.length - 1)) * 82}%` }}
        transition={{ duration: 0.45, ease: "easeOut" }}
      />
      {labels.map((label, index) => {
        const isDone = done[index];
        const isCurrent = index === current && !isDone;
        const type: "rule" | "example" | null = index === 0 ? "rule" : index === 1 ? "example" : null;
        const Icon = ICONS[index];
        const isLoading = type !== null && loadingReminder === type;
        const dot = (
          <motion.div
            className={`relative z-10 grid h-9 w-9 place-items-center rounded-full border-2 text-[15px] shadow-sm ${
              isDone
                ? "border-secondary-color bg-secondary-color text-white"
                : isCurrent
                  ? "border-white bg-white text-main-deep"
                  : "border-white/30 bg-main-deep/40 text-white/60"
            }`}
            animate={isCurrent ? { scale: [1, 1.12, 1] } : { scale: 1 }}
            transition={isCurrent ? { duration: 1.6, repeat: Infinity, ease: "easeInOut" } : {}}
          >
            {isDone ? <PiCheckBold /> : <Icon />}
          </motion.div>
        );
        return (
          <div key={`${label}-${index}`} className="flex w-12 flex-col items-center gap-1.5" dir="rtl">
            {type ? (
              <button type="button" onClick={() => onShowReminder(type)} disabled={isLoading} className="disabled:opacity-60">
                {dot}
              </button>
            ) : (
              dot
            )}
            <span className={`whitespace-nowrap text-[10px] font-bold ${isCurrent ? "text-white" : "text-white/70"}`}>
              {isLoading ? "..." : label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
