export type TaskStatus = "not_started" | "in_progress" | "completed";

export type Task = {
  id: string;
  title: string;
  brief: string;
  kind: string;
  estimated_minutes: number;
  acceptance_criteria: string[];
  starter_code: string | null;
  status: TaskStatus;
};

export type RoadmapNode = {
  id: string;
  title: string;
  summary: string;
  estimated_hours: number;
  prerequisites: string[];
  market_relevance: string;
  unlocked: boolean;
  completed_tasks: number;
  task_count: number;
  tasks: Task[];
};

export type Dashboard = {
  completed_tasks: number;
  total_tasks: number;
  readiness_percent: number;
  reviews_due: number;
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
  node_id: string;
  prompt: string;
  options: string[];
};
