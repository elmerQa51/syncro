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

export interface RoomInternalState {
  roomId: string;
  hostToken: string;
  pdfUrl: string;
  pdfPath: string;
  fileName: string;
  currentSlide: number;
  totalSlides: number;
  hostSocketId: string | null;
  controlMode: ControlMode;
  activeControllerId: string | null;
  participants: Map<string, Participant>;
  createdAt: number;
  lastActivityAt: number;
}

export type SlideAction = 'next' | 'prev' | 'goto';

export type RoomErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'INVALID_SLIDE'
  | 'INVALID_PAYLOAD';

export interface RoomJoinPayload {
  roomId: string;
  name: string;
  hostToken?: string;
}

export interface SetTotalSlidesPayload {
  roomId: string;
  totalSlides: number;
}

export interface SlideChangePayload {
  roomId: string;
  action: SlideAction;
  targetSlide?: number;
}

export interface SetModePayload {
  roomId: string;
  mode: ControlMode;
}

export interface SetTurnPayload {
  roomId: string;
  targetSocketId: string;
}

export interface RoomLeavePayload {
  roomId: string;
}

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

export interface ClientToServerEvents {
  'room:join': (payload: RoomJoinPayload) => void;
  'room:set_total_slides': (payload: SetTotalSlidesPayload) => void;
  'slide:change': (payload: SlideChangePayload) => void;
  'room:set_mode': (payload: SetModePayload) => void;
  'room:set_turn': (payload: SetTurnPayload) => void;
  'room:leave': (payload: RoomLeavePayload) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomPublicState) => void;
  'slide:updated': (payload: SlideUpdatedPayload) => void;
  'room:error': (error: RoomErrorPayload) => void;
}
