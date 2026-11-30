import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { CategoryId, GameMode, PlayerSecret, RoomData, RoomPlayer } from '../types';
import { dealRound } from '../utils/gameLogic';
import { ensureAnonymousAuth, getFirebaseDb } from './firebase';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(length = 4): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export async function createRoom(params: {
  hostName: string;
  impostorCount: number;
  mode: GameMode;
  selectedCategories: CategoryId[];
}): Promise<{ code: string; uid: string }> {
  const user = await ensureAnonymousAuth();
  const db = getFirebaseDb();
  const trimmedName = params.hostName.trim().slice(0, 24);
  if (!trimmedName) throw new Error('Escribe tu nombre para crear la sala.');

  let code = generateRoomCode(4);
  // Ensure we don't collide with an existing room code
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await getDoc(doc(db, 'rooms', code));
    if (!existing.exists()) break;
    code = generateRoomCode(4);
  }

  const now = Date.now();
  const roomData: RoomData = {
    code,
    hostUid: user.uid,
    status: 'lobby',
    impostorCount: Math.max(1, params.impostorCount),
    mode: params.mode,
    selectedCategories: params.selectedCategories,
    usedFactIds: [],
    roundNumber: 0,
    createdAt: now,
    updatedAt: now,
  };

  const hostPlayer: RoomPlayer = {
    uid: user.uid,
    name: trimmedName,
    isHost: true,
    joinedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'rooms', code), roomData);
  batch.set(doc(db, 'rooms', code, 'players', user.uid), hostPlayer);
  await batch.commit();

  return { code, uid: user.uid };
}

export async function joinRoom(params: {
  code: string;
  playerName: string;
}): Promise<{ code: string; uid: string }> {
  const user = await ensureAnonymousAuth();
  const db = getFirebaseDb();
  const cleanCode = params.code.trim().toUpperCase();
  const trimmedName = params.playerName.trim().slice(0, 24);

  if (!cleanCode) throw new Error('Introduce el código de la sala.');
  if (!trimmedName) throw new Error('Introduce tu nombre.');

  const roomSnap = await getDoc(doc(db, 'rooms', cleanCode));
  if (!roomSnap.exists()) {
    throw new Error('No existe ninguna sala con ese código.');
  }

  const room = roomSnap.data() as RoomData;
  if (room.status !== 'lobby') {
    throw new Error('La partida ya ha empezado en esa sala.');
  }

  const playersSnap = await getDocs(collection(db, 'rooms', cleanCode, 'players'));
  const existingPlayers = playersSnap.docs.map((d) => d.data() as RoomPlayer);

  if (!existingPlayers.some((p) => p.uid === user.uid) && existingPlayers.length >= 15) {
    throw new Error('La sala está llena (máximo 15 jugadores).');
  }

  const playerData: RoomPlayer = {
    uid: user.uid,
    name: trimmedName,
    isHost: room.hostUid === user.uid,
    joinedAt: Date.now(),
  };

  await setDoc(doc(db, 'rooms', cleanCode, 'players', user.uid), playerData);
  return { code: cleanCode, uid: user.uid };
}

export async function leaveRoom(code: string, uid: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, 'rooms', code, 'players', uid));
}

export async function updateRoomSettings(
  code: string,
  settings: Partial<Pick<RoomData, 'impostorCount' | 'mode' | 'selectedCategories'>>,
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, 'rooms', code), {
    ...settings,
    updatedAt: Date.now(),
  });
}

export async function startMultiplayerRound(
  room: RoomData,
  players: RoomPlayer[],
): Promise<void> {
  const db = getFirebaseDb();
  const result = dealRound({
    players: players.map((p) => p.name),
    impostorCount: room.impostorCount,
    mode: room.mode,
    selectedCategories: room.selectedCategories,
    usedFactIds: room.usedFactIds,
  });

  const batch = writeBatch(db);

  result.assignments.forEach((assignment, idx) => {
    const player = players[idx];
    const secret: PlayerSecret = {
      isImpostor: assignment.isImpostor,
      factText: assignment.fact ? assignment.fact.text : null,
      factCategory: assignment.fact ? assignment.fact.category : null,
    };
    batch.set(doc(db, 'rooms', room.code, 'secrets', player.uid), secret);
  });

  const nextUsedIds = result.resetUsedPool
    ? result.newlyUsedFactIds
    : [...room.usedFactIds, ...result.newlyUsedFactIds];

  batch.update(doc(db, 'rooms', room.code), {
    status: 'playing',
    usedFactIds: nextUsedIds,
    roundNumber: room.roundNumber + 1,
    updatedAt: Date.now(),
  });

  await batch.commit();
}

export async function revealMultiplayerRound(code: string): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, 'rooms', code), {
    status: 'revealed',
    updatedAt: Date.now(),
  });
}

export async function returnRoomToLobby(code: string): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, 'rooms', code), {
    status: 'lobby',
    updatedAt: Date.now(),
  });
}

export function subscribeToRoom(
  code: string,
  onRoom: (room: RoomData | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    doc(db, 'rooms', code),
    (snap) => {
      onRoom(snap.exists() ? (snap.data() as RoomData) : null);
    },
    (err) => onError?.(err),
  );
}

export function subscribeToPlayers(
  code: string,
  onPlayers: (players: RoomPlayer[]) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(collection(db, 'rooms', code, 'players'), orderBy('joinedAt', 'asc'));
  return onSnapshot(q, (snap) => {
    onPlayers(snap.docs.map((d) => d.data() as RoomPlayer));
  });
}

export function subscribeToMySecret(
  code: string,
  uid: string,
  onSecret: (secret: PlayerSecret | null) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(doc(db, 'rooms', code, 'secrets', uid), (snap) => {
    onSecret(snap.exists() ? (snap.data() as PlayerSecret) : null);
  });
}

export function subscribeToAllSecrets(
  code: string,
  onSecrets: (secrets: Record<string, PlayerSecret>) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(collection(db, 'rooms', code, 'secrets'), (snap) => {
    const map: Record<string, PlayerSecret> = {};
    snap.docs.forEach((d) => {
      map[d.id] = d.data() as PlayerSecret;
    });
    onSecrets(map);
  });
}
