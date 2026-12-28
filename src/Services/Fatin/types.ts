// Types des réponses backend utilisées par les écrans du design FATIN.

export type Ref = { id: number; code: string; name: string };

// ==================== Élève (S1 → S8) ====================

export type SkillStatus = "mastered" | "in_progress" | "available" | "locked";
export type UnitStatus = "done" | "in_progress" | "available" | "locked";
export type LessonStatus = "done" | "current" | "locked";
export type ErrorCategory = "concept" | "procedure" | "careless";
export type ChunkType = "rule" | "example" | "practice" | "error" | "hint" | "real_life";

export type StudentHome = {
  resume: null | {
    subject: { id: number; name: string };
    skill: Ref;
    unit: { id: number; code: string };
    lesson: { id: number; code: string; title: string };
    mastery: number;
    mastery_threshold: number;
  };
  suggestion: null | { skill: Ref; reason: string };
  stats: { mastered_skills: number; streak_days: number; attempts_today: number };
  subjects: {
    id: number;
    name: string;
    color: string;
    icon: string;
    skills_total: number;
    skills_mastered: number;
  }[];
};

export type PathLesson = {
  id: number;
  code: string;
  title: string;
  status: LessonStatus;
  week: number | null;
  skills_total: number;
  skills_mastered: number;
};

export type PathUnit = {
  id: number;
  code: string;
  title: string;
  central_question: string | null;
  thumbnail: string | null;
  status: UnitStatus;
  week: number | null;
  next_opening_week: number | null;
  skills_total: number;
  skills_mastered: number;
  progress: number;
  locked_by_unit: { id: number; code: string } | null;
  lessons: PathLesson[];
};

export type StudentPath = {
  subject: null | { id: number; name: string; color: string; icon: string; level_name: string };
  units: PathUnit[];
  subjects: { id: number; name: string; color: string }[];
  current_week: number | null;
};

export type MapSkill = {
  id: number;
  code: string;
  name: string;
  skill_type: "conceptual" | "operational";
  status: SkillStatus;
  mastery: number;
  attempts: number;
  mastery_threshold: number;
  locked_by: Ref[];
  // Prérequis non maîtrisés, signalés par le Backend sans verrouiller la skill.
  missing_prerequisites?: Ref[];
};

export type SkillMap = {
  subject: { id: number; name: string };
  unit: { id: number; code: string; title: string; status: UnitStatus; skills_total: number; skills_mastered: number };
  lessons: { id: number; code: string; title: string; status: LessonStatus; skills: MapSkill[] }[];
};

export type ProgressSummary = {
  skills_total: number;
  skills_mastered: number;
  skills_in_progress: number;
  skills_not_started: number;
  completion: number;
  weekly_activity: { date: string; attempts: number; correct: number }[];
  errors_by_category: Record<ErrorCategory, number>;
  streak_days: number;
};

export type SessionChunk = {
  id: number;
  code: string;
  chunk_type: ChunkType;
  title: string | null;
  content: string;
  options: string[] | null;
  difficulty: number;
  points: number;
  time_limit: number | null;
  image: string | null;
};

// Étape d'une séquence de remédiation (Concept/Procédure/Étourderie, §6 du
// guide FATIN). `step_index`/`steps_total` permettent d'afficher "Étape 2/4".
export type InterventionStep = {
  id: number;
  error_type: ErrorCategory;
  reason: string | null;
  step: string;
  step_label: string | null;
  step_index: number;
  steps_total: number;
};

// Renvoyé par /answer/ au moment où une séquence de remédiation démarre
// (pas d'index courant : c'est toujours le début, `steps` liste tout le
// parcours prévu).
export type InterventionStarted = {
  id: number;
  error_type: ErrorCategory;
  reason: string | null;
  steps: string[];
};

