export type AssessmentError = {
  id?: number;
  skill: number;
  category: string;
  error_type: string;
  code: string;
  root_cause: string;
  severity_level: string;
};

export type LogAnswerParams = {
  student: number;
  skill: number;
  chunk: number;
  is_correct: boolean;
  response_time: number;
  answer: number;
  error_type?: string;
  error_detail?: number;
};

export type ProgressParams = {
  skill?: number;
};

// Section 11 du guide MVP : seuils et paramètres du moteur de décision,
// modifiables au lieu d'être codés en dur.
export type EngineSettings = {
  low_threshold: string;
  high_threshold: string;
  required_correct_streak: number;
  min_attempts: number;
  group_size: number;
  updated_at: string;
};
