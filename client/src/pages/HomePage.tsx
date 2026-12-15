import { DragEvent, FormEvent, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  FileText,
  Layers,
  Loader2,
  Smartphone,
  Upload,
} from 'lucide-react';
import { API_URL, MAX_PDF_BYTES, MAX_PDF_MB } from '../config';
import { CreateRoomResponse, RoomExistsResponse } from '../types/syncro';
import { saveRoomSession } from '../utils/session';

export function HomePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Create room state
  const [hostName, setHostName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Join room state
  const [joinCode, setJoinCode] = useState('');
  const [guestName, setGuestName] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const validateAndSelectFile = (file: File | null) => {
    setCreateError(null);
    if (!file) return;

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setCreateError('Solo se permiten archivos PDF (.pdf).');
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setCreateError(`El archivo supera el límite máximo de ${MAX_PDF_MB} MB.`);
      return;
    }

    setSelectedFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    validateAndSelectFile(file);
  };

  const handleCreateRoom = async (event: FormEvent) => {
    event.preventDefault();
    setCreateError(null);

    if (!selectedFile) {
      setCreateError('Selecciona un archivo PDF para comenzar.');
      return;
    }

    const cleanHostName = hostName.trim() || 'Host';
    const formData = new FormData();
    formData.append('pdf', selectedFile);
    formData.append('hostName', cleanHostName);

    setCreating(true);
    try {
      const response = await fetch(`${API_URL}/api/rooms`, {
        method: 'POST',
        body: formData,
      });

      const data = (await response.json()) as Partial<CreateRoomResponse> & {
        error?: string;
      };

      if (!response.ok || !data.roomId || !data.hostToken) {
        throw new Error(data.error || 'No se pudo crear la sala.');
      }

      saveRoomSession(data.roomId, {
        name: cleanHostName,
        hostToken: data.hostToken,
      });

      navigate(`/room/${data.roomId}`);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Error de conexión con el servidor.';
      setCreateError(message);
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (event: FormEvent) => {
    event.preventDefault();
    setJoinError(null);

    const normalizedCode = joinCode.trim().toUpperCase();
    const cleanGuestName = guestName.trim();

    if (normalizedCode.length !== 6) {
      setJoinError('Ingresa un código de sala válido de 6 caracteres.');
      return;
    }

    if (!cleanGuestName) {
      setJoinError('Ingresa tu nombre para unirte a la sala.');
      return;
    }

    setJoining(true);
    try {
      const response = await fetch(`${API_URL}/api/rooms/${normalizedCode}`);
      const data = (await response.json()) as RoomExistsResponse;

      if (!response.ok || !data.exists) {
        throw new Error(data.error || 'No se encontró ninguna sala con ese código.');
      }

      saveRoomSession(normalizedCode, { name: cleanGuestName });
      navigate(`/room/${normalizedCode}`);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con la sala.';
      setJoinError(message);
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/40 via-slate-950 to-slate-950 px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <header className="mb-10 text-center sm:mb-14">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-300">
            <Layers className="h-3.5 w-3.5" />
            <span>Sincronización en tiempo real</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            Syncro
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-400 sm:text-base">
            Sube tu presentación en PDF y controla las diapositivas de forma
            sincronizada desde cualquier celular o laptop.
          </p>
        </header>

        {/* Main 2-column grid */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Option A: Create Room */}
          <section className="flex flex-col rounded-3xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl backdrop-blur sm:p-8">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Crear una sala</h2>
                <p className="text-xs text-slate-400">
                  Sube tu archivo PDF (máx. {MAX_PDF_MB} MB) y obtén un código de 6 caracteres
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateRoom} className="flex flex-1 flex-col gap-4">
              <div>
                <label
                  htmlFor="host-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  Tu nombre (Host)
                </label>
                <input
                  id="host-name"
                  type="text"
                  maxLength={40}
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  placeholder="Ej. Chicharrón 1"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* Drag and Drop zone */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Archivo de presentación (.pdf)
                </label>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition ${
                    isDragging
                      ? 'border-indigo-400 bg-indigo-500/10'
                      : selectedFile
                        ? 'border-emerald-500/50 bg-emerald-500/5'
                        : 'border-slate-700 bg-slate-950/50 hover:border-slate-500'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) =>
                      validateAndSelectFile(e.target.files?.[0] ?? null)
                    }
                  />

                  {selectedFile ? (
                    <>
                      <FileText className="mb-2 h-8 w-8 text-emerald-400" />
                      <p className="max-w-full truncate text-sm font-semibold text-emerald-200">
                        {selectedFile.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Clic
                        para cambiar
                      </p>
                    </>
                  ) : (
                    <>
                      <Upload className="mb-2 h-8 w-8 text-slate-400" />
                      <p className="text-sm font-medium text-slate-200">
                        Arrastra tu PDF aquí o haz clic para seleccionar
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Formato .pdf · Tamaño máximo {MAX_PDF_MB} MB
                      </p>
                    </>
                  )}
                </div>
              </div>

              {createError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>{createError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={creating || !selectedFile}
                className="mt-auto inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {creating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creando sala...</span>
                  </>
                ) : (
                  <>
                    <span>Crear sala y presentar</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </section>

          {/* Option B: Join Room */}
          <section className="flex flex-col rounded-3xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl backdrop-blur sm:p-8">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Unirse a una sala</h2>
                <p className="text-xs text-slate-400">
                  Usa tu dispositivo como control remoto en tiempo real
                </p>
              </div>
            </div>

            <form onSubmit={handleJoinRoom} className="flex flex-1 flex-col gap-4">
              <div>
                <label
                  htmlFor="room-code"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  Código de sala (6 caracteres)
                </label>
                <input
                  id="room-code"
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) =>
                    setJoinCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                    )
                  }
                  placeholder="Ej. ABC123"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 font-mono text-base tracking-[0.25em] text-white uppercase placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="guest-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  Tu nombre
                </label>
                <input
                  id="guest-name"
                  type="text"
                  maxLength={40}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Ej. Chicharrón 2"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              {joinError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>{joinError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={joining}
                className="mt-auto inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {joining ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Conectando...</span>
                  </>
                ) : (
                  <>
                    <span>Entrar al Control Remoto</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
