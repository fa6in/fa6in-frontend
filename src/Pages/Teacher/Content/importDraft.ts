// Lecture d'un dossier type "M1AF" (manuel scolaire numérisé : un .json +
// un sous-dossier images/) en brouillon local (en mémoire, aucun appel
// réseau) avant révision par l'enseignant. Le champ `image` de chaque
// chunk référence un chemin relatif (ex. "images/M1AF-u1-l1-s1-c1.jpg") ;
// ce chemin est résolu contre les fichiers du même dossier choisi par
// l'enseignant (voir `resolveImage` dans ImportUnitPage.tsx).

import type { ChunkType } from "../../../Services/Fatin/types";

const CHUNK_TYPE_VALUES: ChunkType[] = ["rule", "example", "practice", "error", "hint", "real_life"];

function asChunkType(value: unknown): ChunkType {
  return CHUNK_TYPE_VALUES.includes(value as ChunkType) ? (value as ChunkType) : "rule";
}

export type ErrorCategory = "concept" | "procedure" | "careless";

const ERROR_CATEGORY_VALUES: ErrorCategory[] = ["concept", "procedure", "careless"];

// Option riche d'une question (practice) : conservée telle quelle jusqu'à
// l'envoi pour ne perdre ni la bonne réponse, ni la catégorie d'erreur, ni
// le feedback associé à chaque mauvaise réponse.
export type DraftOption = {
  key: string;
  id: string;
  text: string;
  is_correct: boolean;
  error_category: ErrorCategory | null;
  feedback: string;
};

// Entrée « تمارين الكتاب » : soit un texte libre saisi par l'enseignant,
// soit l'objet d'origine du fichier ({page, label, items, questions, skipped_reason}).
export type BookExercise = string | Record<string, unknown>;

export function bookExerciseLabel(item: BookExercise): string {
  if (typeof item === "string") return item;
  const label = asText(item.label);
  const page = typeof item.page === "number" ? `ص ${item.page}` : "";
  return [page, label].filter(Boolean).join(" · ") || JSON.stringify(item);
}

export type DraftChunk = {
  key: string;
  chunk_type: ChunkType;
  title: string;
  content: string;
  correct_answer: string;
  options: DraftOption[];
  difficulty: number;
  points: number;
  time_limit: number;
  is_guided: boolean;
  default_error_category: ErrorCategory | null;
  needs_image: boolean;
  image_note: string;
  image_path: string | null;
};

export type DraftSkill = {
  key: string;
  /** Référence d'origine (ex. "M1AF-u1-l1-s1"), utilisée pour relier les prérequis. */
  ref: string;
  /** Références des compétences prérequises, résolues en ids à l'enregistrement. */
  prerequisites: string[];
  name: string;
  description: string;
  difficulty: number;
  chunks: DraftChunk[];
};

export type DraftGoal = {
  key: string;
  goal_type: "conceptual" | "operational";
  title: string;
  description: string;
  skills: DraftSkill[];
};

export type DraftLesson = {
  key: string;
  title: string;
  description: string;
  programme_ref: string;
  week: number | null;
  programme_weeks: number[];
  book_exercises: BookExercise[];
  goals: DraftGoal[];
};

export type DraftUnit = {
  key: string;
  title: string;
  description: string;
  central_question: string;
  main_goal_description: string;
  main_skill_domain: string;
  term: string;
  competency_ref: string;
  lessons: DraftLesson[];
};

export type ImportDraft = {
  units: DraftUnit[];
  stats: { lessons: number; goals: number; skills: number; chunks: number; images_expected: number };
};

let seq = 0;
const nextKey = () => `draft-${++seq}`;

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is number => typeof item === "number");
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

// Un nombre (ex. "term": 1) est accepté comme texte au lieu d'être perdu.
function asLooseText(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return asText(value);
}

function asBookExercises(value: unknown): BookExercise[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is BookExercise => typeof item === "string" || (typeof item === "object" && item !== null && !Array.isArray(item)));
}

function asErrorCategory(value: unknown): ErrorCategory | null {
  return ERROR_CATEGORY_VALUES.includes(value as ErrorCategory) ? (value as ErrorCategory) : null;
}

const OPTION_IDS = "abcdefghijklmnopqrstuvwxyz";

export function newOption(index: number, patch: Partial<DraftOption> = {}): DraftOption {
  return { key: nextKey(), id: OPTION_IDS[index] ?? String(index + 1), text: "", is_correct: false, error_category: null, feedback: "", ...patch };
}

function parseOptions(options: unknown, correctAnswer: string): DraftOption[] {
  if (!Array.isArray(options)) return [];
  return options
    .map((item, index): DraftOption | null => {
      if (typeof item === "string") return newOption(index, { text: item, is_correct: !!correctAnswer && item === correctAnswer });
      if (typeof item !== "object" || !item) return null;
      const option = item as Record<string, unknown>;
      const text = asLooseText(option.text);
      if (!text) return null;
      return newOption(index, {
        id: asLooseText(option.id) || (OPTION_IDS[index] ?? String(index + 1)),
        text,
        is_correct: typeof option.is_correct === "boolean" ? option.is_correct : !!correctAnswer && text === correctAnswer,
        error_category: asErrorCategory(option.error_category),
        feedback: asText(option.feedback),
      });
    })
    .filter((o): o is DraftOption => !!o);
}

