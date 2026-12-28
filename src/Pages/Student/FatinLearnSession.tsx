import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { message } from "antd";
import { AnimatePresence, motion } from "framer-motion";
import {
  PiArrowUDownLeftBold,
  PiArrowLeftBold,
  PiBookOpenTextFill,
  PiCheckCircleBold,
  PiLightbulbFilamentFill,
  PiPencilSimpleLineFill,
  PiSparkleFill,
} from "react-icons/pi";
import api from "../../Auth-service/axios";
import { API_ENDPOINTS } from "../../api/endpoints";
import { unwrapList } from "../../api/unwrapList";
import { useNextAction, useSkillMap, useSubmitAnswer } from "../../Services/Fatin/useStudentLearning";
import { apiErrorText } from "../../Services/Fatin/apiErrorText";
import type { InterventionStep, NextAction, SessionChunk, SessionContext, SubmitResult } from "../../Services/Fatin/types";
import { useFatinChrome } from "../../ui/FatinChrome";
import { BottomSheet, EmptyNote, ERROR_COLOR, ERROR_LABEL, Loading, PrimaryButton, SecondaryButton, pct } from "./fatinStudentUi";
import { CircularTimer } from "./LearnUi/CircularTimer";
import { ExplorerTrail } from "./LearnUi/ExplorerTrail";
import { MasteryCelebration } from "./LearnUi/MasteryCelebration";
import { timeGradientBackground } from "./LearnUi/timeColor";

type Preload = { skillId: number; chunk: SessionChunk | null; session: SessionContext };

// Rappel (règle ou exemple) affiché en plein écran via les boutons "قاعدة"/
// "مثال" du bandeau, ou "أعد القاعدة" après une mauvaise réponse. L'image
// n'est connue que lorsqu'on dispose du chunk complet (cache local ou
// requête à la demande) ; le feedback de /answer/ ne renvoie que le texte
// de la règle, donc `image` reste `null` dans ce cas précis.
type Reminder = { title: string; content: string; image: string | null };

type Sheet =
  // targetSkillId : renvoi décidé côté Front (skill verrouillée par un prérequis
  // non maîtrisé) ; absent quand c'est le Decision Engine qui redirige.
  | { kind: "redirect"; skillName: string; attempts?: number; mastery?: number; reason?: string; targetSkillId?: number }
  | { kind: "mastered"; result: SubmitResult };

// Délai avant le passage automatique au prérequis (le temps de lire l'annonce).
const REDIRECT_DELAY_MS = 4000;

const STEPS = ["قاعدة", "مثال", "تمارين", "تطبيق"];

const CHUNK_TITLE: Record<string, string> = {
  rule: "القاعدة",
  example: "مثال",
  error: "خطأ شائع",
  hint: "تلميح",
  real_life: "تطبيق",
};

const CORRECT_MESSAGES = ["أحسنت! واصل هكذا!", "رائع! تتقدّم بشكل ممتاز!", "ممتاز! إجابة صحيحة!", "عمل رائع!"];

function pickMessage(list: string[]) {
  return list[Math.floor(Math.random() * list.length)];
}

function stepState(session: SessionContext, chunk: SessionChunk | null) {
  const p = session.progress;
  const mastered = p.status === "mastered";
  const required = session.skill.required_consecutive_correct || 1;
  const practiceDone = p.consecutive_correct >= required || mastered;
  const done = [p.rule_seen, p.example_seen, practiceDone, mastered];
  let current = 3;
  if (!mastered && chunk) {
    if (chunk.chunk_type === "rule") current = 0;
    else if (chunk.chunk_type === "example") current = 1;
    else current = 2;
  }
  return { done, current };
}

