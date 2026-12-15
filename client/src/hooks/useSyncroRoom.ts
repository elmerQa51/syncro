import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_URL } from '../config';
import {
  ClientToServerEvents,
  ControlMode,
  Participant,
  RoomErrorPayload,
  RoomPublicState,
  ServerToClientEvents,
  SlideUpdatedPayload,
} from '../types/syncro';

type SyncroClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

interface UseSyncroRoomParams {
  roomId: string;
  userName: string | null;
  hostToken?: string;
}

export interface UseSyncroRoomReturn {
  roomState: RoomPublicState | null;
  mySocketId: string | null;
  me: Participant | null;
  isHost: boolean;
  canControl: boolean;
  activeController: Participant | null;
  isConnected: boolean;
  lastUpdatedBy: SlideUpdatedPayload['updatedBy'] | null;
  error: RoomErrorPayload | null;
  clearError: () => void;
  nextSlide: () => void;
  prevSlide: () => void;
  goToSlide: (slide: number) => void;
  setControlMode: (mode: ControlMode) => void;
  setTurn: (targetSocketId: string) => void;
  reportTotalSlides: (totalSlides: number) => void;
}

export function useSyncroRoom({
  roomId,
  userName,
  hostToken,
}: UseSyncroRoomParams): UseSyncroRoomReturn {
  const socketRef = useRef<SyncroClientSocket | null>(null);
  const [roomState, setRoomState] = useState<RoomPublicState | null>(null);
  const [mySocketId, setMySocketId] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<RoomErrorPayload | null>(null);
  const [lastUpdatedBy, setLastUpdatedBy] = useState<
    SlideUpdatedPayload['updatedBy'] | null
  >(null);

  const normalizedRoomId = roomId.trim().toUpperCase();

  useEffect(() => {
    if (!normalizedRoomId || !userName) {
      return;
    }

    const socket: SyncroClientSocket = io(API_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    const join = () => {
      setIsConnected(true);
      setMySocketId(socket.id ?? null);
      socket.emit('room:join', {
        roomId: normalizedRoomId,
        name: userName,
        hostToken,
      });
    };

    socket.on('connect', join);

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('room:state', (state) => {
      setRoomState(state);
      setError(null);
    });

    socket.on('slide:updated', (payload) => {
      setRoomState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          currentSlide: payload.currentSlide,
          totalSlides: payload.totalSlides || prev.totalSlides,
        };
      });
      setLastUpdatedBy(payload.updatedBy);
    });

    socket.on('room:error', (roomError) => {
      setError(roomError);
    });

    return () => {
      if (socket.connected) {
        socket.emit('room:leave', { roomId: normalizedRoomId });
      }
      socket.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [normalizedRoomId, userName, hostToken]);

  const me = useMemo(() => {
    if (!roomState || !mySocketId) return null;
    return roomState.participants.find((p) => p.socketId === mySocketId) ?? null;
  }, [roomState, mySocketId]);

  const isHost = Boolean(me?.isHost);

  const activeController = useMemo(() => {
    if (!roomState || !roomState.activeControllerId) return null;
    return (
      roomState.participants.find(
        (p) => p.socketId === roomState.activeControllerId
      ) ?? null
    );
  }, [roomState]);

  const canControl = useMemo(() => {
    if (!roomState || !mySocketId || !isConnected) return false;
    if (roomState.controlMode === 'free') return true;
    return roomState.activeControllerId === mySocketId;
  }, [roomState, mySocketId, isConnected]);

  const nextSlide = useCallback(() => {
    if (!canControl || !socketRef.current) return;
    if (roomState && roomState.totalSlides > 0 && roomState.currentSlide >= roomState.totalSlides) {
      return;
    }
    socketRef.current.emit('slide:change', {
      roomId: normalizedRoomId,
      action: 'next',
    });
  }, [canControl, normalizedRoomId, roomState]);

  const prevSlide = useCallback(() => {
    if (!canControl || !socketRef.current) return;
    if (roomState && roomState.currentSlide <= 1) {
      return;
    }
    socketRef.current.emit('slide:change', {
      roomId: normalizedRoomId,
      action: 'prev',
    });
  }, [canControl, normalizedRoomId, roomState]);

  const goToSlide = useCallback(
    (slide: number) => {
      if (!canControl || !socketRef.current) return;
      socketRef.current.emit('slide:change', {
        roomId: normalizedRoomId,
        action: 'goto',
        targetSlide: slide,
      });
    },
    [canControl, normalizedRoomId]
  );

  const setControlMode = useCallback(
    (mode: ControlMode) => {
      if (!isHost || !socketRef.current) return;
      socketRef.current.emit('room:set_mode', {
        roomId: normalizedRoomId,
        mode,
      });
    },
    [isHost, normalizedRoomId]
  );

  const setTurn = useCallback(
    (targetSocketId: string) => {
      if (!isHost || !socketRef.current) return;
      socketRef.current.emit('room:set_turn', {
        roomId: normalizedRoomId,
        targetSocketId,
      });
    },
    [isHost, normalizedRoomId]
  );

  const reportTotalSlides = useCallback(
    (totalSlides: number) => {
      if (!socketRef.current || totalSlides < 1) return;
      socketRef.current.emit('room:set_total_slides', {
        roomId: normalizedRoomId,
        totalSlides,
      });
    },
    [normalizedRoomId]
  );

  const clearError = useCallback(() => setError(null), []);

  // Keyboard navigation (Arrow keys / PageUp / PageDown) when user has control
  useEffect(() => {
    if (!canControl) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (
        event.key === 'ArrowRight' ||
        event.key === 'ArrowDown' ||
        event.key === 'PageDown'
      ) {
        event.preventDefault();
        nextSlide();
      } else if (
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowUp' ||
        event.key === 'PageUp'
      ) {
        event.preventDefault();
        prevSlide();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canControl, nextSlide, prevSlide]);

  return {
    roomState,
    mySocketId,
    me,
    isHost,
    canControl,
    activeController,
    isConnected,
    lastUpdatedBy,
    error,
    clearError,
    nextSlide,
    prevSlide,
    goToSlide,
    setControlMode,
    setTurn,
    reportTotalSlides,
  };
}