export type SessionContext = {
  skill: {
    id: number;
    code: string;
    name: string;
    skill_type: string;
    mastery_threshold: number;
    required_consecutive_correct: number;
  };
  breadcrumb: {
    subject_id: number;
    subject_name: string;
    unit_id: number;
    unit_code: string;
    lesson_id: number;
    lesson_code: string;
    lesson_title: string;
  };
  progress: {
    attempts: number;
    correct_count: number;
    mastery: number;
    consecutive_correct: number;
    status: "not_started" | "in_progress" | "mastered";
    rule_seen: boolean;
    example_seen: boolean;
  };
  chunk_counts: Partial<Record<ChunkType, number>>;
  hint: string | null;
  // Séquence de remédiation en cours sur cette compétence, s'il y en a une
  // (indépendant du chunk affiché à l'instant t).
  intervention?: Pick<InterventionStep, "id" | "error_type" | "step_index" | "steps_total"> | null;
};

export type NextActionMode = "learn" | "group" | "verify" | "intervention";

export type NextAction =
  | {
      action: "show_chunk";
      chunk: SessionChunk | null;
      session: SessionContext;
      context: { reason: string };
      mode?: NextActionMode;
      intervention?: InterventionStep | null;
    }
  | {
      action: "redirect_to_prerequisite";
      chunk: SessionChunk | null;
      session: SessionContext;
      new_skill: Ref & { current_mastery: number; reason?: string };
      previous_skill: { id: number; code: string; mastery: number; attempts: number };
      message: string;
    };

export type MasteryLevel = "low" | "medium" | "high";

// Résultat d'évaluation d'un groupe d'exercices (§3 et §4 du guide),
// présent uniquement sur la réponse qui termine/évalue un groupe —
// `null` sur les réponses intermédiaires (groupe pas encore jugé, §3.2).
export type EvaluationResult = {
  mastery: number;
  mastery_level: MasteryLevel;
  judged: boolean;
  dominant_error_type: ErrorCategory | null;
  intervention: InterventionStarted | null;
};

export type SubmitResult = {
  is_correct: boolean;
  error_type: ErrorCategory | null;
  feedback: null | { category: ErrorCategory; message: string | null; example: string | null; rule: string | null };
  progress: SessionContext["progress"];
  mastered_now: boolean;
  points: number | null;
  next_skill: (Ref & { unit_id: number }) | null;
  redirect: null | { skill: Ref; attempts: number; mastery: number; reason?: string };
  session: SessionContext;
  // Non-null seulement quand cette réponse vient de clore un groupe
  // d'exercices (le Decision Engine a statué sur l'étape suivante).
  evaluation?: EvaluationResult | null;
  // Contexte de la réponse qu'on vient de soumettre : fait partie d'une
  // séquence de remédiation, d'un groupe d'exercices ordinaire, ou libre.
  answer_context?: "intervention" | "group" | "free";
};

// ==================== Enseignant (T1 → T11) ====================

export type TeacherOverview = {
  total_students: number;
  active_students_7d: number;
  average_mastery: number;
  mastered_skills_total: number;
  attempts_7d: number;
};

export type AttentionReason = "concept_errors" | "redirects" | "inactive" | "low_mastery";

export type StudentRow = {
  student_id: number;
  username: string;
  first_name: string;
  last_name: string;
  skills_started: number;
  skills_mastered: number;
  average_mastery: number;
  last_active: string | null;
  wilaya_name: string | null;
  inactive_days: number | null;
  concept_errors_14d: number;
  blocked_skills: number;
  needs_attention: boolean;
  attention_reason: AttentionReason | null;
};

export type UnitPerformance = {
  unit_id: number;
  unit_code: string;
  unit_title: string;
  skills_count: number;
  average_mastery: number;
  students_mastered: number;
  attempts_count: number;
};

export type StudentSummary = {
  student_id: number;
  username: string;
  first_name: string;
  last_name: string;
  wilaya_name: string | null;
  average_mastery: number;
  skills_started: number;
  skills_mastered: number;
  attempts: number;
  correct_attempts: number;
  careless_ratio: number;
  errors_by_category: Record<ErrorCategory, number>;
  last_active: string | null;
};

