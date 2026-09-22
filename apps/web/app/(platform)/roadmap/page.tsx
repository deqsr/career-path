"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { RoadmapNode } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Lock, Unlock, ChevronRight } from "lucide-react";

export default function RoadmapPage() {
  const [nodes, setNodes] = React.useState<RoadmapNode[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    api.roadmap()
      .then((data) => setNodes(data.nodes))
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <div className="animate-pulse flex space-x-4">Завантаження...</div>;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="mb-8 text-center sm:text-left">
        <h1 className="text-2xl font-bold text-stone-900">Дорожня карта</h1>
        <p className="text-stone-600 mt-2">Послідовний план розвитку від початківця до Junior Backend розробника.</p>
      </div>

      <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-stone-200 before:to-transparent">
        {nodes.map((node, index) => {
          const isCompleted = node.task_count > 0 && node.completed_tasks === node.task_count;
          const isActive = node.unlocked && !isCompleted;
          const progress = node.task_count > 0 ? (node.completed_tasks / node.task_count) * 100 : 0;

          return (
            <div key={node.id} className="relative flex items-center justify-between md:justify-normal md:even:flex-row-reverse group is-active">
              <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-white bg-white shadow-xs shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 transition-transform group-hover:scale-105">
                {isCompleted ? (
                  <div className="w-full h-full rounded-full bg-emerald-500 flex items-center justify-center text-white text-xs font-bold shadow-xs">✓</div>
                ) : node.unlocked ? (
                  <div className={`w-full h-full rounded-full flex items-center justify-center text-xs font-bold shadow-xs ${isActive ? 'bg-indigo-600 text-white ring-2 ring-indigo-300' : 'bg-stone-100 text-stone-700 border border-stone-200'}`}>
                    {index + 1}
                  </div>
                ) : (
                  <div className="w-full h-full rounded-full bg-stone-100 flex items-center justify-center text-stone-400 border border-stone-200">
                    <Lock className="w-4 h-4" />
                  </div>
                )}
              </div>

              <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4">
                <Link href={node.unlocked ? `/modules/${node.id}` : "#"}>
                  <Card 
                    className={`transition-all duration-200 rounded-2xl ${
                      isActive ? 'border-indigo-500 shadow-sm ring-2 ring-indigo-500/15 bg-white' : 
                      node.unlocked ? 'hover:border-stone-300 hover:shadow-xs bg-white' : 'opacity-65 bg-stone-50/80 border-dashed border-stone-300'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-lg text-stone-900 group-hover:text-indigo-600 transition-colors">
                        {node.title}
                      </h3>
                      {isCompleted && <Badge variant="success">Завершено</Badge>}
                      {isActive && <Badge variant="info">Поточний</Badge>}
                    </div>
                    
                    <p className="text-sm text-stone-600 mb-4 line-clamp-2">{node.summary}</p>
                    
                    {node.unlocked && (
                      <div className="space-y-3">
                        <ProgressBar progress={progress} label={`Прогрес: ${node.completed_tasks} з ${node.task_count} завдань`} />
                        <div className="flex justify-between items-center pt-2 text-xs text-stone-500">
                          <span>~{node.estimated_hours} год</span>
                          <span className="flex items-center text-indigo-600 font-medium">
                            До модуля <ChevronRight className="w-3 h-3 ml-1" />
                          </span>
                        </div>
                      </div>
                    )}
                    
                    {!node.unlocked && (
                      <div className="flex items-center text-sm text-stone-500 pt-2 border-t border-stone-100 mt-2">
                        <Unlock className="w-4 h-4 mr-2" />
                        Завершіть попередні модулі
                      </div>
                    )}
                  </Card>
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
