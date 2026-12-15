import { useState } from 'react';
import {
  Check,
  Copy,
  Maximize2,
  Unlock,
  UserCheck,
} from 'lucide-react';
import { ControlMode } from '../types/syncro';

interface HostControlsProps {
  roomId: string;
  controlMode: ControlMode;
  onChangeMode: (mode: ControlMode) => void;
  onEnterFullscreen: () => void;
}

export function HostControls({
  roomId,
  controlMode,
  onChangeMode,
  onEnterFullscreen,
}: HostControlsProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyInvite = async () => {
    const inviteUrl = `${window.location.origin}/room/${roomId}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for non-HTTPS local testing on mobile devices
      const input = document.createElement('input');
      input.value = inviteUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {/* Control mode segmented toggle */}
      <div
        className="inline-flex items-center rounded-xl border border-slate-700/80 bg-slate-900 p-1"
        role="group"
        aria-label="Modo de control de diapositivas"
      >
        <button
          type="button"
          onClick={() => onChangeMode('free')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            controlMode === 'free'
              ? 'bg-emerald-500/20 text-emerald-300 shadow-sm ring-1 ring-emerald-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Unlock className="h-3.5 w-3.5" />
          Modo Libre
        </button>
        <button
          type="button"
          onClick={() => onChangeMode('turn')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            controlMode === 'turn'
              ? 'bg-indigo-500/25 text-indigo-200 shadow-sm ring-1 ring-indigo-500/50'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <UserCheck className="h-3.5 w-3.5" />
          Modo Turno
        </button>
      </div>

      {/* Copy invite link */}
      <button
        type="button"
        onClick={handleCopyInvite}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:border-indigo-500/50 hover:bg-slate-800"
      >
        {copied ? (
          <>
            <Check className="h-4 w-4 text-emerald-400" />
            <span className="text-emerald-300">Enlace copiado</span>
          </>
        ) : (
          <>
            <Copy className="h-4 w-4 text-indigo-400" />
            <span>Copiar enlace</span>
          </>
        )}
      </button>

      {/* Fullscreen presentation mode */}
      <button
        type="button"
        onClick={onEnterFullscreen}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
      >
        <Maximize2 className="h-4 w-4" />
        <span>Pantalla Completa</span>
      </button>
    </div>
  );
}