export type StudentErrorRow = {
  skill_name: string;
  error_category: ErrorCategory;
  error_code: string | null;
  root_cause: string | null;
  severity_level: "low" | "medium" | "high" | null;
  occurrences: number;
};

// Student Learning Trace (section 9 du PRD) : historique d'évaluations
// (mastery avant/après intervention) et des retours à une skill préalable.
export type LearningTraceEntry = {
  id: number;
  student: number;
  skill: number;
  skill_code: string;
  skill_name: string;
  evaluation_date: string;
  exercise_group: number | null;
  total_attempts: number;
  correct_answers: number;
  mastery_before: string;
  mastery_level: "low" | "medium" | "high" | null;
  error_frequency: Record<ErrorCategory, number> | null;
  dominant_error_type: ErrorCategory | null;
  decision: string;
  intervention: number | null;
  intervention_type: ErrorCategory | null;
  intervention_sequence: number | null;
  intervention_status: string | null;
  mastery_after: string | null;
  error_type_after: ErrorCategory | null;
  evaluation_after_date: string | null;
  mastery_improvement: number | null;
};

export type PrerequisiteReturnEntry = {
  id: number;
  student: number;
  student_username: string;
  student_name: string;
  from_skill: number;
  from_skill_code: string;
  from_skill_name: string;
  to_skill: number | null;
  to_skill_code: string | null;
  to_skill_name: string | null;
  exercise_group: number | null;
  status: "active" | "completed" | "teacher_review" | "reviewed" | string;
  reason: string;
  dominant_error_type: ErrorCategory | null;
  skill_mastery_before: string | null;
  prerequisite_mastery_before: string | null;
  prerequisite_mastery_after: string | null;
  skill_mastery_after: string | null;
  review_note: string;
  reviewed_by: number | null;
  reviewed_by_username: string | null;
  created_at: string;
  resolved_at: string | null;
};

// Classe (section) de l'enseignant : GET /api/auth/classrooms/
export type TeacherClassroom = {
  id: number;
  name: string;
  level: number;
  level_name: string;
  school: string;
  wilaya: number | null;
  wilaya_name: string | null;
  teachers: number[];
  students: number[];
  students_count: number;
  // Alertes ouvertes de l'enseignant connecté pour les élèves de la classe (spéc. 3.1).
  open_alerts?: number;
  // Pas encore fournis par le Backend (spéc. 6.1) : affichés vides tant qu'absents.
  subject?: number | null;
  subject_name?: string | null;
  // Spéc. 2.3 : semaine fixée par l'enseignant (null = suivre le calendrier scolaire).
  current_week?: number | null;
  // Semaine du calendrier scolaire du Backend (null = aucune année configurée).
  calendar_week?: number | null;
  is_active: boolean;
  created_at: string;
};

// Tableau de bord d'une classe (spéc. 3.2) : GET /api/auth/classrooms/{id}/dashboard/
export type ClassStudentRow = StudentRow & { open_alerts: number };

export type StrugglingSkill = {
  skill: Ref;
  students_tried: number;
  students_not_mastered: number;
  dominant_error_type: ErrorCategory | null;
  errors: Partial<Record<ErrorCategory, number>>;
};

export type ClassDashboard = {
  classroom: { id: number; name: string; stage: number; level: number; level_name: string; school: string };
  students: ClassStudentRow[];
  overview: {
    period_days: number;
    class_size: number;
    struggling_skills: StrugglingSkill[];
    error_distribution: Record<ErrorCategory, number>;
    open_alerts: number | null;
  };
};

// Fiche élève, vue enseignant (spéc. 3.3) : GET /api/analytics/students/{id}/skills/
export type CertificationValue = "none" | "confirmed" | "rejected";

export type TeacherCertification = {
  value: CertificationValue;
  can_confirm: boolean;
  can_reject: boolean;
  by: { id: number; username: string; name: string } | null;
  at: string | null;
  reason: string;
  /** La skill a changé de statut depuis l'attestation (spéc. 2.2). */
  stale: boolean;
  history_count: number;
};

