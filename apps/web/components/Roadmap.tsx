"use client";

import { useState } from "react";

import type { RoadmapNode, TaskStatus } from "@/lib/types";

type Props = {
  nodes: RoadmapNode[];
  onUpdateTask: (taskId: string, status: TaskStatus) => Promise<void>;
};

export function Roadmap({ nodes, onUpdateTask }: Props) {
  const [openNode, setOpenNode] = useState(nodes.find((node) => node.unlocked && node.completed_tasks < node.task_count)?.id ?? nodes[0]?.id);
  const [busyTask, setBusyTask] = useState<string | null>(null);

  async function toggleTask(taskId: string, current: TaskStatus) {
    setBusyTask(taskId);
    try {
      await onUpdateTask(taskId, current === "completed" ? "in_progress" : "completed");
    } finally {
      setBusyTask(null);
    }
  }

  return (
    <div className="roadmap" aria-label="Дорожня карта навчання">
      {nodes.map((node, index) => {
        const isOpen = node.id === openNode;
        const isComplete = node.completed_tasks === node.task_count && node.task_count > 0;
        return (
          <article className={`node ${node.unlocked ? "active" : "locked"}`} key={node.id}>
            <button
              className="node-summary"
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenNode(isOpen ? "" : node.id)}
            >
              <span className="node-number">{String(index + 1).padStart(2, "0")}</span>
              <span>
                <span className="node-title">{node.title}{isComplete ? " · опановано" : ""}</span>
                <span className="node-description">{node.summary}</span>
              </span>
              <span className="progress-label">
                {node.unlocked ? `${node.completed_tasks}/${node.task_count} практик` : "спершу пререквізити"}
              </span>
            </button>
            {isOpen && (
              <div className="node-body">
                <p className="market-note">Навіщо це для роботи: {node.market_relevance}</p>
                <div className="task-list">
                  {node.tasks.map((task) => (
                    <div className={`task ${task.status === "completed" ? "done" : ""}`} key={task.id}>
                      <input
                        aria-label={`Позначити «${task.title}» виконаним`}
                        checked={task.status === "completed"}
                        disabled={!node.unlocked || busyTask === task.id}
                        onChange={() => void toggleTask(task.id, task.status)}
                        type="checkbox"
                      />
                      <span>
                        <span className="task-title">{task.title}</span>
                        <span className="task-meta">{task.kind} · {task.estimated_minutes} хв</span>
                      </span>
                      <button className="button small" type="button" onClick={() => setOpenNode(node.id)}>
                        Критерії
                      </button>
                      <details>
                        <summary>Що означає «готово»</summary>
                        <p>{task.brief}</p>
                        <ul>{task.acceptance_criteria.map((criterion) => <li key={criterion}>{criterion}</li>)}</ul>
                        {task.starter_code && <pre className="code-result">{task.starter_code}</pre>}
                      </details>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