/** Texte de la (première) option correcte, ou chaîne vide. */
export function correctOptionText(options: DraftOption[]): string {
  return options.find((o) => o.is_correct)?.text ?? "";
}

function parseChunk(raw: unknown): DraftChunk | null {
  if (typeof raw !== "object" || !raw) return null;
  const chunk = raw as Record<string, unknown>;
  const explicitAnswer = asLooseText(chunk.correct_answer);
  const options = parseOptions(chunk.options, explicitAnswer);
  return {
    key: nextKey(),
    chunk_type: asChunkType(chunk.chunk_type),
    title: asText(chunk.title),
    content: asText(chunk.content),
    correct_answer: explicitAnswer || correctOptionText(options),
    options,
    difficulty: typeof chunk.difficulty === "number" ? chunk.difficulty : 2,
    points: typeof chunk.points === "number" ? chunk.points : 1,
    time_limit: typeof chunk.time_limit === "number" ? chunk.time_limit : 60,
    is_guided: chunk.is_guided === true,
    default_error_category: asErrorCategory(chunk.default_error_category),
    needs_image: Boolean(chunk.needs_image),
    image_note: asText(chunk.image_note),
    image_path: typeof chunk.image === "string" ? chunk.image : null,
  };
}

function parseSkill(raw: unknown): DraftSkill | null {
  if (typeof raw !== "object" || !raw) return null;
  const skill = raw as Record<string, unknown>;
  const chunks = Array.isArray(skill.chunks) ? skill.chunks.map(parseChunk).filter((c): c is DraftChunk => !!c) : [];
  return {
    key: nextKey(),
    ref: asLooseText(skill.ref),
    prerequisites: asStringArray(skill.prerequisites),
    name: asText(skill.name),
    description: asText(skill.description),
    difficulty: typeof skill.difficulty === "number" ? skill.difficulty : 2,
    chunks,
  };
}

function parseGoal(raw: unknown): DraftGoal | null {
  if (typeof raw !== "object" || !raw) return null;
  const goal = raw as Record<string, unknown>;
  const goalType = goal.goal_type === "operational" ? "operational" : "conceptual";
  const skills = Array.isArray(goal.skills) ? goal.skills.map(parseSkill).filter((s): s is DraftSkill => !!s) : [];
  return {
    key: nextKey(),
    goal_type: goalType,
    title: asText(goal.title),
    description: asText(goal.description),
    skills,
  };
}

function parseLesson(raw: unknown): DraftLesson | null {
  if (typeof raw !== "object" || !raw) return null;
  const lesson = raw as Record<string, unknown>;
  const goals = Array.isArray(lesson.goals) ? lesson.goals.map(parseGoal).filter((g): g is DraftGoal => !!g) : [];
  return {
    key: nextKey(),
    title: asText(lesson.title),
    description: asText(lesson.description),
    programme_ref: asText(lesson.programme_ref),
    week: typeof lesson.week === "number" ? lesson.week : null,
    programme_weeks: asNumberArray(lesson.programme_weeks),
    book_exercises: asBookExercises(lesson.book_exercises),
    goals,
  };
}

function parseUnit(raw: unknown): DraftUnit | null {
  if (typeof raw !== "object" || !raw) return null;
  const unit = raw as Record<string, unknown>;
  // Rejette les objets qui ne ressemblent pas à une unité (ex: entrées de
  // "images.json" — {ref, file, page, note} — sans titre ni leçons),
  // pour éviter de les confondre avec de vraies unités vides.
  if (!asText(unit.title).trim() || !("lessons" in unit)) return null;
  const lessons = Array.isArray(unit.lessons) ? unit.lessons.map(parseLesson).filter((l): l is DraftLesson => !!l) : [];
  return {
    key: nextKey(),
    title: asText(unit.title),
    description: asText(unit.description),
    central_question: asText(unit.central_question),
    main_goal_description: asText(unit.main_goal_description),
    main_skill_domain: asText(unit.main_skill_domain),
    term: asLooseText(unit.term),
    competency_ref: asText(unit.competency_ref),
    lessons,
  };
}

export function parseImportFile(json: unknown): ImportDraft {
  const root = (typeof json === "object" && json && "draft" in (json as object) ? (json as { draft: unknown }).draft : json) as
    | Record<string, unknown>
    | undefined;
  const rawUnits = Array.isArray(root?.units) ? root.units : Array.isArray(json) ? json : [];
  const units = rawUnits.map(parseUnit).filter((u): u is DraftUnit => !!u);

  let lessons = 0;
  let goals = 0;
  let skills = 0;
  let chunks = 0;
  let images_expected = 0;
  units.forEach((unit) => {
    lessons += unit.lessons.length;
    unit.lessons.forEach((lesson) => {
      goals += lesson.goals.length;
      lesson.goals.forEach((goal) => {
        skills += goal.skills.length;
        goal.skills.forEach((skill) => {
          chunks += skill.chunks.length;
          skill.chunks.forEach((chunk) => {
            if (chunk.image_path) images_expected += 1;
          });
        });
      });
    });
  });

  return { units, stats: { lessons, goals, skills, chunks, images_expected } };
}
