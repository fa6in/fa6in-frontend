import { motion } from "framer-motion";
import { timeGradientColor } from "./timeColor";

/**
 * Compte à rebours par exercice (remaining/total issus de `chunk.time_limit`),
 * remis à zéro à chaque nouveau chunk — comportement identique à l'ancien
 * indicateur texte "X ثانية", habillé en anneau de progression. La couleur
 * de l'anneau suit un dégradé continu (vert → jaune → rouge) au lieu de
 * sauter entre paliers figés, pour un retour visuel vivant en continu.
 */
export function CircularTimer({ remaining, total, warn, variant = "dark" }: { remaining: number; total: number; warn?: boolean; variant?: "dark" | "light" }) {
  const fraction = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
  const circumference = 2 * Math.PI * 18;
  const trackColor = variant === "light" ? "#FFFFFF" : "rgba(255,255,255,0.22)";
  const textColor = variant === "light" ? "#0F5C47" : "#fff";
  const fillColor = timeGradientColor(fraction);

  return (
    <motion.div
      className="relative grid h-12 w-12 shrink-0 place-items-center"
      aria-label={`الوقت المتبقي: ${remaining} ثانية`}
      animate={warn ? { scale: [1, 1.08, 1] } : { scale: 1 }}
      transition={warn ? { duration: 0.9, repeat: Infinity, ease: "easeInOut" } : {}}
    >
      <svg viewBox="0 0 40 40" className="h-12 w-12 -rotate-90">
        <circle cx="20" cy="20" r="18" fill="none" stroke={trackColor} strokeWidth="3" />
        <motion.circle
          cx="20"
          cy="20"
          r="18"
          fill="none"
          stroke={fillColor}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: circumference * (1 - fraction) }}
          transition={{ duration: 0.4, ease: "linear" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center leading-none" style={{ color: textColor }}>
        <span className="text-[14px] font-extrabold tabular-nums">{remaining}</span>
        <span className="text-[7px] font-bold opacity-80">ثانية</span>
      </div>
    </motion.div>
  );
}
