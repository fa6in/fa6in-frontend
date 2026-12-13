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
  skills_total: number;
  skills_mastered: number;
  progress: number;
  locked_by_unit: { id: number; code: string } | null;
  week: number | null;
  next_opening_week: number | null;
  lessons: PathLesson[];
};

export type StudentPath = {
  subject: null | { id: number; name: string; color: string; icon: string; level_name: string };
  units: PathUnit[];
  /** Semaine ouverte pour l'étudiant (null = rien n'est verrouillé). */
  current_week?: number | null;
  subjects: { id: number; name: string; color: string }[];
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
};

/** Autre skill ouverte proposée quand l'élève ne veut pas faire le prérequis. */
export type AlternativeSkill = Ref & { unit_id: number; lesson_id: number };

export type NextAction =
  | { action: "show_chunk"; chunk: SessionChunk | null; session: SessionContext; context: { reason: string } }
  | {
      action: "redirect_to_prerequisite";
      chunk: SessionChunk | null;
      session: SessionContext;
      new_skill: Ref & { current_mastery: number; reason?: string };
      previous_skill: { id: number; code: string; mastery: number; attempts: number };
      message: string;
      can_skip?: boolean;
      alternative_skill?: AlternativeSkill | null;
    };

export type SkipPrerequisiteResult = {
  skipped: true;
  skipped_prerequisite: Ref;
  skill: Ref;
  next_skill: AlternativeSkill | null;
};

export type SubmitResult = {
  is_correct: boolean;
  error_type: ErrorCategory | null;
  feedback: null | {
    category: ErrorCategory;
    message: string | null;
    example: string | null;
    rule: string | null;
    /** Erreur au milieu d'un groupe : on passe à l'exercice suivant (pas de nouvel essai). */
    continue?: boolean;
    short_message?: string;
  };
  /** group / intervention : piloté par le moteur ; free : réponse hors groupe. */
  answer_context?: "group" | "intervention" | "free";
  progress: SessionContext["progress"];
  mastered_now: boolean;
  points: number | null;
  next_skill: (Ref & { unit_id: number }) | null;
  redirect: null | {
    skill: Ref;
    attempts: number;
    mastery: number;
    reason?: string;
    can_skip?: boolean;
    alternative_skill?: AlternativeSkill | null;
  };
  decision?: EngineDecision | null;
  session: SessionContext;
};

export type EngineDecision = "continue" | "intervention" | "verify_streak" | "mastered" | "prerequisite_return" | "teacher_review";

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
  open_alerts?: number;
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

// Contenu (éditeur T2 → T9)
export type CUnit = {
  id: number;
  code: string;
  title: string;
  subject: { id: number; name: string } | number;
  subject_name: string;
  order_index: number;
  is_published: boolean;
  thumbnail: string | null;
  lessons_count: number;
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
  programme_ref?: string;
  week?: number | null;
  programme_weeks?: number[];
  book_exercises?: string[];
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

export type CChunkOption = { text: string; is_correct?: boolean };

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
};

export type CPrerequisite = {
  id: number;
  skill: Ref;
  prerequisite: Ref;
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
  teacher_profile?: { levels: number[]; levels_detail: { id: number; name: string }[] } | null;
};

export type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] };


// ==================== Classes et suivi enseignant (déc. 2026) ====================

export type Classroom = {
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
  open_alerts?: number;
  is_active: boolean;
  created_at: string;
};

export type ClassroomStudents = {
  classroom: { id: number; name: string; level: number; level_name: string; school: string };
  students: StudentRow[];
};

export type MasteryLevel = "low" | "medium" | "high";

export type UserBrief = { id: number; username: string; name: string };

export type CertificationValue = "none" | "confirmed" | "rejected";

export type TeacherConfirmation = {
  value: CertificationValue;
  confirmed: boolean;
  rejected: boolean;
  can_confirm: boolean;
  can_reject: boolean;
  by: UserBrief | null;
  at: string | null;
  reason: string;
  confirmed_by: UserBrief | null;
  confirmed_at: string | null;
  note: string;
  skill_status_at: SkillStatus | null;
  /** La skill a changé de statut depuis l'attestation. */
  stale: boolean;
  history_count: number;
};

export type CertificationHistory = ConfirmMasteryResult & {
  history: { value: "confirmed" | "rejected"; reason: string; by: UserBrief | null; at: string; skill_status_at: SkillStatus | null }[];
};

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
  error_source: string | null;
  feedback: string | null;
  time_taken: number | null;
  context: "group" | "intervention" | "free";
};

export type SkillAnswers = { student_id: number; skill: Ref; answers: SkillAnswer[] };

export type ClassroomOverview = {
  period_days: number;
  class_size: number;
  struggling_skills: {
    skill: Ref;
    students_tried: number;
    students_not_mastered: number;
    dominant_error_type: ErrorCategory | null;
    errors: Partial<Record<ErrorCategory, number>>;
  }[];
  error_distribution: Record<ErrorCategory, number>;
  open_alerts: number | null;
};

export type ClassroomDashboard = ClassroomStudents & { overview: ClassroomOverview };

export type AlertCode = "NO_PREREQ" | "PREREQ_CHAIN" | "BEHIND_CLASS" | "LESSON_BLOCKED" | "PLACEMENT_DONE";

export type TeacherAlert = {
  id: number;
  teacher: number;
  student: number;
  student_name: string;
  student_username: string;
  skill: number | null;
  skill_code: string | null;
  skill_name: string | null;
  code: AlertCode;
  code_label: string;
  data: { chain?: Ref[]; stopped_at?: Ref; mastery?: number; [key: string]: unknown };
  status: "open" | "closed";
  note: string;
  created_at: string;
  closed_at: string | null;
};

export type StudentSkillDetail = {
  id: number;
  code: string;
  name: string;
  skill_type: "conceptual" | "operational";
  status: SkillStatus;
  mastery: number;
  mastery_level: MasteryLevel | null;
  attempts: number;
  correct_count: number;
  last_error_type: ErrorCategory | null;
  started_at: string | null;
  mastered_at: string | null;
  last_activity: string | null;
  last_evaluation: null | {
    date: string;
    total_attempts: number;
    correct_answers: number;
    mastery: number | null;
    dominant_error_type: ErrorCategory | null;
    error_frequency: Partial<Record<ErrorCategory, number>>;
    decision: EngineDecision;
  };
  missing_prerequisites: Ref[];
  consecutive_correct?: number;
  intervention?: { error_type: ErrorCategory | null; step_index: number; steps_total: number } | null;
  teacher_confirmation: TeacherConfirmation;
};

export type StudentSkills = {
  student: { id: number; username: string; first_name: string; last_name: string; classrooms: { id: number; name: string }[] };
  summary: {
    skills_total: number;
    mastered: number;
    confirmed: number;
    rejected?: number;
    to_confirm?: number;
    in_progress: number;
    not_started: number;
    by_level: Record<MasteryLevel, number>;
  };
  subjects: {
    id: number;
    name: string;
    current_week: number | null;
    units: {
      id: number;
      code: string;
      title: string;
      status: UnitStatus;
      lessons: { id: number; code: string; title: string; status: LessonStatus; skills: StudentSkillDetail[] }[];
    }[];
  }[];
};

export type ConfirmMasteryResult = {
  student_id: number;
  skill: Ref;
  status: string;
  mastery: number;
  teacher_confirmation: TeacherConfirmation;
};
