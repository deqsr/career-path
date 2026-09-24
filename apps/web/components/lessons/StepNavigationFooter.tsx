"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, Sparkles, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface StepNavigationFooterProps {
  currentStep: number;
  totalSteps: number;
  isTheoryRead: boolean;
  hasMicroTask: boolean;
  isMicroTaskPassed: boolean;
  isCurrentStepCompleted: boolean;
  isLessonCompleted: boolean;
  onPrev: () => void;
  onNext: () => void;
  onCompleteLesson: () => void;
  isCompleting: boolean;
}

function StepNavigationFooterComponent({
  currentStep,
  totalSteps,
  isTheoryRead,
  hasMicroTask,
  isMicroTaskPassed,
  isCurrentStepCompleted,
  isLessonCompleted,
  onPrev,
  onNext,
  onCompleteLesson,
  isCompleting,
}: StepNavigationFooterProps) {
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === totalSteps - 1 || totalSteps === 0;

  // Determine why next step is blocked
  const getBlockReason = () => {
    if (isCurrentStepCompleted) return null;
    if (!isTheoryRead && hasMicroTask && !isMicroTaskPassed) {
      return "Опрацюйте теорію до кінця та розв'яжіть мікрозадачу";
    }
    if (!isTheoryRead) {
      return "Ознайомтеся з теоретичним матеріалом до кінця";
    }
    if (hasMicroTask && !isMicroTaskPassed) {
      return "Успішно перевірте розв'язок мікрозадачі для переходу";
    }
    return "Виконайте поточний крок для переходу";
  };

  const blockReason = getBlockReason();

  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200 shadow-xs space-y-3">
      {/* Current Step Checklist */}
      <div className="flex flex-wrap items-center justify-between text-xs text-stone-600 gap-3 pb-3 border-b border-stone-100">
        <div className="flex items-center gap-4">
          <span className="font-semibold text-stone-800">
            Вимоги кроку {currentStep + 1}:
          </span>
          <span
            className={`inline-flex items-center gap-1 font-medium ${
              isTheoryRead ? "text-emerald-700" : "text-amber-700"
            }`}
          >
            {isTheoryRead ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
            )}
            Теорія: {isTheoryRead ? "Опрацьовано" : "Не прочитано"}
          </span>

          {hasMicroTask && (
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                isMicroTaskPassed ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {isMicroTaskPassed ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
              )}
              Мікрозадача: {isMicroTaskPassed ? "Пройдено" : "Очікує розв'язку"}
            </span>
          )}
        </div>

        {isCurrentStepCompleted ? (
          <span className="text-emerald-700 font-bold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Крок виконано на 100%
          </span>
        ) : (
          <span className="text-amber-700 font-medium flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-amber-600" />
            {blockReason}
          </span>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <Button
          variant="secondary"
          onClick={onPrev}
          disabled={isFirstStep}
          className="text-stone-700 font-medium"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Попередній крок
        </Button>

        {isLastStep ? (
          <Button
            variant="primary"
            onClick={onCompleteLesson}
            disabled={!isCurrentStepCompleted || isCompleting}
            className={`font-bold shadow-xs ${
              isCurrentStepCompleted
                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                : "bg-stone-200 text-stone-400 cursor-not-allowed"
            }`}
          >
            {isCompleting ? (
              "Збереження..."
            ) : isLessonCompleted ? (
              <>
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                Урок завершено!
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-1.5 text-amber-300" />
                Завершити урок та перейти до практики
              </>
            )}
          </Button>
        ) : (
          <Button
            variant="primary"
            onClick={onNext}
            disabled={!isCurrentStepCompleted}
            title={blockReason || undefined}
            className={`font-semibold shadow-xs ${
              isCurrentStepCompleted
                ? "bg-indigo-600 hover:bg-indigo-700 text-white"
                : "bg-stone-200 text-stone-400 cursor-not-allowed"
            }`}
          >
            {!isCurrentStepCompleted ? (
              <>
                <Lock className="w-3.5 h-3.5 mr-1.5" />
                Наступний крок (заблоковано)
              </>
            ) : (
              <>
                Наступний крок
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}

export const StepNavigationFooter = React.memo(StepNavigationFooterComponent);
