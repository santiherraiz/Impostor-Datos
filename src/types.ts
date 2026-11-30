export type CategoryId =
  | 'animales'
  | 'cuerpo'
  | 'ciencia'
  | 'historia'
  | 'geografia'
  | 'curiosidades'
  | 'cine'
  | 'tecnologia';

export interface CategoryInfo {
  id: CategoryId;
  name: string;
  emoji: string;
  isPro?: boolean;
}

export interface Fact {
  id: string;
  category: CategoryId;
  text: string;
}

export type GameMode = 'categories' | 'free';

export type AppSection = 'home' | 'local' | 'multiplayer' | 'pro';

export interface PlayerAssignment {
  playerIndex: number;
  playerName: string;
  isImpostor: boolean;
  fact?: Fact;
}

export type GamePhase = 'setup' | 'pass' | 'reveal' | 'playing';

// Multiplayer (Firestore) types
export type RoomStatus = 'lobby' | 'playing' | 'revealed';

export interface RoomData {
  code: string;
  hostUid: string;
  status: RoomStatus;
  impostorCount: number;
  mode: GameMode;
  selectedCategories: CategoryId[];
  usedFactIds: string[];
  roundNumber: number;
  createdAt: number;
  updatedAt: number;
}

export interface RoomPlayer {
  uid: string;
  name: string;
  isHost: boolean;
  joinedAt: number;
}

export interface PlayerSecret {
  isImpostor: boolean;
  factText: string | null;
  factCategory: CategoryId | null;
}
