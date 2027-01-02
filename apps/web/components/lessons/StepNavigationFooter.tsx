"use client";

import { useTranslation } from "@/lib/i18n";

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
  hasRecommendedTasks: boolean;
  onPrev: () => void;
  onNext: () => void;
  onCompleteLesson: () => void;
  isCompleting: boolean;
  isRunnerBusy?: boolean;
  offline?: boolean;
}

function StepNavigationFooterComponent({
  currentStep,
  totalSteps,
  isTheoryRead,
  hasMicroTask,
  isMicroTaskPassed,
  isCurrentStepCompleted,
  isLessonCompleted,
  hasRecommendedTasks,
  onPrev,
  onNext,
  onCompleteLesson,
  isCompleting,
  isRunnerBusy = false,
  offline = false,
}: StepNavigationFooterProps) {
  const { locale } = useTranslation();
  const tr = React.useCallback((uk: string, en: string) => locale === "en" ? en : uk, [locale]);
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === totalSteps - 1 || totalSteps === 0;

  // Determine why next step is blocked
  const getBlockReason = () => {
    if (isCurrentStepCompleted) return null;
    if (!isTheoryRead && hasMicroTask && !isMicroTaskPassed) {
      return tr("Опрацюйте теорію до кінця та розв'яжіть мікрозадачу", "Finish the theory and exercise");
    }
    if (!isTheoryRead) {
      return tr("Ознайомтеся з теоретичним матеріалом до кінця", "Review the theory first");
    }
    if (hasMicroTask && !isMicroTaskPassed) {
      return tr("Успішно перевірте розв'язок мікрозадачі для переходу", "Verify the exercise solution to continue");
    }
    return tr("Виконайте поточний крок для переходу", "Complete this step to continue");
  };

  const blockReason = getBlockReason();

  return (
    <div className="min-w-0 bg-white p-3 sm:p-6 rounded-2xl border border-stone-200 shadow-xs space-y-3">
      {/* Current Step Checklist */}
      <div className="flex flex-wrap items-center justify-between text-xs text-stone-600 gap-3 pb-3 border-b border-stone-100">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <span className="font-semibold text-stone-800">
            {tr(`Вимоги кроку ${currentStep + 1}:`, `Step ${currentStep + 1} requirements:`)}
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
            {tr("Теорія:", "Theory:")} {isTheoryRead ? tr("Опрацьовано", "Reviewed") : tr("Не прочитано", "Unread")}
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
              {tr("Мікрозадача:", "Exercise:")} {isMicroTaskPassed ? tr("Завершення зафіксовано", "Completion recorded") : tr("Очікує розв'язку", "Pending solution")}
            </span>
          )}
        </div>

        {isCurrentStepCompleted ? (
          <span role="status" className="text-emerald-700 font-bold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            {tr("Крок виконано на 100%", "Step 100% complete")}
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
                {tr("Щоб перейти далі: підтвердіть опрацювання теорії та запустіть перевірку мікрозадачі.", "Confirm the theory review and run the exercise check to continue.")}
              </>
            ) : !isTheoryRead ? (
              <>
                {tr("Щоб перейти далі: ознайомтеся з теоретичним матеріалом вище та натисніть «Підтвердити ознайомлення з теорією».", "Review the theory above and confirm it to continue.")}
              </>
            ) : (
              <>
                {tr("Щоб перейти далі: напишіть код розв'язку в редакторі мікрозадачі та натисніть зелену кнопку «Перевірити розв'язок».", "Write the exercise solution and select Verify solution to continue.")}
              </>
            )}
          </span>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 pt-1">
        <Button
          variant="secondary"
          onClick={onPrev}
          disabled={isFirstStep}
          className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-stone-700 font-medium"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          {tr("Попередній крок", "Previous step")}
        </Button>

        {isLastStep ? (
          <Button
            variant="primary"
            onClick={onCompleteLesson}
            disabled={!isCurrentStepCompleted || isCompleting || isRunnerBusy || offline}
            className={`h-auto min-h-11 max-w-full whitespace-normal py-2 font-bold shadow-xs transition-all ${
              isCurrentStepCompleted
                ? "bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                : "bg-stone-200 text-stone-400 cursor-not-allowed"
            }`}
          >
            {isCompleting ? (
              tr("Збереження...", "Saving...")
            ) : isRunnerBusy ? (
              tr("Завершення перевірки...", "Finishing check...")
            ) : isLessonCompleted ? (
              <>
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                {hasRecommendedTasks
                  ? tr("Переглянути варіанти практики", "View practice options")
                  : tr("Повернутися до модуля", "Back to module")}
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-1.5 text-amber-300" />
                {hasRecommendedTasks
                  ? tr("Завершити урок і переглянути варіанти практики", "Complete lesson and view practice options")
                  : tr("Завершити урок і повернутися до модуля", "Complete lesson and return to module")}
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
                  const theory = document.getElementById("theory-viewer-block");
                  theory?.focus();
                  theory?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                } else if (hasMicroTask && !isMicroTaskPassed) {
                  const editor = document.getElementById("micro-task-editor");
                  editor?.focus();
                  editor?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                }
              }
            }}
            title={blockReason || undefined}
            className={`h-auto min-h-11 max-w-full whitespace-normal py-2 font-semibold shadow-xs transition-all ${
              isCurrentStepCompleted
                ? "bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                : "bg-amber-100/90 text-amber-900 hover:bg-amber-200 border border-amber-300 cursor-pointer"
            }`}
          >
            {!isCurrentStepCompleted ? (
              <>
                <Lock className="w-3.5 h-3.5 mr-1.5 text-amber-600" />
                {hasMicroTask && !isMicroTaskPassed ? tr("Розв'яжіть мікрозадачу", "Complete exercise") : tr("Ознайомтеся з теорією", "Review theory")}
              </>
            ) : (
              <>
                {tr("Наступний крок", "Next step")}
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