export type StudentFileSkill = {
  id: number;
  code: string;
  name: string;
  status: "mastered" | "in_progress" | "available" | "locked";
  mastery: number;
  mastery_level: "low" | "medium" | "high" | null;
  attempts: number;
  consecutive_correct: number;
  last_error_type: ErrorCategory | null;
  last_activity: string | null;
  last_evaluation: {
    date: string;
    total_attempts: number;
    correct_answers: number;
    mastery: number | null;
    dominant_error_type: ErrorCategory | null;
  } | null;
  missing_prerequisites: Ref[];
  intervention: { error_type: ErrorCategory; step_index: number; steps_total: number } | null;
  teacher_confirmation: TeacherCertification;
};

export type StudentFileLesson = { id: number; code: string; title: string; status: string; skills: StudentFileSkill[] };
export type StudentFileUnit = { id: number; code: string; title: string; status: string; lessons: StudentFileLesson[] };

export type StudentFile = {
  student: { id: number; username: string; first_name: string; last_name: string; classrooms: { id: number; name: string }[] };
  subjects: { id: number; name: string; current_week: number | null; units: StudentFileUnit[] }[];
};

// GET /api/analytics/students/{id}/skills/{skill_id}/certification/ : historique, le plus récent d'abord.
export type CertificationHistoryEntry = {
  value: Exclude<CertificationValue, "none">;
  reason: string;
  by: { id: number; username: string; name: string } | null;
  at: string;
  skill_status_at: string | null;
};

// Alertes de l'enseignant (spéc. 3.4 / 5.2) : GET/PATCH /api/alerts/
export type AlertCode = "NO_PREREQ" | "PREREQ_CHAIN" | "BEHIND_CLASS" | "LESSON_BLOCKED" | "PLACEMENT_DONE";

export type TeacherAlert = {
  id: number;
  student: number;
  student_name: string;
  student_username: string;
  skill: number | null;
  skill_code: string | null;
  skill_name: string | null;
  code: AlertCode;
  code_label: string;
  /** Le texte se construit côté interface à partir de code + data (spéc. 6.1). */
  data: {
    skill?: Ref;
    mastery?: number;
    dominant_error_type?: ErrorCategory | null;
    chain?: Ref[];
    stopped_at?: Ref;
    [key: string]: unknown;
  };
  status: "open" | "closed";
  note: string;
  created_at: string;
  closed_at: string | null;
};

// GET /api/analytics/students/{id}/skills/{skill_id}/answers/
export type SkillAnswer = {
  id: number;
  timestamp: string;
  chunk: { id: number; code: string; content: string; title: string };
  options: string[];
  answer: string;
  selected_option: string | null;
  correct_answer: string;
  is_correct: boolean;
  error_type: ErrorCategory | null;
  feedback: string | null;
  context: "group" | "intervention" | "free";
};

export type StudentLearningTrace = {
  evaluations: LearningTraceEntry[];
  prerequisite_returns: PrerequisiteReturnEntry[];
};

// Contenu (éditeur T2 → T9)
export type CUnit = {
  id: number;
  code: string;
  title: string;
  subject: { id: number; name: string; level?: number | { id: number }; level_name?: string } | number;
  subject_name: string;
  order_index: number;
  is_published: boolean;
  thumbnail: string | null;
  lessons_count: number;
  // Classes destinataires : vide = tous les élèves du niveau de la matière.
  classrooms?: number[];
  classrooms_detail?: { id: number; name: string }[];
  // Fourni par le détail seulement, pas par la liste.
  created_by?: { id: number } | null;
  created_by_username?: string | null;
  central_question?: string | null;
  main_goal_description?: string | null;
  description?: string | null;
  main_skill_domain?: string;
  term?: string;
  competency_ref?: string;
};

