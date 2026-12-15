import crypto from 'crypto';
import {
  ControlMode,
  Participant,
  RoomInternalState,
  RoomPublicState,
  SlideAction,
} from '../types/room';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;

export class RoomStore {
  private readonly rooms = new Map<string, RoomInternalState>();
  private readonly socketRoomIndex = new Map<string, string>();

  public normalizeRoomId(roomId: string): string {
    return roomId.trim().toUpperCase();
  }

  public generateRoomId(): string {
    let code = '';
    do {
      code = Array.from({ length: ROOM_CODE_LENGTH }, () => {
        const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
        return ROOM_CODE_ALPHABET[idx];
      }).join('');
    } while (this.rooms.has(code));
    return code;
  }

  public createRoom(params: {
    roomId?: string;
    pdfUrl: string;
    pdfPath: string;
    fileName: string;
  }): RoomInternalState {
    const roomId = params.roomId
      ? this.normalizeRoomId(params.roomId)
      : this.generateRoomId();
    const hostToken = crypto.randomBytes(24).toString('hex');

    const now = Date.now();
    const room: RoomInternalState = {
      roomId,
      hostToken,
      pdfUrl: params.pdfUrl,
      pdfPath: params.pdfPath,
      fileName: params.fileName,
      currentSlide: 1,
      totalSlides: 0,
      hostSocketId: null,
      controlMode: 'free',
      activeControllerId: null,
      participants: new Map<string, Participant>(),
      createdAt: now,
      lastActivityAt: now,
    };

    this.rooms.set(roomId, room);
    return room;
  }

  public getRoom(roomId: string): RoomInternalState | undefined {
    return this.rooms.get(this.normalizeRoomId(roomId));
  }

  public getRoomIdBySocket(socketId: string): string | undefined {
    return this.socketRoomIndex.get(socketId);
  }

  public toPublicState(room: RoomInternalState): RoomPublicState {
    const participants = Array.from(room.participants.values()).sort((a, b) => {
      if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
      return a.joinedAt - b.joinedAt;
    });

    return {
      roomId: room.roomId,
      pdfUrl: room.pdfUrl,
      fileName: room.fileName,
      currentSlide: room.currentSlide,
      totalSlides: room.totalSlides,
      hostSocketId: room.hostSocketId,
      controlMode: room.controlMode,
      activeControllerId: room.activeControllerId,
      participants,
    };
  }

  public joinRoom(params: {
    roomId: string;
    socketId: string;
    name: string;
    hostToken?: string;
  }): { room: RoomInternalState; participant: Participant } | null {
    const room = this.getRoom(params.roomId);
    if (!room) return null;

    const cleanName = params.name.trim().slice(0, 40) || 'Participante';
    const isHost = Boolean(params.hostToken && params.hostToken === room.hostToken);

    // If the host reconnects with a new socket, demote any stale host flag
    if (isHost && room.hostSocketId && room.hostSocketId !== params.socketId) {
      const prevHost = room.participants.get(room.hostSocketId);
      if (prevHost) {
        prevHost.isHost = false;
      }
      if (room.activeControllerId === room.hostSocketId) {
        room.activeControllerId = params.socketId;
      }
    }

    const participant: Participant = {
      socketId: params.socketId,
      name: cleanName,
      isHost,
      joinedAt: Date.now(),
    };

    room.participants.set(params.socketId, participant);
    this.socketRoomIndex.set(params.socketId, room.roomId);

    if (isHost) {
      room.hostSocketId = params.socketId;
      if (room.controlMode === 'turn' && !room.activeControllerId) {
        room.activeControllerId = params.socketId;
      }
    }

    room.lastActivityAt = Date.now();
    return { room, participant };
  }

  public leaveRoom(socketId: string): { room: RoomInternalState; roomId: string } | null {
    const roomId = this.socketRoomIndex.get(socketId);
    if (!roomId) return null;

    this.socketRoomIndex.delete(socketId);
    const room = this.rooms.get(roomId);
    if (!room) return null;

    room.participants.delete(socketId);

    if (room.hostSocketId === socketId) {
      room.hostSocketId = null;
    }

    if (room.activeControllerId === socketId) {
      // Fall back to the host if connected, otherwise first available participant
      if (room.hostSocketId && room.participants.has(room.hostSocketId)) {
        room.activeControllerId = room.hostSocketId;
      } else {
        const nextParticipant = room.participants.values().next().value as
          | Participant
          | undefined;
        room.activeControllerId = nextParticipant ? nextParticipant.socketId : null;
      }
    }

    room.lastActivityAt = Date.now();
    return { room, roomId };
  }

