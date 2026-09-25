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

      {/* Actionable Warning/Instruction Banner when blocked */}
      {!isCurrentStepCompleted && (
        <div className="flex items-center gap-2.5 p-3 bg-amber-50/80 border border-amber-200/90 rounded-xl text-xs text-amber-900 leading-relaxed">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            {!isTheoryRead && hasMicroTask && !isMicroTaskPassed ? (
              <>
                Щоб перейти далі: підтвердіть опрацювання теорії та запустіть перевірку мікрозадачі.
              </>
            ) : !isTheoryRead ? (
              <>
                Щоб перейти далі: ознайомтеся з теоретичним матеріалом вище та натисніть «Підтвердити ознайомлення з теорією».
              </>
            ) : (
              <>
                Щоб перейти далі: напишіть код розв&apos;язку в редакторі мікрозадачі та натисніть зелену кнопку «Перевірити розв&apos;язок».
              </>
            )}
          </span>
        </div>
      )}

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
            className={`font-bold shadow-xs transition-all ${
              isCurrentStepCompleted
                ? "bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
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
            onClick={() => {
              if (isCurrentStepCompleted) {
                onNext();
              } else {
                if (!isTheoryRead) {
                  document.getElementById("theory-viewer-block")?.scrollIntoView({ behavior: "smooth" });
                } else if (hasMicroTask && !isMicroTaskPassed) {
                  document.getElementById("micro-task-editor")?.scrollIntoView({ behavior: "smooth" });
                }
              }
            }}
            title={blockReason || undefined}
            className={`font-semibold shadow-xs transition-all ${
              isCurrentStepCompleted
                ? "bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                : "bg-amber-100/90 text-amber-900 hover:bg-amber-200 border border-amber-300 cursor-pointer"
            }`}
          >
            {!isCurrentStepCompleted ? (
              <>
                <Lock className="w-3.5 h-3.5 mr-1.5 text-amber-600" />
                {hasMicroTask && !isMicroTaskPassed ? "Розв'яжіть мікрозадачу" : "Ознайомтеся з теорією"}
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
