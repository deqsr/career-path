export type TaskStatus = "not_started" | "in_progress" | "completed";

export type RetentionAnswer =
  | { kind: "short_answer"; text: string }
  | { kind: "predict_output"; stdout: string; no_output?: never }
  | { kind: "predict_output"; no_output: true; stdout?: never }
  | { kind: "choice"; option_id: string }
  | { kind: "code"; code: string };

export type RetentionAIConnection = {
  api_base_url: string;
  model: string;
  api_key: string;
  fallback_models?: string[];
};

export type RetentionStep = {
  id: string;
  item_id: string;
  version: number;
  kind: RetentionAnswer["kind"];
  prompt_markdown: string;
  options?: { option_id: string; text: string }[];
  starter_code?: string | null;
  estimated_seconds: number;
  selection_reason: string;
  source_label: string;
  draft?: RetentionAnswer | null;
};

export type RetentionSnapshot = {
  id: string;
  mode: "daily" | "practice";
  status: "active" | "paused" | "completed" | "abandoned";
  version: number;
  budget_seconds: number;
  initial_count: number;
  unique_answered_count: number;
  retry_count: number;
  predicted_seconds: number;
  next_step: RetentionStep | null;
  pending_attempts: number;
  attempt_history?: { attempt_id: string; evaluation_status: string; item_id: string }[];
  summary?: RetentionSummary;
};

export type RetentionSummary = {
  unique_total: number;
  retry_count: number;
  finalized: number;
  pending: number;
  xp_awarded: number;
  independent: number;
  assisted: number;
  self_checked: number;
  failed: number;
  deferred: number;
  scheduled: { title: string; due_at: string; status: string }[];
  follow_up_objectives?: { objective_id: string; title: string; lesson_id: string; observed_status: "partial" | "incorrect" }[];
};

export type RetentionAttemptResult = {
  attempt_id: string;
  evaluation_status: "correct" | "partial" | "incorrect" | "unavailable" | "skipped" | "pending" | "disputed";
  snapshot: RetentionSnapshot;
};

export type RetentionFeedback = {
  attempt_id: string;
  item_kind?: RetentionAnswer["kind"];
  answer_payload: RetentionAnswer | null;
    selected_option_text: string | null;
  evaluation_status: string;
  evaluation_method: string | null;
  can_dispute: boolean;
  feedback: string | null;
  rubric: { criterion_id: string; description: string }[];
  reference_answer: string | null;
  explanation: string | null;
  source_id: string | null;
  source_type?: "lesson" | "note" | null;
  effort: "hard" | "good" | "easy";
  effort_editable: boolean;
  schedule_preview: { next_due_at: string; interval_days: number; rating: number; provisional: boolean } | null;
  xp_pending: number;
};

export type RetentionAttemptRequest = {
  expected_version: number;
  attempt_kind: "answer" | "dont_remember" | "skip";
  answer_payload?: RetentionAnswer;
  active_duration_seconds: number;
  effort?: "hard" | "good" | "easy";
  ai_consent?: true;
  ai_connection?: RetentionAIConnection;
};

export type NoteRecallDraft = {
  id: string; note_id: string | null; source_revision: string;
  source_excerpt: string | null; prompt: string | null; reference: string | null;
  rubric: { criterion_id: string; description: string }[];
  status: "draft" | "published" | "stale" | "deleted_source";
};

export type RetentionQuiz = {
  id: string; quiz_run_id: string; mode: "learning" | "diagnostic";
  version: number; assigned_count: number;
  status: "active" | "completed";
  questions: { item_id: string; prompt_markdown: string;
    lesson_id?: string; lesson_title?: string; learned?: boolean;
    prerequisites_learned?: boolean;
    options: { option_id: string; text: string }[] }[];
  correct_count?: number; score?: number;
  feedback?: { item_id: string; selected_option_id: string | null;
    correct: boolean; correct_option_id: string; correct_option_text: string;
    explanation: string }[];
};

export type RetentionMetrics = {
  unit: "attempts"; sample_count: number; accuracy_sample_count: number; verified_independent: number;
  assisted_or_partial: number; self_checked: number; transfer_on_new_variant: number;
  delayed_verified: number; pending: number; verification_errors: number;
  interrupted_sessions: number; active_seconds: number; evaluation_wait_seconds: number;
  due_objectives: number; quiz_assigned: number; quiz_correct: number;
  quiz_percent: number | null; verified_percent: number | null;
};

export type Task = {
  id: string;
  title: string;
  brief: string;
  kind?: string;
  task_kind?: string;
  estimated_minutes: number;
  acceptance_criteria: string[];
  starter_code: string | null;
  status: TaskStatus;
  sequence?: number;
  target_lesson_id?: string | null;
  target_lesson_title?: string | null;
  target_lesson_seq?: number | null;
  is_unlocked?: boolean;
  bonus_xp?: number;
  decomposition_steps?: string[];
};

export type Lesson = {
  id: string;
  title: string;
  outcome: string;
  content_markdown: string;
  sequence?: number;
  steps_count?: number;
  is_completed?: boolean;
};

