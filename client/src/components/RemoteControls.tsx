import { ChevronLeft, ChevronRight, Lock, Radio } from 'lucide-react';
import { ControlMode, Participant } from '../types/syncro';

interface RemoteControlsProps {
  currentSlide: number;
  totalSlides: number;
  canControl: boolean;
  controlMode: ControlMode;
  activeController: Participant | null;
  onPrev: () => void;
  onNext: () => void;
  compact?: boolean;
}

export function RemoteControls({
  currentSlide,
  totalSlides,
  canControl,
  controlMode,
  activeController,
  onPrev,
  onNext,
  compact = false,
}: RemoteControlsProps) {
  const isFirst = currentSlide <= 1;
  const isLast = totalSlides > 0 && currentSlide >= totalSlides;

  const statusText =
    controlMode === 'free'
      ? 'Modo Libre — Todos pueden cambiar de diapositiva'
      : canControl
        ? 'Es tu turno — Tienes el control'
        : activeController
          ? `Modo Turno — Controla ${activeController.name}`
          : 'Modo Turno — Esperando asignación del Host';

  return (
    <div className="flex flex-col gap-3">
      {/* Status Banner */}
      <div
        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-xs font-medium ${
          canControl
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
            : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
        }`}
      >
        <span className="flex items-center gap-2 truncate">
          {canControl ? (
            <Radio className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          ) : (
            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          )}
          <span className="truncate">{statusText}</span>
        </span>
        <span className="shrink-0 font-mono text-sm font-bold text-white">
          {currentSlide} / {totalSlides > 0 ? totalSlides : '—'}
        </span>
      </div>

      {/* Navigation Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onPrev}
          disabled={!canControl || isFirst}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl border font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
            compact ? 'py-3.5 text-sm' : 'py-5 text-base sm:py-6 sm:text-lg'
          } border-slate-700 bg-slate-800/90 text-slate-100 hover:border-slate-500 hover:bg-slate-800`}
        >
          <ChevronLeft className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
          <span>Anterior</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!canControl || isLast}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
            compact ? 'py-3.5 text-sm' : 'py-5 text-base sm:py-6 sm:text-lg'
          } bg-indigo-600 text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500`}
        >
          <span>Siguiente</span>
          <ChevronRight className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
        </button>
      </div>
    </div>
  );
}
