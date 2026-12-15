import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Minimize2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { API_URL } from '../config';
import { useSyncroRoom } from '../hooks/useSyncroRoom';
import { PdfSlideViewer } from '../components/PdfSlideViewer';
import { HostControls } from '../components/HostControls';
import { RemoteControls } from '../components/RemoteControls';
import { ParticipantsList } from '../components/ParticipantsList';
import { RoomExistsResponse } from '../types/syncro';
import { loadRoomSession, saveRoomSession } from '../utils/session';

export function RoomPage() {
  const { roomId: rawRoomId = '' } = useParams<{ roomId: string }>();
  const roomId = rawRoomId.trim().toUpperCase();

  const storedSession = loadRoomSession(roomId);
  const [userName, setUserName] = useState<string | null>(
    storedSession?.name ?? null
  );
  const [hostToken] = useState<string | undefined>(storedSession?.hostToken);
  const [pendingName, setPendingName] = useState('');
  const [roomMeta, setRoomMeta] = useState<RoomExistsResponse | null>(null);
  const [checkingRoom, setCheckingRoom] = useState(!storedSession);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showRoomCode, setShowRoomCode] = useState(false);

  // When opening /room/:roomId directly without a saved session, verify room exists
  useEffect(() => {
    if (userName || !roomId) return;

    let cancelled = false;
    setCheckingRoom(true);

    fetch(`${API_URL}/api/rooms/${roomId}`)
      .then((res) => res.json() as Promise<RoomExistsResponse>)
      .then((data) => {
        if (!cancelled) {
          setRoomMeta(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRoomMeta({
            exists: false,
            error: 'No se pudo conectar con el servidor.',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingRoom(false);
      });

    return () => {
      cancelled = true;
    };
  }, [roomId, userName]);

  // Track Fullscreen API state
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const {
    roomState,
    mySocketId,
    isHost,
    canControl,
    activeController,
    isConnected,
    lastUpdatedBy,
    error,
    clearError,
    nextSlide,
    prevSlide,
    setControlMode,
    setTurn,
    reportTotalSlides,
  } = useSyncroRoom({
    roomId,
    userName,
    hostToken,
  });

  const handleDirectJoin = (event: FormEvent) => {
    event.preventDefault();
    const clean = pendingName.trim();
    if (!clean) return;
    saveRoomSession(roomId, { name: clean });
    setUserName(clean);
  };

  const handleEnterFullscreen = async () => {
    if (!stageRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await stageRef.current.requestFullscreen();
      }
    } catch (err) {
      console.error('[Syncro] Fullscreen error:', err);
    }
  };

  const handleExitFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.error('[Syncro] Exit fullscreen error:', err);
    }
  };

  // Direct link join gate (when user opens /room/:roomId directly)
  if (!userName) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl sm:p-8">
          <Link
            to="/"
            className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Volver al inicio
          </Link>

          {checkingRoom ? (
            <div className="flex flex-col items-center gap-3 py-8 text-slate-400">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
              <p className="text-sm">Verificando sala {roomId}...</p>
            </div>
          ) : roomMeta && !roomMeta.exists ? (
            <div className="space-y-4 text-center">
              <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
              <h1 className="text-lg font-bold text-white">Sala no encontrada</h1>
              <p className="text-sm text-slate-400">
                {roomMeta.error ||
                  `La sala ${roomId} no existe o ya no está activa.`}
              </p>
              <Link
                to="/"
                className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Ir a la pantalla de inicio
              </Link>
            </div>
          ) : (
            <form onSubmit={handleDirectJoin} className="space-y-4">
              <div>
                <span className="inline-block rounded-lg bg-indigo-500/15 px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-indigo-300">
                  SALA {roomId}
                </span>
                <h1 className="mt-2 text-xl font-bold text-white">
                  Unirse a la presentación
                </h1>
                {roomMeta?.fileName && (
                  <p className="mt-1 truncate text-xs text-slate-400">
                    {roomMeta.fileName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="direct-join-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  Tu nombre
                </label>
                <input
                  id="direct-join-name"
                  type="text"
                  autoFocus
                  maxLength={40}
                  value={pendingName}
                  onChange={(e) => setPendingName(e.target.value)}
                  placeholder="Ej. Chicharrón 2"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <button
                type="submit"
                disabled={!pendingName.trim()}
                className="w-full cursor-pointer rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Entrar al Control Remoto
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Room not found error after socket join attempt
  if (error?.code === 'ROOM_NOT_FOUND' && !roomState) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
        <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="text-xl font-bold text-white">Sala no disponible</h1>
          <p className="text-sm text-slate-400">{error.message}</p>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  if (!roomState) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-950 text-slate-300">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
        <p className="text-sm">Sincronizando sala {roomId}...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex items-center gap-2 text-sm font-bold text-white hover:text-indigo-300"
            >
              <Layers className="h-5 w-5 text-indigo-400" />
              <span>Syncro</span>
            </Link>
            <span className="h-4 w-px bg-slate-700" />
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1">
              <span
                className="font-mono text-xs font-bold tracking-widest text-indigo-300 select-none"
                aria-label={showRoomCode ? `Código de sala ${roomState.roomId}` : 'Código de sala oculto'}
              >
                {showRoomCode ? roomState.roomId : '••••••'}
              </span>
              <button
                type="button"
                onClick={() => setShowRoomCode((prev) => !prev)}
                title={showRoomCode ? 'Ocultar código de sala' : 'Mostrar código de sala'}
                aria-label={showRoomCode ? 'Ocultar código de sala' : 'Mostrar código de sala'}
                className="cursor-pointer rounded p-0.5 text-indigo-300/80 transition hover:bg-indigo-500/20 hover:text-white"
              >
                {showRoomCode ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium ${
                isConnected ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {isConnected ? (
                <>
                  <Wifi className="h-3.5 w-3.5" /> En vivo
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" /> Reconectando...
                </>
              )}
            </span>
          </div>

          {isHost ? (
            <HostControls
              roomId={roomState.roomId}
              controlMode={roomState.controlMode}
              onChangeMode={setControlMode}
              onEnterFullscreen={handleEnterFullscreen}
            />
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="rounded-full bg-slate-800 px-3 py-1 font-medium text-slate-200">
                Vista Control Remoto
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Transient Error Banner */}
      {error && (
        <div className="mx-auto mt-3 w-full max-w-7xl px-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              {error.message}
            </span>
            <button
              type="button"
              onClick={clearError}
              className="cursor-pointer font-semibold text-rose-300 hover:text-white"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 p-4 lg:grid lg:grid-cols-[1fr_300px]">
        {/* Presentation Stage + Controls */}
        <section className="flex flex-col gap-4">
          {/* Slide Stage (Fullscreen target) */}
          <div
            ref={stageRef}
            className={`group relative flex items-center justify-center overflow-hidden ${
              isFullscreen
                ? 'h-screen w-screen bg-black p-0'
                : isHost
                  ? 'h-[54vh] min-h-[320px] rounded-2xl border border-slate-800 bg-slate-900/90 p-3 sm:h-[65vh] sm:p-5'
                  : 'h-[36vh] min-h-[220px] rounded-2xl border border-slate-800 bg-slate-900/90 p-2 sm:h-[48vh] sm:p-4'
            }`}
          >
            <PdfSlideViewer
              pdfUrl={roomState.pdfUrl}
              pageNumber={roomState.currentSlide}
              onDocumentLoaded={reportTotalSlides}
            />

            {/* Fullscreen hover-only minimal exit control */}
            {isFullscreen && (
              <button
                type="button"
                onClick={handleExitFullscreen}
                className="fixed top-4 right-4 z-50 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-black/60 px-3.5 py-2 text-xs font-medium text-white opacity-0 backdrop-blur transition group-hover:opacity-100 hover:bg-black/80"
              >
                <Minimize2 className="h-4 w-4" />
                Salir (Esc)
              </button>
            )}
          </div>

          {/* Controls */}
          <RemoteControls
            currentSlide={roomState.currentSlide}
            totalSlides={roomState.totalSlides}
            canControl={canControl}
            controlMode={roomState.controlMode}
            activeController={activeController}
            onPrev={prevSlide}
            onNext={nextSlide}
            compact={isHost}
          />

          {/* Subtle metadata footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="truncate">{roomState.fileName}</span>
            <span>
              {lastUpdatedBy
                ? `Último cambio por ${lastUpdatedBy.name}`
                : 'Usa las flechas ← / → del teclado cuando tengas control'}
            </span>
          </div>
        </section>

        {/* Participants Sidebar */}
        <aside className="flex flex-col gap-4">
          <ParticipantsList
            participants={roomState.participants}
            mySocketId={mySocketId}
            isHost={isHost}
            controlMode={roomState.controlMode}
            activeControllerId={roomState.activeControllerId}
            onAssignTurn={setTurn}
          />
        </aside>
      </main>
    </div>
  );
}