export type CLesson = {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  order_index: number;
  is_published: boolean;
  goals_complete: boolean;
  unit?: CUnit | number;
  programme_ref?: string;
  week?: number | null;
  programme_weeks?: number[];
  // Texte libre ou objet d'origine du livre importé ({page, label, items, questions, skipped_reason}).
  book_exercises?: (string | Record<string, unknown>)[];
};

export type CGoal = {
  id: number;
  goal_type: "conceptual" | "operational";
  title: string;
  description: string | null;
  order_index: number;
};

export type CSkill = {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  skill_type: "conceptual" | "operational";
  goal: { id: number; goal_type: string } | number;
  difficulty: number;
  order_index: number;
  chunks_ready: boolean;
  mastery_threshold?: number;
  required_consecutive_correct?: number;
};

export type CChunkOption = {
  text: string;
  is_correct?: boolean;
  error_category?: ErrorCategory | null;
  // Message montré à l'élève qui choisit cette option.
  feedback?: string | null;
};

export type CChunk = {
  id: number;
  code: string;
  chunk_type: ChunkType;
  title: string | null;
  content: string;
  correct_answer?: string | null;
  // Création/édition (teacher) : options enrichies { text, is_correct }.
  // Lecture élève (GET) : le backend aplatit en string[] simples.
  options: CChunkOption[] | string[] | null;
  difficulty: number;
  order_index: number;
  points: number;
  time_limit: number | null;
  skill: { id: number; code: string } | number;
  image?: string | null;
  needs_image?: boolean;
  image_note?: string | null;
  is_guided?: boolean;
  default_error_category?: ErrorCategory | "";
};

// Catalogue d'erreurs d'une skill : GET /api/assessment/errors/?skill=
export type CSkillError = {
  id: number;
  skill: number;
  code: string;
  category: ErrorCategory;
  error_type: string;
  root_cause: string;
  severity_level: "low" | "medium" | "high";
  feedback_message: string | null;
};

export type CPrerequisite = {
  id: number;
  skill: Ref;
  prerequisite: Ref;
  // Vide = tous les types d'erreur.
  related_error_types?: ("concept" | "procedure")[];
};

export type PrereqCandidate = Ref & { skill_type: string; lesson_code: string; state: "available" | "linked" | "cycle" };

export type PublicationCheck = {
  ready: boolean;
  checks: {
    key: "goals" | "skill_types" | "no_cycles" | "chunks";
    ok: boolean;
    detail: {
      missing?: string[];
      goals_without_skill?: string[];
      mismatched_skills?: string[];
      incomplete_skills?: { skill: string; rule: number; example: number; practice: number }[];
    };
  }[];
};

// ==================== Admin (A1 → A7) ====================

export type ReportsOverview = {
  total_users: number;
  total_students: number;
  total_teachers: number;
  total_units: number;
  published_units: number;
  total_skills: number;
  total_attempts: number;
  correct_attempts: number;
  mastered_skills_count: number;
  overall_average_mastery: number;
  incomplete_skills: number;
};

export type ReportsUsage = {
  period_days: number;
  new_registrations: number;
  active_students: number;
  active_users_by_login: number;
  total_attempts: number;
  correct_attempts: number;
  average_attempts_per_active_student: number;
  daily: { date: string; attempts: number; correct: number }[];
};

export type AttentionItem =
  | { kind: "lesson_missing_goal"; code: string; missing: "conceptual" | "operational"; unit_id: number; lesson_id: number }
  | { kind: "skill_incomplete_chunks"; code: string; practice: number; rule: number; example: number; unit_id: number; lesson_id: number }
  | { kind: "unit_unpublished"; code: string; unit_id: number };

export type WilayaMastery = {
  wilaya_id: number;
  wilaya_name: string;
  students: number;
  average_mastery: number | null;
};

export type UserRole = "student" | "teacher" | "regional_admin" | "admin";

export type AppUser = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  wilaya: number | null;
  wilaya_name: string | null;
  phone_number: string;
  school: string;
  is_active: boolean;
};

export type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] };
