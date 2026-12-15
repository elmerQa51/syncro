import { Crown, Hand, Users } from 'lucide-react';
import { ControlMode, Participant } from '../types/syncro';

interface ParticipantsListProps {
  participants: Participant[];
  mySocketId: string | null;
  isHost: boolean;
  controlMode: ControlMode;
  activeControllerId: string | null;
  onAssignTurn: (socketId: string) => void;
}

export function ParticipantsList({
  participants,
  mySocketId,
  isHost,
  controlMode,
  activeControllerId,
  onAssignTurn,
}: ParticipantsListProps) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <Users className="h-4 w-4 text-indigo-400" />
          <span>Participantes</span>
        </div>
        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
          {participants.length}
        </span>
      </div>

      {isHost && controlMode === 'turn' && (
        <p className="mb-3 text-xs text-slate-400">
          Haz clic en un participante para darle el control de las diapositivas.
        </p>
      )}

      <ul className="space-y-2 overflow-y-auto max-h-64 lg:max-h-[420px] pr-1">
        {participants.map((participant) => {
          const isMe = participant.socketId === mySocketId;
          const hasTurn =
            controlMode === 'turn' &&
            activeControllerId === participant.socketId;
          const canSelect = isHost;

          return (
            <li key={participant.socketId}>
              <button
                type="button"
                disabled={!canSelect}
                onClick={() => canSelect && onAssignTurn(participant.socketId)}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                  hasTurn
                    ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-100'
                    : 'border-slate-800 bg-slate-950/60 text-slate-200'
                } ${
                  canSelect
                    ? 'cursor-pointer hover:border-indigo-500/50 hover:bg-slate-800/80'
                    : 'cursor-default'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      participant.isHost
                        ? 'bg-amber-500/20 text-amber-300'
                        : hasTurn
                          ? 'bg-indigo-500/30 text-indigo-200'
                          : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {participant.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium">
                        {participant.name}
                      </span>
                      {isMe && (
                        <span className="shrink-0 text-[11px] text-slate-400">
                          (Tú)
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      {participant.isHost ? (
                        <span className="inline-flex items-center gap-1 text-amber-300/90">
                          <Crown className="h-3 w-3" /> Host
                        </span>
                      ) : (
                        <span>Control Remoto</span>
                      )}
                    </div>
                  </div>
                </div>

                {controlMode === 'turn' ? (
                  hasTurn ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-500 px-2.5 py-1 text-[11px] font-semibold text-white">
                      <Hand className="h-3 w-3" /> En turno
                    </span>
                  ) : isHost ? (
                    <span className="shrink-0 text-[11px] font-medium text-slate-400">
                      Dar turno
                    </span>
                  ) : null
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" title="Puede controlar" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
