import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { NoteQuizQuestion } from "@/lib/types";
import { Brain, CheckCircle2, XCircle, ArrowRight, Sparkles, RotateCcw } from "lucide-react";

interface NoteQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLoading: boolean;
  questions: NoteQuizQuestion[];
  rationale: string;
  noteTitle?: string;
}

export function NoteQuizModal({
  isOpen,
  onClose,
  isLoading,
  questions,
  rationale,
  noteTitle,
}: NoteQuizModalProps) {
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [selectedOption, setSelectedOption] = React.useState<number | null>(null);
  const [score, setScore] = React.useState(0);
  const [isCompleted, setIsCompleted] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setCurrentIdx(0);
      setSelectedOption(null);
      setScore(0);
      setIsCompleted(false);
    }
  }, [isOpen, questions]);

  const currentQuestion = questions[currentIdx];

  const handleSelectOption = (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    if (currentQuestion && idx === currentQuestion.correct_index) {
      setScore((prev) => prev + 1);
    }
  };

  const handleNext = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOption(null);
    } else {
      setIsCompleted(true);
    }
  };

  const handleRestart = () => {
    setCurrentIdx(0);
    setSelectedOption(null);
    setScore(0);
    setIsCompleted(false);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="">
      <div className="space-y-5">
        {/* Modal Header */}
        <div className="flex items-center gap-3 pb-3 border-b border-stone-100">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <Brain className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-stone-900">
                Active Recall: Перевірка пам'яті
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                +15 XP
              </span>
            </div>
            <p className="text-xs text-stone-500 line-clamp-1">
              {noteTitle ? `За нотаткою: «${noteTitle}»` : "За вашими інженерними конспектами"}
            </p>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="py-12 text-center space-y-3">
            <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-medium text-stone-600">
              Генерація запитань Active Recall за вашими конспектами...
            </p>
            <p className="text-xs text-stone-400">
              Виділяємо ключові патерни та формуємо тестові кейси
            </p>
          </div>
        )}

        {/* Empty Questions State */}
        {!isLoading && questions.length === 0 && (
          <div className="py-10 text-center space-y-3">
            <p className="text-stone-600 text-sm">
              У цій нотатці ще недостатньо тексту для побудови квізу.
            </p>
            <p className="text-xs text-stone-400">
              Додайте трохи більше інженерних описів, правил чи коду.
            </p>
            <Button onClick={onClose} variant="secondary" size="sm">
              Зрозуміло
            </Button>
          </div>
        )}

        {/* Quiz In Progress */}
        {!isLoading && questions.length > 0 && !isCompleted && currentQuestion && (
          <div className="space-y-4">
            {/* Progress Bar & Counter */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-stone-500">
                <span>
                  Питання {currentIdx + 1} з {questions.length}
                </span>
                <span>
                  Правильно: {score} / {currentIdx}
                </span>
              </div>
              <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Question Prompt */}
            <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-sm font-semibold text-stone-900 leading-relaxed">
              {currentQuestion.prompt}
            </div>

            {/* Options */}
            <div className="space-y-2">
              {currentQuestion.options.map((option, idx) => {
                const isSelected = selectedOption === idx;
                const isCorrect = idx === currentQuestion.correct_index;
                const showFeedback = selectedOption !== null;

                let optionStyle = "border-stone-200 bg-white hover:border-indigo-300 hover:bg-stone-50/70 text-stone-800";

                if (showFeedback) {
                  if (isCorrect) {
                    optionStyle = "border-emerald-300 bg-emerald-50 text-emerald-950 font-medium";
                  } else if (isSelected) {
                    optionStyle = "border-rose-300 bg-rose-50 text-rose-950 line-through";
                  } else {
                    optionStyle = "border-stone-200 bg-stone-50/40 opacity-60";
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectOption(idx)}
                    disabled={showFeedback}
                    className={`w-full p-3.5 rounded-xl border text-xs sm:text-sm text-left transition-all flex items-start gap-2.5 cursor-pointer ${optionStyle}`}
                  >
                    <span className="w-5 h-5 rounded-full border border-stone-300 flex items-center justify-center shrink-0 text-xs font-bold text-stone-500">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="flex-1">{option}</span>
                    {showFeedback && isCorrect && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    {showFeedback && isSelected && !isCorrect && (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Explanation box after answer */}
            {selectedOption !== null && (
              <div className="p-3.5 bg-indigo-50/70 rounded-xl border border-indigo-100 text-xs text-indigo-950 space-y-1 animate-in fade-in">
                <span className="font-bold block text-indigo-900">Пояснення:</span>
                <p className="leading-relaxed">{currentQuestion.explanation}</p>
              </div>
            )}

            {/* Next Button */}
            {selectedOption !== null && (
              <div className="pt-2 flex justify-end">
                <Button onClick={handleNext} className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold">
                  <span>{currentIdx < questions.length - 1 ? "Наступне питання" : "Завершити тест"}</span>
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Completion Screen */}
        {!isLoading && isCompleted && (
          <div className="py-6 text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mx-auto">
              <Sparkles className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h3 className="text-xl font-bold text-stone-900">
                Active Recall завершено!
              </h3>
              <p className="text-xs text-stone-500">
                Результат: {score} з {questions.length} правильних відповідей ({Math.round((score / Math.max(1, questions.length)) * 100)}%)
              </p>
            </div>

            {rationale && (
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs text-stone-600 text-left leading-relaxed">
                <span className="font-bold text-stone-800 block mb-0.5">Методичний висновок:</span>
                {rationale}
              </div>
            )}

            <div className="flex items-center justify-center gap-3 pt-2">
              <Button onClick={handleRestart} variant="secondary" size="sm">
                <RotateCcw className="w-3.5 h-3.5 mr-1" />
                Пройти знову
              </Button>
              <Button onClick={onClose} className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold" size="sm">
                Повернутися до нотаток
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
