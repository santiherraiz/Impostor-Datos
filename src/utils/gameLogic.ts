import { FACTS } from '../data/facts';
import type { CategoryId, Fact, GameMode, PlayerAssignment } from '../types';

export const CHIP_COLORS = [
  '#ffd23f',
  '#a0e8af',
  '#9bf6ff',
  '#ffadad',
  '#fdffb6',
  '#bdb2ff',
  '#ffc6ff',
];

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface RoundDealResult {
  assignments: PlayerAssignment[];
  newlyUsedFactIds: string[];
  resetUsedPool: boolean;
}

export function dealRound(params: {
  players: string[];
  impostorCount: number;
  mode: GameMode;
  selectedCategories: CategoryId[];
  usedFactIds: string[];
}): RoundDealResult {
  const { players, impostorCount, mode, selectedCategories, usedFactIds } = params;

  // Choose impostor indices randomly
  const shuffledIndices = shuffleArray(players.map((_, idx) => idx));
  const clampedImpostors = Math.min(Math.max(1, impostorCount), Math.max(1, players.length - 1));
  const impostorSet = new Set(shuffledIndices.slice(0, clampedImpostors));
  const innocentCount = players.length - impostorSet.size;

  // Filter facts by mode
  const categoryPool =
    mode === 'free'
      ? FACTS
      : FACTS.filter((fact) => selectedCategories.includes(fact.category));

  const usedSet = new Set(usedFactIds);
  let availableFacts = categoryPool.filter((fact) => !usedSet.has(fact.id));
  let resetUsedPool = false;

  // If not enough unused facts remain for all innocents, reset the used pool for this pool
  if (availableFacts.length < innocentCount) {
    availableFacts = [...categoryPool];
    resetUsedPool = true;
  }

  const chosenFacts: Fact[] = shuffleArray(availableFacts).slice(0, innocentCount);
  let factCursor = 0;

  const assignments: PlayerAssignment[] = players.map((name, idx) => {
    const isImpostor = impostorSet.has(idx);
    if (isImpostor) {
      return {
        playerIndex: idx,
        playerName: name,
        isImpostor: true,
      };
    }
    const fact = chosenFacts[factCursor++];
    return {
      playerIndex: idx,
      playerName: name,
      isImpostor: false,
      fact,
    };
  });

  return {
    assignments,
    newlyUsedFactIds: chosenFacts.map((f) => f.id),
    resetUsedPool,
  };
}
