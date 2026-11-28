import { motion } from "framer-motion";

const CONFETTI_COLORS = ["#E0A526", "#1B7F5C", "#5AA98C", "#F2CE7A", "#FFFFFF", "#C98A1C"];

/**
 * Pluie de confettis plein écran (comme les pages de résultat d'examen) :
 * chaque pièce tombe du haut vers le bas de la fenêtre avec sa propre
 * vitesse, rotation et délai, pour un effet naturel et non répétitif.
 * `repeat` à false pour une seule chute (bonne réponse), à true pour la
 * pluie continue de l'écran de maîtrise.
 */
export function Confetti({ count = 60, repeat = true, contained = false }: { count?: number; repeat?: boolean; contained?: boolean }) {
  const pieces = Array.from({ length: count });
  return (
    <div
      className={`pointer-events-none fixed inset-x-0 top-0 z-[95] mx-auto h-full overflow-hidden ${contained ? "lg:max-w-4xl" : ""}`}
      aria-hidden
    >
      {pieces.map((_, i) => {
        const left = (i * 53) % 100;
        const delay = (i % 20) * 0.1;
        const duration = 2.6 + (i % 5) * 0.4;
        const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        const isCircle = i % 3 === 0;
        const size = 6 + (i % 4) * 2;
        const rotateTo = i % 2 === 0 ? 360 : -360;
        const drift = ((i % 7) - 3) * 18;
        return (
          <motion.span
            key={i}
            className={isCircle ? "absolute rounded-full" : "absolute rounded-[2px]"}
            style={{ left: `${left}%`, width: size, height: isCircle ? size : size * 1.7, background: color }}
            initial={{ y: "-10vh", x: 0, opacity: 0, rotate: 0 }}
            animate={{ y: "110vh", x: drift, opacity: [0, 1, 1, 0.9, 0], rotate: rotateTo }}
            transition={{ duration, delay, ease: "linear", repeat: repeat ? Infinity : 0, repeatDelay: 1.2 }}
          />
        );
      })}
    </div>
  );
}
