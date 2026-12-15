import { Server, Socket } from 'socket.io';
import { roomStore } from '../services/roomStore';
import {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../types/room';

type SyncroIO = Server<ClientToServerEvents, ServerToClientEvents>;
type SyncroSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export function registerSocketHandlers(io: SyncroIO): void {
  io.on('connection', (socket: SyncroSocket) => {
    socket.on('room:join', (payload) => {
      if (!payload || typeof payload.roomId !== 'string' || typeof payload.name !== 'string') {
        socket.emit('room:error', {
          code: 'INVALID_PAYLOAD',
          message: 'Datos de ingreso inválidos.',
        });
        return;
      }

      const normalizedRoomId = roomStore.normalizeRoomId(payload.roomId);
      const previousRoomId = roomStore.getRoomIdBySocket(socket.id);
      if (previousRoomId && previousRoomId !== normalizedRoomId) {
        const left = roomStore.leaveRoom(socket.id);
        socket.leave(previousRoomId);
        if (left) {
          io.to(left.roomId).emit('room:state', roomStore.toPublicState(left.room));
        }
      }

      const joined = roomStore.joinRoom({
        roomId: normalizedRoomId,
        socketId: socket.id,
        name: payload.name,
        hostToken: payload.hostToken,
      });

      if (!joined) {
        socket.emit('room:error', {
          code: 'ROOM_NOT_FOUND',
          message: 'La sala no existe o ha expirado.',
        });
        return;
      }

      socket.join(joined.room.roomId);
      io.to(joined.room.roomId).emit('room:state', roomStore.toPublicState(joined.room));
    });

    socket.on('room:set_total_slides', (payload) => {
      if (
        !payload ||
        typeof payload.roomId !== 'string' ||
        typeof payload.totalSlides !== 'number'
      ) {
        return;
      }

      const updatedRoom = roomStore.setTotalSlides(
        payload.roomId,
        socket.id,
        payload.totalSlides
      );

      if (updatedRoom) {
        io.to(updatedRoom.roomId).emit('room:state', roomStore.toPublicState(updatedRoom));
      }
    });

    socket.on('slide:change', (payload) => {
      if (!payload || typeof payload.roomId !== 'string' || !payload.action) {
        socket.emit('room:error', {
          code: 'INVALID_PAYLOAD',
          message: 'Solicitud de cambio de diapositiva inválida.',
        });
        return;
      }

      const result = roomStore.changeSlide({
        roomId: payload.roomId,
        socketId: socket.id,
        action: payload.action,
        targetSlide: payload.targetSlide,
      });

      if (!result.ok) {
        socket.emit('room:error', {
          code: result.code,
          message: result.message,
        });
        return;
      }

      io.to(result.room.roomId).emit('slide:updated', {
        currentSlide: result.room.currentSlide,
        totalSlides: result.room.totalSlides,
        updatedBy: {
          socketId: result.updatedBy.socketId,
          name: result.updatedBy.name,
        },
      });
    });

    socket.on('room:set_mode', (payload) => {
      if (
        !payload ||
        typeof payload.roomId !== 'string' ||
        (payload.mode !== 'free' && payload.mode !== 'turn')
      ) {
        socket.emit('room:error', {
          code: 'INVALID_PAYLOAD',
          message: 'Modo de control inválido.',
        });
        return;
      }

      const result = roomStore.setControlMode({
        roomId: payload.roomId,
        socketId: socket.id,
        mode: payload.mode,
      });

      if (!result.ok) {
        socket.emit('room:error', {
          code: result.code,
          message: result.message,
        });
        return;
      }

      io.to(result.room.roomId).emit('room:state', roomStore.toPublicState(result.room));
    });

    socket.on('room:set_turn', (payload) => {
      if (
        !payload ||
        typeof payload.roomId !== 'string' ||
        typeof payload.targetSocketId !== 'string'
      ) {
        socket.emit('room:error', {
          code: 'INVALID_PAYLOAD',
          message: 'Participante destino inválido.',
        });
        return;
      }

      const result = roomStore.setTurn({
        roomId: payload.roomId,
        socketId: socket.id,
        targetSocketId: payload.targetSocketId,
      });

      if (!result.ok) {
        socket.emit('room:error', {
          code: result.code,
          message: result.message,
        });
        return;
      }

      io.to(result.room.roomId).emit('room:state', roomStore.toPublicState(result.room));
    });

    socket.on('room:leave', (payload) => {
      const left = roomStore.leaveRoom(socket.id);
      if (left) {
        socket.leave(left.roomId);
        io.to(left.roomId).emit('room:state', roomStore.toPublicState(left.room));
      } else if (payload?.roomId) {
        socket.leave(roomStore.normalizeRoomId(payload.roomId));
      }
    });

    socket.on('disconnect', () => {
      const left = roomStore.leaveRoom(socket.id);
      if (left) {
        io.to(left.roomId).emit('room:state', roomStore.toPublicState(left.room));
      }
    });
  });
}
