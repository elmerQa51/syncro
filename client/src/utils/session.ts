interface StoredRoomSession {
  name: string;
  hostToken?: string;
}

const storageKey = (roomId: string) => `syncro_room_${roomId.trim().toUpperCase()}`;

export function saveRoomSession(roomId: string, session: StoredRoomSession): void {
  try {
    sessionStorage.setItem(storageKey(roomId), JSON.stringify(session));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

export function loadRoomSession(roomId: string): StoredRoomSession | null {
  try {
    const raw = sessionStorage.getItem(storageKey(roomId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredRoomSession>;
    if (typeof parsed.name !== 'string' || !parsed.name.trim()) return null;
    return {
      name: parsed.name.trim(),
      hostToken: typeof parsed.hostToken === 'string' ? parsed.hostToken : undefined,
    };
  } catch {
    return null;
  }
}