export type RoadmapNode = {
  id: string;
  title: string;
  summary: string;
  sequence: number;
  estimated_hours: number;
  prerequisites: string[];
  market_relevance: string;
  unlocked: boolean;
  completed_tasks: number;
  task_count: number;
  lessons: Lesson[];
  tasks: Task[];
};

export type Dashboard = {
  /** Recorded completed progress rows, including historical tasks. */
  completed_tasks: number;
  /** Completed tasks among current authored tasks; absent on older servers. */
  current_completed_tasks?: number;
  total_tasks: number;
  readiness_percent: number | null;
  reviews_due: number | null;
  quiz_average_percent: number | null;
  weakest_node_id: string | null;
  next_action: string;
};

export type DailyPlan = {
  reviews: string[];
  next_tasks: { id: string; title: string; minutes: number }[];
  recommended_minutes: number;
  why: string;
};

export type DiagnosticQuestion = {
  id: string;
  node_id?: string;
  prompt: string;
  options: string[];
};

export type QuizResult = {
  score: number;
  answered: number;
  feedback: { question_id: string; correct: boolean; explanation: string }[];
  next_step: string;
};

export type StepMicroTaskHint = {
  level: number;
  type: "concept" | "code" | string;
  title?: string;
  content: string;
};

export type StepMicroTask = {
  prompt: string;
  starter_code?: string;
  hints?: StepMicroTaskHint[];
  solution_code?: string;
  solution_explanation?: string;
  test_code?: string;
  acceptance_criteria?: string[];
  skill_category?: string;
  evaluation_mode?: "auto" | "ai_review";
};

export type LessonStep = {
  id: string;
  title: string;
  content_markdown: string;
  code_example: string | null;
  step_order: number;
  micro_task?: StepMicroTask | null;
};

export type TaskPrerequisite = {
  topic: string;
  lesson_id: string;
  lesson_title?: string;
  what_to_know?: string;
  required?: boolean;
};

export type RecommendedPracticeTask = {
  id: string;
  title: string;
  brief: string;
  estimated_minutes: number;
  task_kind: string;
  prerequisites: TaskPrerequisite[];
  status?: TaskStatus;
  is_completed?: boolean;
  self_rating?: number | null;
};

export type LessonDetail = {
  lesson_text_locale?: string;
  id: string;
  node_id: string;
  title: string;
  outcome: string;
  content_markdown: string;
  steps: LessonStep[];
  recommended_tasks?: RecommendedPracticeTask[];
  is_completed?: boolean;
  step_data?: {
    theoryRead?: Record<number, boolean>;
    microTaskPassed?: Record<number, boolean>;
    userCode?: Record<number, string>;
    attempts?: Record<number, number>;
  } | null;
};

export type TaskDetail = {
  id: string;
  node_id: string;
  title: string;
  brief: string;
  task_kind: string;
  estimated_minutes: number;
  acceptance_criteria: string[];
  starter_code: string;
  status: TaskStatus;
  self_rating: number | null;
  submitted_code: string | null;
  hints_used: number;
  total_hints: number;
  revealed_hints: { hint_level: number; content: string }[];
  prerequisites?: TaskPrerequisite[];
  solution_code?: string | null;
  solution_explanation?: string | null;
  target_lesson_id?: string | null;
  target_lesson_title?: string | null;
  bonus_xp?: number;
  decomposition_steps?: string[];
  prev_task?: { id: string; title: string } | null;
  next_task?: { id: string; title: string } | null;
};

export type TaskHint = {
  hint_level: number;
  content: string;
  hints_used: number;
  total_hints: number;
  has_more: boolean;
};

export type ReviewCard = {
  id: string;
  source_id: string;
  source_type?: string;
  card_kind?: "theory" | "quiz" | "micro_task" | "interview" | "task" | string;
  challenge_type?: "concept" | "bug_hunt" | "refactor" | "micro_katana" | "diagnostic_quiz" | "interview_scenario" | string | null;
  node_id?: string | null;
  prompt: string;
  model_answer?: string | null;
  explanation?: string | null;
  options?: string[] | null;
  key_points?: string[] | null;
  code_starter?: string | null;
  code_test?: string | null;
  summary?: string;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  lapses?: number;
  due_at: string | null;
  last_reviewed_at?: string | null;
};

export type ReviewSessionResponse = {
  cards: ReviewCard[];
  total_due: number;
  in_session_relearning: number;
};

export type ReviewStats = {
  total_cards: number;
  due_today: number;
  mastered: number;
  retention_rate?: number;
  cards_by_kind?: Record<string, number>;
};

export type ReviewSubmitResult = {
  status: string;
  card_id: string;
  interval_days: number;
  next_review: string | null;
  repetitions: number;
  relearn_in_session: boolean;
  xp_awarded: number;
};

export type ReadinessData = {
  overall_percent: number;
  practice_percent: number;
  quiz_percent: number;
  review_retention_percent: number;
  interview_percent: number;
  weakest_module_id: string | null;
  strongest_module_id: string | null;
};

