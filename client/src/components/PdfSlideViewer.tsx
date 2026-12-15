import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Loader2, AlertCircle } from 'lucide-react';
import { API_URL } from '../config';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfSlideViewerProps {
  pdfUrl: string;
  pageNumber: number;
  onDocumentLoaded?: (numPages: number) => void;
  className?: string;
}

export function PdfSlideViewer({
  pdfUrl,
  pageNumber,
  onDocumentLoaded,
  className = '',
}: PdfSlideViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const onDocumentLoadedRef = useRef(onDocumentLoaded);
  onDocumentLoadedRef.current = onDocumentLoaded;

  const [docReady, setDocReady] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  const resolvedUrl = pdfUrl.startsWith('http') ? pdfUrl : `${API_URL}${pdfUrl}`;

  // Observe container resize so slides fit crisply in normal, mobile, and fullscreen views
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setContainerSize((prev) => {
        const width = Math.floor(rect.width);
        const height = Math.floor(rect.height);
        if (prev.width === width && prev.height === height) return prev;
        return { width, height };
      });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load PDF document once per URL
  useEffect(() => {
    let cancelled = false;
    setDocReady(false);
    setLoadError(null);

    const loadingTask = pdfjsLib.getDocument({
      url: resolvedUrl,
      withCredentials: false,
      disableRange: false,
      disableStream: false,
      rangeChunkSize: 262144, // 256 KB chunks for faster streaming of large decks (60+ slides)
    });

    loadingTask.promise
      .then((pdf) => {
        if (cancelled) {
          void pdf.destroy();
          return;
        }
        pdfDocRef.current = pdf;
        setNumPages(pdf.numPages);
        setDocReady(true);
        onDocumentLoadedRef.current?.(pdf.numPages);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : 'No se pudo cargar el archivo PDF.';
        setLoadError(message);
      });

    return () => {
      cancelled = true;
      void loadingTask.destroy();
      if (pdfDocRef.current) {
        void pdfDocRef.current.destroy();
        pdfDocRef.current = null;
      }
    };
  }, [resolvedUrl]);

  // Render active page onto HiDPI canvas whenever page or container size changes
  useEffect(() => {
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!docReady || !pdf || !canvas) return;
    if (containerSize.width < 20 || containerSize.height < 20) return;

    const safePage = Math.max(1, Math.min(pageNumber, numPages || 1));
    let cancelled = false;

    const renderPage = async () => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }

      try {
        const page = await pdf.getPage(safePage);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const scaleX = containerSize.width / baseViewport.width;
        const scaleY = containerSize.height / baseViewport.height;
        const fitScale = Math.max(0.1, Math.min(scaleX, scaleY));

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const viewport = page.getViewport({ scale: fitScale });
        const renderViewport = page.getViewport({ scale: fitScale * dpr });

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(renderViewport.width);
        canvas.height = Math.floor(renderViewport.height);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const renderTask = page.render({
          canvasContext: ctx,
          viewport: renderViewport,
        });
        renderTaskRef.current = renderTask;

        await renderTask.promise;
        renderTaskRef.current = null;
      } catch (err: unknown) {
        const isCancel =
          err instanceof Error && err.name === 'RenderingCancelledException';
        if (!isCancel && !cancelled) {
          console.error('[PdfSlideViewer] Render error:', err);
        }
      }
    };

    void renderPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [docReady, numPages, pageNumber, containerSize]);

  return (
    <div
      ref={containerRef}
      className={`relative flex h-full w-full items-center justify-center overflow-hidden ${className}`}
    >
      {loadError ? (
        <div className="flex max-w-md flex-col items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-950/40 p-6 text-center text-rose-200">
          <AlertCircle className="h-8 w-8 text-rose-400" />
          <p className="font-medium">No se pudo cargar la presentación</p>
          <p className="text-xs text-rose-300/80">{loadError}</p>
        </div>
      ) : !docReady ? (
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
          <p className="text-sm">Cargando diapositivas...</p>
        </div>
      ) : null}

      <canvas
        ref={canvasRef}
        className={`rounded-lg shadow-2xl transition-opacity duration-150 ${
          docReady && !loadError ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