// Écrans S4 → S7 du design : séance pilotée par le Decision Engine
// (next-action), avec fiche d'erreur, redirection vers un prérequis et
// célébration de la maîtrise. Thème visuel "رحلة المستكشف" : la session
// se présente comme un sentier, pas une suite de cartes neutres.
export default function FatinLearnSession() {
  const { skillId: rawSkillId } = useParams();
  const skillId = Number(rawSkillId);
  const navigate = useNavigate();
  const location = useLocation();
  const navState = location.state as { preload?: Preload; unitId?: number } | null;
  const preload = navState?.preload;

  const nextAction = useNextAction();
  const submit = useSubmitAnswer();
  const [chunk, setChunk] = useState<SessionChunk | null>(null);
  const [session, setSession] = useState<SessionContext | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [answer, setAnswer] = useState("");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [reminder, setReminder] = useState<Reminder | null>(null);
  const [answerFlash, setAnswerFlash] = useState<"correct" | "wrong" | null>(null);
  const [wrongFeedback, setWrongFeedback] = useState<SubmitResult["feedback"]>(null);
  const [intervention, setIntervention] = useState<Pick<InterventionStep, "error_type" | "step_index" | "steps_total"> | null>(null);
  // Mémorise la règle et l'exemple (texte + image) dès qu'ils sont affichés,
  // pour permettre d'y revenir via les étapes "قاعدة"/"مثال" du bandeau
  // même après être passé à la suite. Si la skill est ouverte alors que la
  // règle/l'exemple a déjà été vu(e) lors d'une session précédente
  // (rule_seen/example_seen côté Backend), ce cache local est vide : on va
  // alors le chercher à la demande via l'API (lecture seule, ouverte à tout
  // utilisateur authentifié) plutôt que de dépendre du Decision Engine qui
  // ne le sert plus spontanément.
  const [ruleChunk, setRuleChunk] = useState<Reminder | null>(null);
  const [exampleChunk, setExampleChunk] = useState<Reminder | null>(null);
  const [loadingReminder, setLoadingReminder] = useState<"rule" | "example" | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(Date.now());
  const pendingRedirect = useRef<Extract<NextAction, { action: "redirect_to_prerequisite" }> | null>(null);

  // Verrou par prérequis : la carte de l'unité indique les skills préalables
  // non maîtrisées. Si l'unité est connue dès l'arrivée (depuis la carte),
  // on vérifie AVANT de demander du contenu au Decision Engine ; sinon on
  // vérifie dès que la séance révèle l'unité (accueil, notification, URL…).
  const entryUnitId = preload ? undefined : navState?.unitId;
  const checkUnitId = session?.breadcrumb.unit_id ?? entryUnitId;
  const skillMap = useSkillMap(checkUnitId);
  const blockingPrerequisites = useMemo(() => {
    const entry = skillMap.data?.lessons.flatMap((lesson) => lesson.skills).find((item) => item.id === skillId);
    return entry && entry.status === "locked" ? entry.locked_by : [];
  }, [skillMap.data, skillId]);
  const gateReady = !entryUnitId || skillMap.isFetched;
  const started = useRef(false);

  useFatinChrome({ subtitle: session ? session.skill.name : "" });

  const showChunk = useCallback(
    (
      next: SessionChunk | null,
      context: SessionContext,
      interventionStep?: Pick<InterventionStep, "error_type" | "step_index" | "steps_total"> | null,
    ) => {
      setChunk(next);
      setSession(context);
      setAnswer("");
      setShowHint(false);
      setReminder(null);
      setWrongFeedback(null);
      setIntervention(interventionStep ?? context.intervention ?? null);
      if (next?.chunk_type === "rule") setRuleChunk({ title: "القاعدة", content: next.content, image: next.image });
      else if (next?.chunk_type === "example") setExampleChunk({ title: "مثال", content: next.content, image: next.image });
      setLoaded(true);
      startedAt.current = Date.now();
      setElapsed(0);
    },
    [],
  );

  // Affiche la règle/l'exemple mis en cache, ou va le chercher si
  // l'onboarding de cette skill est déjà passé (rule_seen/example_seen) et
  // qu'on ne l'a donc jamais reçu pendant cette session.
  const showReminder = useCallback(
    (type: "rule" | "example", silent = false) => {
      const cache = type === "rule" ? ruleChunk : exampleChunk;
      const setCache = type === "rule" ? setRuleChunk : setExampleChunk;
      if (cache) {
        setReminder(cache);
        return;
      }
      setLoadingReminder(type);
      api
        .get(API_ENDPOINTS.skills.chunks, { params: { skill: skillId, chunk_type: type } })
        .then(({ data }) => {
          const found = unwrapList<SessionChunk>(data)[0];
          if (found) {
            const entry = { title: type === "rule" ? "القاعدة" : "مثال", content: found.content, image: found.image };
            setCache(entry);
            setReminder(entry);
          } else if (!silent) {
            message.warning(type === "rule" ? "لا توجد قاعدة مسجّلة لهذه المهارة." : "لا يوجد مثال مسجّل لهذه المهارة.");
          }
        })
        .catch((error) => !silent && message.error(apiErrorText(error)))
        .finally(() => setLoadingReminder(null));
    },
    [ruleChunk, exampleChunk, skillId],
  );

  const { mutate: fetchNext } = nextAction;
  const loadNext = useCallback(() => {
    fetchNext(skillId, {
      onSuccess: (data) => {
        if (data.action === "redirect_to_prerequisite") {
          pendingRedirect.current = data;
          setLoaded(true);
          setSheet({ kind: "redirect", skillName: data.new_skill.name, attempts: data.previous_skill.attempts, mastery: data.previous_skill.mastery, reason: data.new_skill.reason });
          return;
        }
        setSheet(null);
        showChunk(data.chunk, data.session, data.intervention);
      },
      onError: (error) => {
        setLoaded(true);
        message.error(apiErrorText(error));
      },
    });
  }, [fetchNext, skillId, showChunk]);

  // Arrivée sur la page : contenu déjà servi par une redirection, sinon
  // on demande au Decision Engine quoi afficher.
  useEffect(() => {
    setSheet(null);
    setLoaded(false);
    setRuleChunk(null);
    setExampleChunk(null);
    setLoadingReminder(null);
    pendingRedirect.current = null;
    started.current = false;
    ruleOnEntry.current = true;
  }, [skillId]);

  // À chaque entrée dans une skill, l'élève voit d'abord la règle (même si le
  // Decision Engine l'a déjà servie lors d'une séance précédente et passe
  // directement aux exercices), puis revient au contenu servi.
  const ruleOnEntry = useRef(true);
  useEffect(() => {
    if (!loaded || !chunk || sheet || !ruleOnEntry.current) return;
    ruleOnEntry.current = false;
    if (chunk.chunk_type !== "rule") showReminder("rule", true);
  }, [loaded, chunk, sheet, showReminder]);

  // L'élève n'a pas le choix : skill verrouillée -> renvoi vers le premier
  // prérequis manquant ; sinon chargement normal du contenu.
  useEffect(() => {
    if (blockingPrerequisites.length) {
      const target = blockingPrerequisites[0];
      setLoaded(true);
      setSheet((prev) =>
        prev?.kind === "redirect" && prev.targetSkillId === target.id
          ? prev
          : { kind: "redirect", skillName: target.name, targetSkillId: target.id, reason: "هذه المهارة مرتبطة بمهارة سابقة لم تتقنها بعد، يجب إتقانها أولًا." },
      );
      return;
    }
    if (started.current || !gateReady) return;
    started.current = true;
    if (preload && preload.skillId === skillId) showChunk(preload.chunk, preload.session);
    else loadNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillId, gateReady, blockingPrerequisites]);

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Retour au parcours de la matière de cette skill.
  const subjectId = session?.breadcrumb.subject_id ?? skillMap.data?.subject.id;
  const mapPath = subjectId ? `/?subject=${subjectId}` : "/";

  const check = () => {
    if (!chunk || !answer.trim() || submit.isPending || answerFlash) return;
    submit.mutate(
      { chunk_id: chunk.id, answer: answer.trim(), time_taken: Math.round((Date.now() - startedAt.current) / 1000) },
      {
        onSuccess: (result) => {
          setSession(result.session);
          setIntervention(result.session.intervention ?? null);
          if (result.mastered_now) {
            setSheet({ kind: "mastered", result });
            return;
          }
          if (result.redirect) {
            setSheet({ kind: "redirect", skillName: result.redirect.skill.name, attempts: result.redirect.attempts, mastery: result.redirect.mastery, reason: result.redirect.reason });
            return;
          }
          if (result.is_correct) {
            message.success(pickMessage(CORRECT_MESSAGES));
            setWrongFeedback(null);
            // Laisse le temps de voir le halo vert avant de passer à la
            // suite (sinon la transition est trop brutale).
            setAnswerFlash("correct");
            window.setTimeout(() => {
              setAnswerFlash(null);
              loadNext();
            }, 700);
          } else {
            setWrongFeedback(result.feedback);
            // Pas d'avancée automatique sur une mauvaise réponse : la
            // remédiation (catégorie d'erreur + règle/exemple) doit rester
            // affichée jusqu'à ce que l'élève clique lui-même sur "استمرار".
            setAnswerFlash("wrong");
          }
        },
        onError: (error) => message.error(apiErrorText(error)),
      },
    );
  };

  // Retour au prérequis décidé par le Decision Engine : l'élève n'a pas le
  // choix. next-action renvoie la règle du prérequis, qu'on transmet à la
  // page suivante pour qu'elle l'affiche en premier. Garde-fou contre le
  // double déclenchement (minuterie + clic sur "انتقل الآن").
  const redirecting = useRef(false);
  const goToPrerequisite = () => {
    if (redirecting.current) return;
    redirecting.current = true;
    if (sheet?.kind === "redirect" && sheet.targetSkillId) {
      navigate(`/learn/${sheet.targetSkillId}`);
      return;
    }
    const open = (data: Extract<NextAction, { action: "redirect_to_prerequisite" }>) =>
      navigate(`/learn/${data.new_skill.id}`, {
        state: { preload: { skillId: data.new_skill.id, chunk: data.chunk, session: data.session } },
      });
    if (pendingRedirect.current) {
      open(pendingRedirect.current);
      return;
    }
    fetchNext(skillId, {
      onSuccess: (data) => (data.action === "redirect_to_prerequisite" ? open(data) : (setSheet(null), showChunk(data.chunk, data.session))),
      onError: (error) => {
        redirecting.current = false;
        message.error(apiErrorText(error));
      },
    });
  };

  // Passage automatique au prérequis quelques secondes après l'annonce.
  const isRedirectSheet = sheet?.kind === "redirect";
  useEffect(() => {
    if (!isRedirectSheet) return;
    redirecting.current = false;
    const timer = window.setTimeout(goToPrerequisite, REDIRECT_DELAY_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRedirectSheet, skillId]);

  if (!loaded) return <Loading />;

  const isPractice = chunk?.chunk_type === "practice";
  const options = chunk?.options?.filter(Boolean) ?? [];
  const steps = session ? stepState(session, chunk) : null;
  const threshold = session?.skill.mastery_threshold ?? 0.8;
  const progress = session?.progress;
  const remaining = chunk?.time_limit ? Math.max(0, chunk.time_limit - elapsed) : null;
  const timeFraction = remaining !== null && chunk?.time_limit ? Math.max(0, Math.min(1, remaining / chunk.time_limit)) : 1;
  const timeWarn = remaining !== null && remaining <= 10;

  const footerAction = !chunk ? (
    <SecondaryButton className="w-full" onClick={() => navigate(mapPath)}>
      العودة إلى مساري
    </SecondaryButton>
  ) : reminder ? (
    <PrimaryButton className="w-full" onClick={() => setReminder(null)}>
      {isPractice ? "عودة إلى التمرين" : "متابعة"}
    </PrimaryButton>
  ) : isPractice ? (
    <motion.button
      type="button"
      onClick={
        answerFlash === "wrong"
          ? () => {
              setAnswerFlash(null);
              setWrongFeedback(null);
              loadNext();
            }
          : check
      }
      disabled={answerFlash === "wrong" ? nextAction.isPending : !answer.trim() || submit.isPending || !!answerFlash}
      animate={{
        backgroundColor: answerFlash === "correct" ? "#1B7F5C" : answerFlash === "wrong" ? "#E0745A" : "#17A673",
        borderBottomColor: answerFlash === "correct" ? "#145E45" : answerFlash === "wrong" ? "#B84F38" : "#0F7A54",
      }}
      whileTap={answerFlash === "correct" || submit.isPending ? undefined : { scale: 0.98, borderBottomWidth: 2 }}
      transition={{ duration: 0.25 }}
      className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl border-b-[5px] px-5 text-[18px] font-extrabold text-white shadow-lg disabled:opacity-50"
    >
      {submit.isPending ? (
        "جارٍ التحقق..."
      ) : answerFlash === "correct" ? (
        <>
          <PiCheckCircleBold className="text-xl" aria-hidden /> إجابة صحيحة
        </>
      ) : answerFlash === "wrong" ? (
        nextAction.isPending ? (
          "..."
        ) : (
          <>
            استمرار <PiArrowLeftBold className="text-lg" aria-hidden />
          </>
        )
      ) : (
        <>
          تحقق من الإجابة <PiArrowLeftBold className="text-lg" aria-hidden />
        </>
      )}
    </motion.button>
  ) : (
    <PrimaryButton className="w-full" onClick={loadNext} disabled={nextAction.isPending}>
      {nextAction.isPending ? "..." : "التالي في الرحلة ←"}
    </PrimaryButton>
  );

  return (
    <div className="flex min-h-screen flex-col bg-surface" dir="rtl">
      {/* Sentier du haut : dégradé profond, piste de progression, chrono.
          Défile avec le contenu (pas sticky) pour ne pas monopoliser la
          hauteur d'écran sur mobile ; seule la barre d'action reste fixe. */}
      <header className="z-20 lg:sticky lg:top-0">
        <div className="mx-auto lg:max-w-4xl lg:px-7 lg:pt-5">
          <div className="shadow-md lg:rounded-[22px]">
            <div className="relative overflow-hidden bg-gradient-to-br from-main-deep via-main-deep to-main-color px-4 py-4 text-white lg:rounded-[22px]">
              <div
                className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/5"
              aria-hidden
            />
            <div className="relative flex flex-col gap-3 lg:flex-row-reverse lg:items-center lg:justify-between lg:gap-6">
              {progress && (
                <div className="shrink-0 lg:w-56">
                  <div className="flex items-center justify-between text-[11px] text-white/80">
                    <span>{pct(progress.mastery)}٪ / الهدف {pct(threshold)}٪</span>
                    <span>مستوى الإتقان</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-l from-secondary-color to-[#F2CE7A]"
                      initial={false}
                      animate={{ width: `${Math.min(100, pct(progress.mastery))}%` }}
                      transition={{ duration: 0.5, ease: "easeOut" }}
                    />
                  </div>
                  <div className="mt-0.5 text-[10px] text-white/70">
                    صحيحة متتالية: {progress.consecutive_correct} من {session?.skill.required_consecutive_correct}
                  </div>
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-bold text-white/70">
                  {session
                    ? `${session.breadcrumb.subject_name} › ${session.breadcrumb.unit_code} › ${session.breadcrumb.lesson_code.split("-").pop()}`
                    : "مساري"}
                </p>
                <h1 className="mt-0.5 line-clamp-2 text-[17px] leading-snug font-extrabold lg:text-[21px]">{session ? session.skill.name : "جلسة تعلّم"}</h1>
              </div>
            </div>

              {steps && (
                <ExplorerTrail
                  labels={STEPS}
                  done={steps.done}
                  current={steps.current}
                  loadingReminder={loadingReminder}
                  onShowReminder={showReminder}
                />
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-3 px-4 pb-2 pt-4 lg:mx-auto lg:max-w-4xl lg:px-7">
        {/* Si le backend sert la règle/l'exemple (onboarding) alors qu'une
            intervention est active en parallèle (incohérence connue côté
            Decision Engine), on masque le bandeau plutôt que d'afficher un
            contenu contradictoire : "مراجعة: ..." à côté de "القاعدة". */}
        {intervention && chunk?.chunk_type !== "rule" && chunk?.chunk_type !== "example" && (
          <div
            className="flex items-center justify-between rounded-2xl px-4 py-2.5"
            style={{ background: `${ERROR_COLOR[intervention.error_type]}14`, border: `1px solid ${ERROR_COLOR[intervention.error_type]}55` }}
          >
            <div className="flex items-center gap-2">
              <PiArrowUDownLeftBold className="text-base" style={{ color: ERROR_COLOR[intervention.error_type] }} aria-hidden />
              <span className="text-[13px] font-extrabold" style={{ color: ERROR_COLOR[intervention.error_type] }}>
                مراجعة: {ERROR_LABEL[intervention.error_type]}
              </span>
            </div>
            <span className="text-[12px] font-bold text-muted">
              الخطوة {intervention.step_index} من {intervention.steps_total}
            </span>
          </div>
        )}

        {!chunk && session && <EmptyNote>لا يوجد محتوى لهذه الخطوة بعد. سيضيفه المعلم قريبًا.</EmptyNote>}

        <AnimatePresence mode="wait">
          {chunk && (
            <motion.div
              key={`${chunk.id}-${reminder ? "reminder" : "content"}`}
              initial={{ opacity: 0, y: 16, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="flex flex-col gap-3"
            >
              {reminder ? (
                <section className="rounded-[22px] bg-white p-5 shadow-card ring-1 ring-line/60">
                  <div className="text-[13px] font-bold text-muted">{reminder.title}</div>
                  <p className="mt-2 whitespace-pre-line text-lg leading-relaxed" dir="auto">
                    {reminder.content}
                  </p>
                  {reminder.image && (
                    <img src={reminder.image} alt="صورة توضيحية" className="mx-auto mt-3 max-h-[26rem] w-full rounded-xl border border-line object-contain" />
                  )}
                </section>
              ) : isPractice ? (
                <motion.section
                  animate={
                    answerFlash === "correct"
                      ? { boxShadow: "0 0 0 2.5px #1B7F5C" }
                      : answerFlash === "wrong"
                        ? { boxShadow: "0 0 0 2.5px #D68468" }
                        : { boxShadow: "0 0 0 0px rgba(0,0,0,0)" }
                  }
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden rounded-[22px] bg-white shadow-card ring-1 ring-line/60"
                >
                  <motion.div
                    animate={{ backgroundColor: timeGradientBackground(timeFraction) }}
                    transition={{ duration: 0.3, ease: "linear" }}
                    className="flex items-center justify-between px-4 py-3 text-[13px] font-bold text-main-deep"
                  >
                    <span className="flex items-center gap-1.5">
                      <PiPencilSimpleLineFill aria-hidden />
                      {chunk.title || "تمرين"}
                    </span>
                    {remaining !== null && chunk.time_limit && (
                      <CircularTimer remaining={remaining} total={chunk.time_limit} warn={timeWarn} variant="light" />
                    )}
                  </motion.div>
                  <div className={`p-5 ${chunk.image ? "lg:grid lg:grid-cols-2 lg:items-center lg:gap-6" : ""}`}>
                    {chunk.image && (
                      <img
                        src={chunk.image}
                        alt={chunk.title || "صورة التمرين"}
                        className="mx-auto max-h-[26rem] w-full rounded-xl border border-line object-contain lg:order-2"
                      />
                    )}
                    <div className={chunk.image ? "lg:order-1" : ""}>
                      <div className="my-2 whitespace-pre-line text-center text-[26px] font-extrabold text-ink lg:text-right" dir="auto">
                        {chunk.content}
                      </div>
                      {options.length ? (
                        <div className="mt-4 flex flex-col gap-2.5">
                          {options.map((option) => {
                            const selected = answer === option;
                            const showResult = selected && answerFlash;
                            return (
                              <motion.button
                                key={option}
                                type="button"
                                whileTap={{ scale: 0.98 }}
                                onClick={() => setAnswer(option)}
                                disabled={!!answerFlash}
                                className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 text-lg transition-colors ${
                                  showResult === "correct"
                                    ? "border-main-color bg-[#E3F4EC] font-extrabold text-main-deep"
                                    : showResult === "wrong"
                                      ? "border-[#D68468] bg-[#FBF0EC] font-extrabold text-[#8A5340]"
                                      : selected
                                        ? "border-main-color bg-[#E3F4EC] font-extrabold text-main-deep"
                                        : "border-line bg-white font-semibold text-ink"
                                }`}
                              >
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-current" aria-hidden>
                                  {selected && <span className="h-3 w-3 rounded-full bg-current" />}
                                </span>
                                <span dir="auto">{option}</span>
                              </motion.button>
                            );
                          })}
                        </div>
                      ) : (
                        <input
                          className="fatin-field mt-4 text-center text-xl"
                          dir="auto"
                          disabled={!!answerFlash}
                          value={answer}
                          onChange={(event) => setAnswer(event.target.value)}
                          onKeyDown={(event) => event.key === "Enter" && check()}
                          placeholder="إجابتك"
                        />
                      )}
                    </div>
                  </div>
                </motion.section>
              ) : (
                <section className="rounded-[22px] bg-white p-5 shadow-card ring-1 ring-line/60">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-muted">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-[#E7F2ED] text-base text-main-deep" aria-hidden>
                      {chunk.chunk_type === "rule" ? <PiBookOpenTextFill /> : <PiSparkleFill />}
                    </span>
                    {chunk.title || CHUNK_TITLE[chunk.chunk_type]}
                  </div>
                  {chunk.content.split("\n").filter((line) => line.trim()).length > 1 ? (
                    <ul className="mt-3 space-y-2" dir="auto">
                      {chunk.content
                        .split("\n")
                        .filter((line) => line.trim())
                        .map((line, index) => (
                          <li key={index} className="flex items-start gap-2.5 text-lg leading-relaxed">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary-color" aria-hidden />
                            {line}
                          </li>
                        ))}
                    </ul>
                  ) : (
                    <p className="mt-3 whitespace-pre-line text-lg leading-relaxed" dir="auto">
                      {chunk.content}
                    </p>
                  )}
                  {chunk.image && (
                    <div className="mt-4 overflow-hidden rounded-xl border border-line bg-surface">
                      <img src={chunk.image} alt={chunk.title || "صورة توضيحية"} className="mx-auto max-h-[26rem] w-full object-contain" />
                    </div>
                  )}
                </section>
              )}

              {isPractice && wrongFeedback && (
                <section className="rounded-2xl border-[1.5px] border-[#D68468]/50 bg-[#FBF0EC] p-4">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-[#8A5340]">
                    <PiLightbulbFilamentFill aria-hidden />
                    لماذا كانت هذه الإجابة غير صحيحة؟
                  </div>
                  {wrongFeedback.message && (
                    <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed" dir="auto">
                      {wrongFeedback.message}
                    </p>
                  )}
                  {wrongFeedback.rule && (
                    <p className="mt-2 whitespace-pre-line text-sm text-muted" dir="auto">
                      <span className="font-bold">القاعدة: </span>
                      {wrongFeedback.rule}
                    </p>
                  )}
                  {wrongFeedback.example && (
                    <p className="mt-2 whitespace-pre-line text-sm text-muted" dir="auto">
                      <span className="font-bold">مثال: </span>
                      {wrongFeedback.example}
                    </p>
                  )}
                </section>
              )}

              {isPractice && session?.hint && !reminder && (
                showHint ? (
                  <div className="rounded-2xl border-[1.5px] border-dashed border-[#B9776A] bg-white px-4 py-3 text-sm">تلميح: {session.hint}</div>
                ) : (
                  <button type="button" onClick={() => setShowHint(true)} className="flex items-center gap-1.5 self-start text-sm font-bold text-[#8A5A00]">
                    <PiLightbulbFilamentFill aria-hidden /> عرض التلميح
                  </button>
                )
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Zone d'action dans le flux normal de la page (pas fixed/sticky) :
          apparaît juste après le contenu de l'exercice, suit le défilement
          naturel de .student-frame comme le reste de la page. */}
      <div className="px-4 pb-24 pt-2 lg:mx-auto lg:max-w-4xl lg:px-7 lg:pb-6">{footerAction}</div>

      {sheet?.kind === "redirect" && (
        <BottomSheet>
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary-color text-lg text-white">
              <PiArrowUDownLeftBold />
            </span>
            <div>
              <div className="text-sm text-muted">تحتاج أولًا إلى إتقان:</div>
              <div className="text-[19px] font-extrabold">{sheet.skillName}</div>
            </div>
          </div>
          <p className="text-[15px] leading-relaxed text-muted">
            {sheet.attempts !== undefined && sheet.mastery !== undefined
              ? `${sheet.attempts} محاولات بإتقان ${pct(sheet.mastery)}٪ — سنراجع الأساس أولًا ثم نعود إلى هنا.`
              : "سنتقن الأساس أولًا ثم نعود إلى هنا."}
          </p>
          {sheet.reason && <p className="text-sm leading-relaxed text-muted" dir="auto">{sheet.reason}</p>}
          <PrimaryButton className="w-full" onClick={goToPrerequisite} disabled={nextAction.isPending}>
            انتقل الآن
          </PrimaryButton>
        </BottomSheet>
      )}

      {sheet?.kind === "mastered" && (
        <MasteryCelebration
          result={sheet.result}
          onNextSkill={(nextSkillId) => navigate(`/learn/${nextSkillId}`, { state: { unitId: sheet.result.next_skill?.unit_id } })}
          onBackToMap={() => navigate(mapPath)}
        />
      )}
    </div>
  );
}
