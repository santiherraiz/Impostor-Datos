import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  Dices,
  Eye,
  EyeOff,
  Lock,
  Play,
  Plus,
  RotateCcw,
  Settings,
  ShieldAlert,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP } from '../data/facts';
import { maybeShowInterstitial } from '../services/monetization';
import type { CategoryId, GameMode, GamePhase, PlayerAssignment } from '../types';
import { CHIP_COLORS, dealRound } from '../utils/gameLogic';

const MAX_PLAYERS = 15;
const MIN_PLAYERS = 3;
const STORAGE_KEY_PLAYERS = 'impostor_datos_players_v1';

function loadSavedPlayers(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PLAYERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .slice(0, MAX_PLAYERS);
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

interface LocalModeProps {
  isPro: boolean;
  onOpenPro: () => void;
  onBackHome: () => void;
}

export function LocalMode({ isPro, onOpenPro, onBackHome }: LocalModeProps) {
  const [players, setPlayers] = useState<string[]>(loadSavedPlayers);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [playerError, setPlayerError] = useState<string | null>(null);

  const [impostorCount, setImpostorCount] = useState<number>(1);
  const [mode, setMode] = useState<GameMode>('categories');
  const [selectedCategories, setSelectedCategories] = useState<CategoryId[]>(() =>
    CATEGORIES.filter((c) => !c.isPro).map((c) => c.id),
  );

  const [phase, setPhase] = useState<GamePhase>('setup');
  const [assignments, setAssignments] = useState<PlayerAssignment[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [usedFactIds, setUsedFactIds] = useState<string[]>([]);
  const [roundsPlayed, setRoundsPlayed] = useState<number>(0);

  const [showEndReveal, setShowEndReveal] = useState(false);
  const [confirmEndReveal, setConfirmEndReveal] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PLAYERS, JSON.stringify(players));
    } catch {
      // Ignore storage errors
    }
  }, [players]);

  const maxImpostors = Math.max(1, players.length - 1);
  const effectiveImpostorCount = Math.min(impostorCount, maxImpostors);

  const effectiveSelectedCategories = useMemo(
    () =>
      isPro
        ? selectedCategories
        : selectedCategories.filter((id) => !CATEGORY_MAP.get(id)?.isPro),
    [isPro, selectedCategories],
  );

  const unlockedCategories = useMemo(
    () => CATEGORIES.filter((c) => isPro || !c.isPro),
    [isPro],
  );

  const canStart =
    players.length >= MIN_PLAYERS &&
    players.length <= MAX_PLAYERS &&
    (mode === 'free' || effectiveSelectedCategories.length > 0);

  const handleAddPlayer = () => {
    const trimmed = newPlayerName.trim();
    if (!trimmed) return;

    if (players.length >= MAX_PLAYERS) {
      setPlayerError(`¡Tope de ${MAX_PLAYERS} personas alcanzado!`);
      return;
    }

    const exists = players.some((p) => p.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      setPlayerError('Ese nombre ya está en la mesa.');
      return;
    }

    setPlayers((prev) => [...prev, trimmed]);
    setNewPlayerName('');
    setPlayerError(null);
  };

  const handleRemovePlayer = (index: number) => {
    setPlayers((prev) => prev.filter((_, idx) => idx !== index));
    setPlayerError(null);
  };

  const toggleCategory = (id: CategoryId, catIsPro?: boolean) => {
    if (catIsPro && !isPro) {
      onOpenPro();
      return;
    }
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const startNewRound = async () => {
    if (!canStart) return;
    if (phase === 'playing') {
      await maybeShowInterstitial(roundsPlayed);
    }

    const activePoolCategories =
      mode === 'free' ? unlockedCategories.map((c) => c.id) : effectiveSelectedCategories;

    const result = dealRound({
      players,
      impostorCount: effectiveImpostorCount,
      mode: 'categories',
      selectedCategories: activePoolCategories,
      usedFactIds,
    });

    setAssignments(result.assignments);
    setUsedFactIds((prev) =>
      result.resetUsedPool ? result.newlyUsedFactIds : [...prev, ...result.newlyUsedFactIds],
    );
    setRoundsPlayed((r) => r + 1);
    setCurrentIndex(0);
    setShowEndReveal(false);
    setConfirmEndReveal(false);
    setPhase('pass');
  };

  const handleNextPlayer = () => {
    if (currentIndex + 1 < assignments.length) {
      setCurrentIndex((prev) => prev + 1);
      setPhase('pass');
    } else {
      setPhase('playing');
    }
  };

  const currentAssignment = assignments[currentIndex];

  const activeCategoryNames = useMemo(() => {
    return effectiveSelectedCategories
      .map((id) => {
        const cat = CATEGORY_MAP.get(id);
        return cat ? `${cat.emoji} ${cat.name}` : id;
      })
      .join(', ');
  }, [effectiveSelectedCategories]);

  if (phase === 'setup') {
    return (
      <>
        <div className="subview-bar">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBackHome}>
            <ArrowLeft size={16} strokeWidth={3} />
            Inicio
          </button>
          <span className="tag-badge">
            <Smartphone size={14} strokeWidth={2.5} />
            Modo Local
          </span>
        </div>

        <section className="card">
          <div className="section-header">
            <h2 className="section-title">
              <span className="title-badge">
                <Users size={15} strokeWidth={2.5} />
              </span>
              Jugadores
            </h2>
            <span className="pill-count">
              {players.length} / {MAX_PLAYERS}
            </span>
          </div>

          <div className="player-input-row">
            <input
              type="text"
              className="text-input"
              placeholder="Escribe un nombre..."
              value={newPlayerName}
              maxLength={24}
              disabled={players.length >= MAX_PLAYERS}
              onChange={(e) => {
                setNewPlayerName(e.target.value);
                if (playerError) setPlayerError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddPlayer();
                }
              }}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleAddPlayer}
              disabled={!newPlayerName.trim() || players.length >= MAX_PLAYERS}
              aria-label="Añadir jugador"
            >
              <Plus size={18} strokeWidth={3} />
              Meter
            </button>
          </div>

          {playerError && (
            <p className="helper-text" style={{ color: '#e11d48', fontWeight: 800 }}>
              {playerError}
            </p>
          )}

          {players.length === 0 ? (
            <p className="helper-text">
              Mete al menos a {MIN_PLAYERS} personas (máximo {MAX_PLAYERS}).
            </p>
          ) : (
            <div className="players-list">
              {players.map((player, idx) => (
                <div
                  key={player}
                  className="player-chip"
                  style={{ background: CHIP_COLORS[idx % CHIP_COLORS.length] }}
                >
                  <span>{player}</span>
                  <button
                    type="button"
                    className="player-chip-remove"
                    onClick={() => handleRemovePlayer(idx)}
                    aria-label={`Quitar a ${player}`}
                  >
                    <X size={14} strokeWidth={3} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="stepper-row">
            <div>
              <h2 className="section-title">
                <span className="title-badge coral">
                  <ShieldAlert size={15} strokeWidth={2.5} />
                </span>
                Impostores
              </h2>
              <p className="helper-text">Número de impostores en la ronda</p>
            </div>
            <div className="stepper-controls">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => setImpostorCount((c) => Math.max(1, c - 1))}
                disabled={effectiveImpostorCount <= 1}
                aria-label="Menos impostores"
              >
                -
              </button>
              <span className="stepper-value">{effectiveImpostorCount}</span>
              <button
                type="button"
                className="stepper-btn"
                onClick={() => setImpostorCount((c) => Math.min(maxImpostors, c + 1))}
                disabled={effectiveImpostorCount >= maxImpostors}
                aria-label="Más impostores"
              >
                +
              </button>
            </div>
          </div>
        </section>

        <section className="card">
          <h2 className="section-title">
            <span className="title-badge blue">
              <Dices size={15} strokeWidth={2.5} />
            </span>
            Temática
          </h2>

          <div className="mode-tabs">
            <button
              type="button"
              className={`mode-tab ${mode === 'categories' ? 'active' : ''}`}
              onClick={() => setMode('categories')}
            >
              <span className="mode-tab-title">Por Categorías</span>
              <span className="mode-tab-desc">Eliges los temas</span>
            </button>
            <button
              type="button"
              className={`mode-tab ${mode === 'free' ? 'active' : ''}`}
              onClick={() => setMode('free')}
            >
              <span className="mode-tab-title">Modo Libre</span>
              <span className="mode-tab-desc">Vale cualquier dato</span>
            </button>
          </div>

          {mode === 'categories' ? (
            <>
              <div className="section-header" style={{ marginTop: 2 }}>
                <span className="helper-text">
                  {effectiveSelectedCategories.length} de {unlockedCategories.length} activas
                </span>
                <button
                  type="button"
                  className="helper-text"
                  style={{ color: '#2563eb', fontWeight: 900, textDecoration: 'underline' }}
                  onClick={() =>
                    setSelectedCategories(
                      effectiveSelectedCategories.length === unlockedCategories.length
                        ? []
                        : unlockedCategories.map((c) => c.id),
                    )
                  }
                >
                  {effectiveSelectedCategories.length === unlockedCategories.length
                    ? 'Quitar todas'
                    : 'Poner todas'}
                </button>
              </div>

              <div className="categories-grid">
                {CATEGORIES.map((cat) => {
                  const locked = Boolean(cat.isPro && !isPro);
                  const selected = !locked && effectiveSelectedCategories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`category-chip ${selected ? 'selected' : ''} ${locked ? 'locked' : ''}`}
                      onClick={() => toggleCategory(cat.id, cat.isPro)}
                    >
                      <span>{cat.emoji}</span>
                      <span style={{ flex: 1 }}>{cat.name}</span>
                      {locked ? (
                        <span className="pro-mini-tag">
                          <Lock size={11} strokeWidth={3} /> PRO
                        </span>
                      ) : (
                        selected && <Check size={16} strokeWidth={3} />
                      )}
                    </button>
                  );
                })}
              </div>

              {!isPro && (
                <button type="button" className="pro-upsell-strip" onClick={onOpenPro}>
                  <Crown size={16} strokeWidth={2.5} />
                  <span>Desbloquea Cine y Tecnología viendo 1 anuncio</span>
                </button>
              )}
            </>
          ) : (
            <p className="helper-text">
              Cada inocente recibirá un dato real de cualquier tema disponible, y el impostor podrá
              soltar la mentira que le dé la gana.
            </p>
          )}
        </section>

        <button
          type="button"
          className="btn btn-play btn-lg"
          onClick={startNewRound}
          disabled={!canStart}
        >
          <Play size={20} strokeWidth={3} />
          {players.length < MIN_PLAYERS
            ? `Faltan ${MIN_PLAYERS - players.length} más para jugar`
            : mode === 'categories' && effectiveSelectedCategories.length === 0
              ? 'Elige al menos 1 categoría'
              : '¡A repartir cartas!'}
        </button>
      </>
    );
  }

  if (phase === 'pass' && currentAssignment) {
    return (
      <main className="center-stage">
        <div className="secret-card pass-card">
          <span className="role-stamp neutral">
            Turno {currentIndex + 1} de {assignments.length}
          </span>
          <p className="helper-text">Pásale el móvil a:</p>
          <h2 className="player-spotlight">{currentAssignment.playerName}</h2>
          <p className="helper-text">Que no mire nadie más. ¡No seas cotilla!</p>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={() => setPhase('reveal')}
        >
          <Eye size={20} strokeWidth={3} />
          Destapar mi carta
        </button>

        <button type="button" className="btn btn-secondary" onClick={() => setPhase('setup')}>
          Volver atrás
        </button>
      </main>
    );
  }

  if (phase === 'reveal' && currentAssignment) {
    return (
      <main className="center-stage">
        <div className={`secret-card ${currentAssignment.isImpostor ? 'impostor' : 'innocent'}`}>
          <span className="tag-badge">{currentAssignment.playerName}</span>

          {currentAssignment.isImpostor ? (
            <>
              <span className="role-stamp impostor">Eres el Impostor</span>
              <h2 className="player-spotlight" style={{ fontSize: '1.6rem' }}>
                Te toca improvisar
              </h2>
              <div className="fact-paper" style={{ fontSize: '1rem' }}>
                No tienes dato real. Invéntate uno que parezca verdad y cuéntalo con total
                seguridad.
              </div>
              <p className="helper-text" style={{ color: 'var(--ink)' }}>
                {mode === 'categories'
                  ? `Temas en juego: ${activeCategoryNames}`
                  : 'Modo Libre: invéntate el dato sobre lo que quieras.'}
              </p>
            </>
          ) : (
            <>
              <span className="role-stamp innocent">Eres Inocente</span>
              {currentAssignment.fact && (
                <>
                  <span className="tag-badge">
                    {CATEGORY_MAP.get(currentAssignment.fact.category)?.emoji}{' '}
                    {CATEGORY_MAP.get(currentAssignment.fact.category)?.name}
                  </span>
                  <div className="fact-paper">“{currentAssignment.fact.text}”</div>
                </>
              )}
              <p className="helper-text" style={{ color: 'var(--ink)' }}>
                Apréndetelo rápido. Es 100% real aunque suene rarísimo.
              </p>
            </>
          )}
        </div>

        <button type="button" className="btn btn-play btn-lg" onClick={handleNextPlayer}>
          <EyeOff size={20} strokeWidth={3} />
          {currentIndex + 1 < assignments.length
            ? 'Ocultar y pasar al siguiente'
            : 'Ocultar y ¡a jugar!'}
        </button>
      </main>
    );
  }

  return (
    <main className="center-stage">
      <div className="secret-card pass-card">
        <span className="role-stamp neutral">Reparto completado</span>
        <h2 className="player-spotlight" style={{ fontSize: '1.75rem' }}>
          ¡A jugar!
        </h2>
        <p className="helper-text" style={{ fontSize: '0.96rem', color: 'var(--ink)' }}>
          Contad vuestros datos en voz alta, haced preguntas y votad quién creéis que se lo ha
          inventado.
        </p>
        <span className="tag-badge">
          {players.length} jugadores · {effectiveImpostorCount}{' '}
          {effectiveImpostorCount === 1 ? 'impostor' : 'impostores'} ·{' '}
          {mode === 'free' ? 'Modo Libre' : 'Categorías'}
        </span>

        {showEndReveal && (
          <div className="reveal-list">
            {assignments.map((item) => (
              <div
                key={item.playerIndex}
                className={`reveal-item ${item.isImpostor ? 'is-impostor' : ''}`}
              >
                <div className="reveal-item-header">
                  <span>{item.playerName}</span>
                  <span
                    className={`role-stamp ${item.isImpostor ? 'impostor' : 'innocent'}`}
                    style={{ padding: '2px 8px', fontSize: '0.7rem', transform: 'none' }}
                  >
                    {item.isImpostor ? 'Impostor' : 'Inocente'}
                  </span>
                </div>
                {item.fact ? (
                  <span className="helper-text" style={{ color: 'var(--ink)' }}>
                    {item.fact.text}
                  </span>
                ) : (
                  <span className="helper-text" style={{ color: '#be123c', fontWeight: 800 }}>
                    ¡Se lo tenía que inventar!
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {!showEndReveal && !confirmEndReveal && (
        <button
          type="button"
          className="btn btn-coral"
          onClick={() => setConfirmEndReveal(true)}
        >
          <Eye size={18} strokeWidth={3} />
          Destapar al impostor
        </button>
      )}

      {!showEndReveal && confirmEndReveal && (
        <div className="card" style={{ gap: 10 }}>
          <p className="helper-text" style={{ textAlign: 'center', color: 'var(--ink)' }}>
            ¿Ya habéis votado y queréis ver quién mentía?
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={() => setConfirmEndReveal(false)}
            >
              Aún no
            </button>
            <button
              type="button"
              className="btn btn-coral"
              style={{ flex: 1 }}
              onClick={() => {
                setShowEndReveal(true);
                setConfirmEndReveal(false);
              }}
            >
              ¡Sí, destapar!
            </button>
          </div>
        </div>
      )}

      <button type="button" className="btn btn-primary btn-lg" onClick={startNewRound}>
        <RotateCcw size={18} strokeWidth={3} />
        Otra ronda igual
      </button>

      <button type="button" className="btn btn-secondary" onClick={() => setPhase('setup')}>
        <Settings size={18} strokeWidth={2.5} />
        Cambiar jugadores o modo
      </button>
    </main>
  );
}
