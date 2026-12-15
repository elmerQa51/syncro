export type ControlMode = 'free' | 'turn';

export interface Participant {
  socketId: string;
  name: string;
  isHost: boolean;
  joinedAt: number;
}

export interface RoomPublicState {
  roomId: string;
  pdfUrl: string;
  fileName: string;
  currentSlide: number;
  totalSlides: number;
  hostSocketId: string | null;
  controlMode: ControlMode;
  activeControllerId: string | null;
  participants: Participant[];
}

export type SlideAction = 'next' | 'prev' | 'goto';

export type RoomErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'INVALID_SLIDE'
  | 'INVALID_PAYLOAD';

export interface SlideUpdatedPayload {
  currentSlide: number;
  totalSlides: number;
  updatedBy: {
    socketId: string;
    name: string;
  };
}

export interface RoomErrorPayload {
  code: RoomErrorCode;
  message: string;
}

export interface CreateRoomResponse {
  roomId: string;
  hostToken: string;
  pdfUrl: string;
  fileName: string;
}

export interface RoomExistsResponse {
  exists: boolean;
  roomId?: string;
  fileName?: string;
  participantCount?: number;
  error?: string;
}

export interface ClientToServerEvents {
  'room:join': (payload: { roomId: string; name: string; hostToken?: string }) => void;
  'room:set_total_slides': (payload: { roomId: string; totalSlides: number }) => void;
  'slide:change': (payload: {
    roomId: string;
    action: SlideAction;
    targetSlide?: number;
  }) => void;
  'room:set_mode': (payload: { roomId: string; mode: ControlMode }) => void;
  'room:set_turn': (payload: { roomId: string; targetSocketId: string }) => void;
  'room:leave': (payload: { roomId: string }) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomPublicState) => void;
  'slide:updated': (payload: SlideUpdatedPayload) => void;
  'room:error': (error: RoomErrorPayload) => void;
}