  public setTotalSlides(
    roomId: string,
    socketId: string,
    totalSlides: number
  ): RoomInternalState | null {
    const room = this.getRoom(roomId);
    if (!room || !room.participants.has(socketId)) return null;

    const parsed = Math.floor(totalSlides);
    if (!Number.isFinite(parsed) || parsed < 1) return null;

    // Allow setting when unset (0) or when updated by the host
    if (room.totalSlides === 0 || room.hostSocketId === socketId) {
      room.totalSlides = parsed;
      if (room.currentSlide > room.totalSlides) {
        room.currentSlide = room.totalSlides;
      }
      if (room.currentSlide < 1) {
        room.currentSlide = 1;
      }
    }

    return room;
  }

  public canControlSlides(room: RoomInternalState, socketId: string): boolean {
    if (!room.participants.has(socketId)) return false;
    if (room.controlMode === 'free') return true;
    return room.activeControllerId === socketId;
  }

  public changeSlide(params: {
    roomId: string;
    socketId: string;
    action: SlideAction;
    targetSlide?: number;
  }):
    | { ok: true; room: RoomInternalState; updatedBy: Participant }
    | { ok: false; code: 'ROOM_NOT_FOUND' | 'UNAUTHORIZED' | 'INVALID_SLIDE'; message: string } {
    const room = this.getRoom(params.roomId);
    if (!room) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'La sala solicitada no existe o ha expirado.',
      };
    }

    const participant = room.participants.get(params.socketId);
    if (!participant || !this.canControlSlides(room, params.socketId)) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'No tienes permiso para cambiar de diapositiva en este momento.',
      };
    }

    let nextSlide = room.currentSlide;
    if (params.action === 'next') {
      nextSlide = room.currentSlide + 1;
    } else if (params.action === 'prev') {
      nextSlide = room.currentSlide - 1;
    } else if (params.action === 'goto') {
      if (
        typeof params.targetSlide !== 'number' ||
        !Number.isFinite(params.targetSlide)
      ) {
        return {
          ok: false,
          code: 'INVALID_SLIDE',
          message: 'Número de diapositiva inválido.',
        };
      }
      nextSlide = Math.floor(params.targetSlide);
    }

    const maxSlide = room.totalSlides > 0 ? room.totalSlides : Math.max(nextSlide, 1);
    const clampedSlide = Math.max(1, Math.min(nextSlide, maxSlide));

    room.currentSlide = clampedSlide;
    room.lastActivityAt = Date.now();
    return { ok: true, room, updatedBy: participant };
  }

  public setControlMode(params: {
    roomId: string;
    socketId: string;
    mode: ControlMode;
  }):
    | { ok: true; room: RoomInternalState }
    | { ok: false; code: 'ROOM_NOT_FOUND' | 'UNAUTHORIZED'; message: string } {
    const room = this.getRoom(params.roomId);
    if (!room) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'La sala no existe.',
      };
    }

    if (room.hostSocketId !== params.socketId) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Solo el Host puede cambiar el modo de control.',
      };
    }

    room.controlMode = params.mode;

    if (params.mode === 'turn') {
      const currentValid =
        room.activeControllerId && room.participants.has(room.activeControllerId);
      if (!currentValid) {
        room.activeControllerId = room.hostSocketId;
      }
    }

    room.lastActivityAt = Date.now();
    return { ok: true, room };
  }

  public setTurn(params: {
    roomId: string;
    socketId: string;
    targetSocketId: string;
  }):
    | { ok: true; room: RoomInternalState }
    | { ok: false; code: 'ROOM_NOT_FOUND' | 'UNAUTHORIZED' | 'INVALID_PAYLOAD'; message: string } {
    const room = this.getRoom(params.roomId);
    if (!room) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'La sala no existe.',
      };
    }

    if (room.hostSocketId !== params.socketId) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Solo el Host puede asignar el turno de control.',
      };
    }

    if (!room.participants.has(params.targetSocketId)) {
      return {
        ok: false,
        code: 'INVALID_PAYLOAD',
        message: 'El participante seleccionado ya no está conectado.',
      };
    }

    room.controlMode = 'turn';
    room.activeControllerId = params.targetSocketId;
    room.lastActivityAt = Date.now();
    return { ok: true, room };
  }

  /**
   * Removes empty rooms that have been inactive for at least ttlMs,
   * returning their pdfPaths so the server can free temporary disk space.
   */
  public cleanupInactiveRooms(ttlMs: number): Array<{ roomId: string; pdfPath: string }> {
    const now = Date.now();
    const removed: Array<{ roomId: string; pdfPath: string }> = [];

    for (const [roomId, room] of this.rooms.entries()) {
      if (room.participants.size === 0 && now - room.lastActivityAt >= ttlMs) {
        this.rooms.delete(roomId);
        removed.push({ roomId, pdfPath: room.pdfPath });
      }
    }

    return removed;
  }
}

export const roomStore = new RoomStore();