export type WeeklyDayStat = {
  date: string;
  tasks_completed: number;
  quiz_score: number;
  minutes_studied: number;
};

export type WeeklyStats = WeeklyDayStat[];

export type ModuleProgress = {
  node_id: string;
  title: string;
  tasks_done: number;
  tasks_total: number;
  quiz_best_score: number | null;
  mastery_percent: number;
};

export type StarExample = {
  situation: string;
  task: string;
  action: string;
  result: string;
};

export type InterviewQuestion = {
  id: string;
  category: string;
  question: string;
  model_answer: string;
  difficulty: number;
  grade?: "Junior" | "Strong Junior" | string;
  company_type?: string;
  key_points?: string[];
  red_flags?: string[];
  star_example?: StarExample | null;
};

export type LearningTask = {
  id: string;
  title: string;
  brief: string;
  task_kind: string;
  kind?: string;
  estimated_minutes: number;
  acceptance_criteria: string[];
  starter_code: string | null;
  status: TaskStatus;
  bonus_xp?: number;
  sequence?: number;
  target_lesson_id?: string | null;
  target_lesson_title?: string | null;
  target_lesson_seq?: number | null;
  is_unlocked?: boolean;
};

export type ModuleDetail = {
  id: string;
  title: string;
  summary: string;
  sequence: number;
  estimated_hours: number;
  market_relevance: string;
  prerequisites: string[];
  lessons: { id: string; title: string; outcome: string; sequence: number; steps_count: number }[];
  tasks: LearningTask[];
  quiz: {
    questions_count: number;
    best_score: number | null;
  };
};

export type NoteDetail = {
  id: string;
  title: string;
  content_markdown: string;
  node_id: string | null;
  lesson_id?: string | null;
  task_id?: string | null;
  tags?: string[];
  is_pinned?: boolean;
  updated_at: string;
};

export type NoteQuizQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correct_index: number;
  explanation: string;
};

export type NoteQuizResponse = {
  questions: NoteQuizQuestion[];
  active_recall_rationale: string;
  note_id?: string | null;
};

export type NoteTopicQuiz = {
  topic_id: string;
  source_count: number;
  skipped_empty_count: number;
  questions: {
    source_note_id: string;
    source_title: string;
    source_quote: string;
    prompt: string;
    options: string[];
    correct_index: number;
    explanation: string;
  }[];
};

export type XPProfile = {
  xp: number;
  level: number;
  base_xp: number;
  next_level_xp: number;
  xp_to_next: number;
  progress_percent: number;
  title: string;
};

export type XPTransaction = {
  id: string;
  amount: number;
  reason: string;
  source_type: string;
  source_id: string | null;
  created_at: string | null;
};

export type ReinforcementTask = {
  id: string;
  node_id: string;
  node_title: string;
  title: string;
  prompt: string;
  task_kind: string;
  starter_code: string;
  solution_criteria: string[];
  bonus_xp: number;
  cooldown_days: number;
  is_available: boolean;
  is_completed_once: boolean;
  cooldown_remaining_hours: number;
};

export type CompetencyItem = {
  skill: string;
  score: number;
  max_score: number;
  status: "strong" | "confident" | "good" | "average" | "growth" | "untested" | string;
  details: string;
};

export type StrengthItem = {
  title: string;
  desc: string;
  evidence?: string;
};

export type BottleneckItem = {
  title: string;
  severity: "high" | "medium" | "low" | string;
  desc: string;
  remedy?: string;
};

export type TheoryTopicItem = {
  topic: string;
  status: string;
  grade: string;
};

export type TheoryMastery = {
  completed_topics: TheoryTopicItem[];
  in_progress_milestone: string;
  next_theoretical_step: string;
};

export type ActionPlanItem = {
  step: number;
  title: string;
  desc: string;
};

export type EvaluationSummary = {
  id: string;
  version_title: string;
  evaluator_name: string;
  evaluator_type: string;
  overall_score: number | null;
  current_level_label: string;
  created_at: string;
};

export type EvaluationDetail = {
  id: string;
  user_id: string;
  evaluator_type: string;
  evaluator_name: string;
  version_title: string;
  overall_score: number | null;
  current_level_label: string;
  summary: string;
  radar_competencies: CompetencyItem[];
  strengths: StrengthItem[];
  bottlenecks: BottleneckItem[];
  theory_mastery: TheoryMastery;
  action_plan: ActionPlanItem[];
  full_report_markdown: string;
  created_at: string;
};

export type StudentStats = {
  completed_tasks_count: number;
  total_tasks_count: number;
  completed_lessons_count: number;
  total_lessons_count: number;
  readiness_percent: number | null;
  xp: number;
  level: number;
};

export type ProfileResponse = {
  user_id: string;
  email: string;
  level: number;
  xp: number;
  stats: StudentStats;
  latest_evaluation: EvaluationDetail | null;
  evaluations_history: EvaluationSummary[];
};
