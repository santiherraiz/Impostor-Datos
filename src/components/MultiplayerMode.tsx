import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Dices,
  DoorOpen,
  Eye,
  KeyRound,
  Lock,
  LogOut,
  Play,
  RotateCcw,
  ShieldAlert,
  User,
  Users,
  Wifi,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP } from '../data/facts';
import { isFirebaseConfigured } from '../services/firebase';
import { maybeShowInterstitial } from '../services/monetization';
import {
  createRoom,
  joinRoom,
  leaveRoom,
  returnRoomToLobby,
  revealMultiplayerRound,
  startMultiplayerRound,
  subscribeToAllSecrets,
  subscribeToMySecret,
  subscribeToPlayers,
  subscribeToRoom,
  updateRoomSettings,
} from '../services/multiplayer';
import type { CategoryId, GameMode, PlayerSecret, RoomData, RoomPlayer } from '../types';
import { CHIP_COLORS } from '../utils/gameLogic';

const STORAGE_KEY_NICK = 'impostor_datos_nick_v1';

interface MultiplayerModeProps {
  isPro: boolean;
  onOpenPro: () => void;
  onBackHome: () => void;
}

export function MultiplayerMode({ isPro, onOpenPro, onBackHome }: MultiplayerModeProps) {
  const [nickname, setNickname] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_NICK) || '';
    } catch {
      return '';
    }
  });
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Active room state
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [myUid, setMyUid] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomData | null>(null);
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [mySecret, setMySecret] = useState<PlayerSecret | null>(null);
  const [allSecrets, setAllSecrets] = useState<Record<string, PlayerSecret>>({});

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_NICK, nickname);
    } catch {
      // Ignore storage errors
    }
  }, [nickname]);

  const unlockedCategories = useMemo(
    () => CATEGORIES.filter((c) => isPro || !c.isPro),
    [isPro],
  );

  // Subscribe to room & players
  useEffect(() => {
    if (!roomCode || !myUid) return;

    const unsubRoom = subscribeToRoom(
      roomCode,
      (nextRoom) => setRoom(nextRoom),
      (err) => setError(err.message),
    );
    const unsubPlayers = subscribeToPlayers(roomCode, setPlayers);
    const unsubSecret = subscribeToMySecret(roomCode, myUid, setMySecret);

    return () => {
      unsubRoom();
      unsubPlayers();
      unsubSecret();
    };
  }, [roomCode, myUid]);

  // Subscribe to all secrets only when room is revealed
  useEffect(() => {
    if (!roomCode || room?.status !== 'revealed') {
      return;
    }
    const unsubAll = subscribeToAllSecrets(roomCode, setAllSecrets);
    return () => unsubAll();
  }, [roomCode, room?.status]);

  const visibleSecrets = room?.status === 'revealed' ? allSecrets : {};

  const isHost = Boolean(room && myUid && room.hostUid === myUid);

  const handleCreate = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await createRoom({
        hostName: nickname,
        impostorCount: 1,
        mode: 'categories',
        selectedCategories: unlockedCategories.map((c) => c.id),
      });
      setRoomCode(res.code);
      setMyUid(res.uid);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al crear la sala.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await joinRoom({
        code: joinCode,
        playerName: nickname,
      });
      setRoomCode(res.code);
      setMyUid(res.uid);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al entrar en la sala.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (roomCode && myUid) {
      try {
        await leaveRoom(roomCode, myUid);
      } catch {
        // Ignore leave errors
      }
    }
    setRoomCode(null);
    setMyUid(null);
    setRoom(null);
    setPlayers([]);
    setMySecret(null);
    setAllSecrets({});
  };

  const handleCopyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard not available
    }
  };

  const handleToggleCategory = async (id: CategoryId, catIsPro?: boolean) => {
    if (!room || !isHost) return;
    if (catIsPro && !isPro) {
      onOpenPro();
      return;
    }
    const next = room.selectedCategories.includes(id)
      ? room.selectedCategories.filter((c) => c !== id)
      : [...room.selectedCategories, id];
    await updateRoomSettings(room.code, { selectedCategories: next });
  };

  const handleStartRound = async () => {
    if (!room || !isHost) return;
    setError(null);
    setBusy(true);
    try {
      if (room.roundNumber > 0) {
        await maybeShowInterstitial(room.roundNumber);
      }
      const effectiveRoom: RoomData =
        room.mode === 'free'
          ? { ...room, selectedCategories: unlockedCategories.map((c) => c.id), mode: 'categories' }
          : room;
      await startMultiplayerRound(effectiveRoom, players);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar la ronda.');
    } finally {
      setBusy(false);
    }
  };

  if (!isFirebaseConfigured) {
    return (
      <>
        <div className="subview-bar">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBackHome}>
            <ArrowLeft size={16} strokeWidth={3} />
            Inicio
          </button>
          <span className="tag-badge">
            <Wifi size={14} strokeWidth={2.5} />
            Multijugador
          </span>
        </div>

        <section className="card">
          <h2 className="section-title">Falta conectar Firebase</h2>
          <p className="helper-text" style={{ color: 'var(--ink)' }}>
            El Modo Multijugador ya está programado para funcionar en tiempo real con{' '}
            <strong>Firebase (Firestore + Auth anónima)</strong>.
          </p>
          <p className="helper-text">
            Para activarlo, crea un proyecto gratuito en Firebase Console, habilita{' '}
            <strong>Authentication (Anónimo)</strong> y <strong>Cloud Firestore</strong>, y rellena
            las variables <code>VITE_FIREBASE_*</code> en tu archivo <code>.env</code> (tienes la
            plantilla en <code>.env.example</code>).
          </p>
          <button type="button" className="btn btn-primary" onClick={onBackHome}>
            Volver al inicio
          </button>
        </section>
      </>
    );
  }

  // Entry screen: Create or Join room
  if (!roomCode) {
    return (
      <>
        <div className="subview-bar">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBackHome}>
            <ArrowLeft size={16} strokeWidth={3} />
            Inicio
          </button>
          <span className="tag-badge">
            <Wifi size={14} strokeWidth={2.5} />
            Multijugador
          </span>
        </div>

        <section className="card">
          <h2 className="section-title">
            <span className="title-badge">
              <User size={15} strokeWidth={2.5} />
            </span>
            Tu nombre en la sala
          </h2>
          <input
            type="text"
            className="text-input"
            placeholder="¿Cómo te llamas?"
            value={nickname}
            maxLength={24}
            onChange={(e) => {
              setNickname(e.target.value);
              if (error) setError(null);
            }}
          />
        </section>

        {error && (
          <div className="card" style={{ background: 'var(--coral-soft)' }}>
            <p className="helper-text" style={{ color: '#be123c', fontWeight: 800 }}>
              {error}
            </p>
          </div>
        )}

        <section className="card">
          <h2 className="section-title">
            <span className="title-badge mint">
              <DoorOpen size={15} strokeWidth={2.5} />
            </span>
            Crear una sala nueva
          </h2>
          <p className="helper-text">
            Genera un código de 4 letras y compártelo con tus amigos para que entren desde su móvil.
          </p>
          <button
            type="button"
            className="btn btn-play btn-lg"
            disabled={!nickname.trim() || busy}
            onClick={handleCreate}
          >
            <Wifi size={20} strokeWidth={3} />
            {busy ? 'Creando sala...' : 'Crear sala'}
          </button>
        </section>

        <section className="card">
          <h2 className="section-title">
            <span className="title-badge blue">
              <KeyRound size={15} strokeWidth={2.5} />
            </span>
            Unirse a una sala
          </h2>
          <div className="player-input-row">
            <input
              type="text"
              className="text-input"
              placeholder="Código (ej. K9P4)"
              value={joinCode}
              maxLength={6}
              style={{ textTransform: 'uppercase', letterSpacing: '0.12em' }}
              onChange={(e) => {
                setJoinCode(e.target.value.toUpperCase());
                if (error) setError(null);
              }}
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={!nickname.trim() || joinCode.trim().length < 4 || busy}
              onClick={handleJoin}
            >
              Entrar
            </button>
          </div>
        </section>
      </>
    );
  }

  // Waiting for room snapshot
  if (!room) {
    return (
      <main className="center-stage">
        <div className="secret-card pass-card">
          <p className="helper-text">Conectando a la sala {roomCode}...</p>
        </div>
      </main>
    );
  }

  // LOBBY
  if (room.status === 'lobby') {
    const maxImpostors = Math.max(1, players.length - 1);
    const canHostStart =
      players.length >= 3 && (room.mode === 'free' || room.selectedCategories.length > 0);

    return (
      <>
        <div className="subview-bar">
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleLeave}>
            <LogOut size={16} strokeWidth={3} />
            Salir
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleCopyCode}>
            <Copy size={15} strokeWidth={3} />
            {copied ? '¡Copiado!' : `Sala: ${room.code}`}
          </button>
        </div>

        <section className="card">
          <div className="section-header">
            <h2 className="section-title">
              <Users size={18} strokeWidth={3} />
              En la sala
            </h2>
            <span className="pill-count">{players.length} / 15</span>
          </div>

          <div className="players-list">
            {players.map((p, idx) => (
              <div
                key={p.uid}
                className="player-chip"
                style={{ background: CHIP_COLORS[idx % CHIP_COLORS.length] }}
              >
                <span>
                  {p.name}
                  {p.isHost ? ' (Anfitrión)' : ''}
                </span>
              </div>
            ))}
          </div>

          {players.length < 3 && (
            <p className="helper-text">
              Esperando a más gente... hacen falta al menos 3 jugadores para empezar.
            </p>
          )}
        </section>

        {isHost ? (
          <>
            <section className="card">
              <div className="stepper-row">
                <div>
                  <h2 className="section-title">
                    <span className="title-badge coral">
                      <ShieldAlert size={15} strokeWidth={2.5} />
                    </span>
                    Impostores
                  </h2>
                  <p className="helper-text">Tú mandas en esta sala</p>
                </div>
                <div className="stepper-controls">
                  <button
                    type="button"
                    className="stepper-btn"
                    disabled={room.impostorCount <= 1}
                    onClick={() =>
                      updateRoomSettings(room.code, {
                        impostorCount: Math.max(1, room.impostorCount - 1),
                      })
                    }
                  >
                    -
                  </button>
                  <span className="stepper-value">{room.impostorCount}</span>
                  <button
                    type="button"
                    className="stepper-btn"
                    disabled={room.impostorCount >= maxImpostors}
                    onClick={() =>
                      updateRoomSettings(room.code, {
                        impostorCount: Math.min(maxImpostors, room.impostorCount + 1),
                      })
                    }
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
                {(['categories', 'free'] as GameMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`mode-tab ${room.mode === m ? 'active' : ''}`}
                    onClick={() => updateRoomSettings(room.code, { mode: m })}
                  >
                    <span className="mode-tab-title">
                      {m === 'categories' ? 'Por Categorías' : 'Modo Libre'}
                    </span>
                    <span className="mode-tab-desc">
                      {m === 'categories' ? 'Eliges los temas' : 'Vale cualquier dato'}
                    </span>
                  </button>
                ))}
              </div>

              {room.mode === 'categories' && (
                <>
                  <div className="categories-grid">
                    {CATEGORIES.map((cat) => {
                      const locked = Boolean(cat.isPro && !isPro);
                      const selected = !locked && room.selectedCategories.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          className={`category-chip ${selected ? 'selected' : ''} ${locked ? 'locked' : ''}`}
                          onClick={() => handleToggleCategory(cat.id, cat.isPro)}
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
              )}
            </section>

            <button
              type="button"
              className="btn btn-play btn-lg"
              disabled={!canHostStart || busy}
              onClick={handleStartRound}
            >
              <Play size={20} strokeWidth={3} />
              {players.length < 3 ? `Faltan ${3 - players.length} más` : '¡Repartir a todos!'}
            </button>
          </>
        ) : (
          <div className="secret-card pass-card">
            <span className="role-stamp neutral">En espera</span>
            <p className="helper-text" style={{ color: 'var(--ink)' }}>
              El anfitrión está configurando la partida. En cuanto le dé a repartir te saldrá tu
              carta aquí.
            </p>
          </div>
        )}
      </>
    );
  }

  // PLAYING (each phone sees only its own secret)
  if (room.status === 'playing') {
    const activeCatText = room.selectedCategories
      .map((id) => {
        const cat = CATEGORY_MAP.get(id);
        return cat ? `${cat.emoji} ${cat.name}` : id;
      })
      .join(', ');

    return (
      <main className="center-stage">
        <div
          className={`secret-card ${mySecret?.isImpostor ? 'impostor' : 'innocent'}`}
        >
          <span className="tag-badge">
            Sala {room.code} · Ronda {room.roundNumber}
          </span>

          {!mySecret ? (
            <p className="helper-text">Cargando tu carta secreta...</p>
          ) : mySecret.isImpostor ? (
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
                {room.mode === 'categories'
                  ? `Temas en juego: ${activeCatText}`
                  : 'Modo Libre: invéntate el dato sobre lo que quieras.'}
              </p>
            </>
          ) : (
            <>
              <span className="role-stamp innocent">Eres Inocente</span>
              {mySecret.factCategory && (
                <span className="tag-badge">
                  {CATEGORY_MAP.get(mySecret.factCategory)?.emoji}{' '}
                  {CATEGORY_MAP.get(mySecret.factCategory)?.name}
                </span>
              )}
              <div className="fact-paper">“{mySecret.factText}”</div>
              <p className="helper-text" style={{ color: 'var(--ink)' }}>
                Suéltalo como si nada. Es 100% real aunque suene rarísimo.
              </p>
            </>
          )}
        </div>

        {isHost ? (
          <button
            type="button"
            className="btn btn-coral btn-lg"
            onClick={() => revealMultiplayerRound(room.code)}
          >
            <Eye size={20} strokeWidth={3} />
            Destapar impostores a todos
          </button>
        ) : (
          <p className="helper-text" style={{ textAlign: 'center' }}>
            Cuando votéis, el anfitrión destapará el resultado en todos los móviles.
          </p>
        )}
      </main>
    );
  }

  // REVEALED
  return (
    <main className="center-stage">
      <div className="secret-card pass-card">
        <span className="role-stamp neutral">Solución de la ronda {room.roundNumber}</span>
        <div className="reveal-list">
          {players.map((p) => {
            const secret = visibleSecrets[p.uid];
            const isImp = secret?.isImpostor;
            return (
              <div key={p.uid} className={`reveal-item ${isImp ? 'is-impostor' : ''}`}>
                <div className="reveal-item-header">
                  <span>{p.name}</span>
                  <span
                    className={`role-stamp ${isImp ? 'impostor' : 'innocent'}`}
                    style={{ padding: '2px 8px', fontSize: '0.7rem', transform: 'none' }}
                  >
                    {isImp ? 'Impostor' : 'Inocente'}
                  </span>
                </div>
                {secret?.factText ? (
                  <span className="helper-text" style={{ color: 'var(--ink)' }}>
                    {secret.factText}
                  </span>
                ) : (
                  <span className="helper-text" style={{ color: '#be123c', fontWeight: 800 }}>
                    ¡Se lo tenía que inventar!
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {isHost ? (
        <>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={busy}
            onClick={handleStartRound}
          >
            <RotateCcw size={18} strokeWidth={3} />
            Otra ronda igual
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => returnRoomToLobby(room.code)}
          >
            Volver al lobby de la sala
          </button>
        </>
      ) : (
        <button type="button" className="btn btn-secondary" onClick={handleLeave}>
          Salir de la sala
        </button>
      )}
    </main>
  );
}
