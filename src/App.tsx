import { useEffect, useState } from 'react';
import { Crown, HelpCircle, Smartphone, Wifi, X } from 'lucide-react';
import { LocalMode } from './components/LocalMode';
import { MultiplayerMode } from './components/MultiplayerMode';
import { ProModal } from './components/ProModal';
import {
  loadExtrasUnlocked,
  showBannerAd,
  showUnlockExtrasAd,
} from './services/monetization';
import type { AppSection } from './types';

export function App() {
  const [section, setSection] = useState<AppSection>('home');
  const [extrasUnlocked, setExtrasUnlocked] = useState<boolean>(loadExtrasUnlocked);
  const [showProModal, setShowProModal] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    showBannerAd();
  }, []);

  const handleWatchAdUnlock = async (): Promise<boolean> => {
    const ok = await showUnlockExtrasAd();
    if (ok) {
      setExtrasUnlocked(true);
      setShowProModal(false);
    }
    return ok;
  };

  return (
    <div className="app-shell">
      <header className="header">
        <div className="brand-wrap">
          <div className="brand-row">
            <h1 className="brand-title">El Impostor</h1>
            <span className="brand-stamp">De Datos</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="icon-btn"
            style={{ background: extrasUnlocked ? 'var(--mint)' : '#fff' }}
            onClick={() => setShowProModal(true)}
            aria-label="Categorías Extra"
          >
            <Crown size={20} strokeWidth={2.5} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowHelp(true)}
            aria-label="Cómo se juega"
          >
            <HelpCircle size={22} strokeWidth={2.5} />
          </button>
        </div>
      </header>

      {section === 'home' && (
        <main className="center-stage" style={{ justifyContent: 'flex-start', paddingTop: 8 }}>
          <button
            type="button"
            className="mode-big-card local"
            onClick={() => setSection('local')}
          >
            <div className="mode-big-icon">
              <Smartphone size={28} strokeWidth={2.5} />
            </div>
            <div className="mode-big-body">
              <span className="role-stamp neutral" style={{ alignSelf: 'flex-start' }}>
                1 móvil · 3 a 15 personas
              </span>
              <h2 className="mode-big-title">Modo Local</h2>
              <p className="helper-text" style={{ color: 'var(--ink)' }}>
                Pasaos el teléfono en ronda para ver vuestro dato secreto. Sin internet.
              </p>
            </div>
          </button>

          <button
            type="button"
            className="mode-big-card multi"
            onClick={() => setSection('multiplayer')}
          >
            <div className="mode-big-icon">
              <Wifi size={28} strokeWidth={2.5} />
            </div>
            <div className="mode-big-body">
              <span className="role-stamp innocent" style={{ alignSelf: 'flex-start' }}>
                Cada uno su móvil
              </span>
              <h2 className="mode-big-title">Modo Multijugador</h2>
              <p className="helper-text" style={{ color: 'var(--ink)' }}>
                Crea una sala con código y cada jugador recibe su carta en su propio teléfono.
              </p>
            </div>
          </button>

          {!extrasUnlocked && (
            <button
              type="button"
              className="card"
              style={{ background: '#fff7d6', textAlign: 'left', gap: 6 }}
              onClick={() => setShowProModal(true)}
            >
              <div className="section-header">
                <span className="section-title">
                  <Crown size={18} strokeWidth={2.5} color="#d97706" />
                  Categorías Extra
                </span>
                <span className="pill-count">Gratis · 1 anuncio</span>
              </div>
              <p className="helper-text" style={{ color: 'var(--ink)' }}>
                Desbloquea Cine y Series y Tecnología e Internet durante 24 horas viendo un anuncio.
              </p>
            </button>
          )}
        </main>
      )}

      {section === 'local' && (
        <LocalMode
          isPro={extrasUnlocked}
          onOpenPro={() => setShowProModal(true)}
          onBackHome={() => setSection('home')}
        />
      )}

      {section === 'multiplayer' && (
        <MultiplayerMode
          isPro={extrasUnlocked}
          onOpenPro={() => setShowProModal(true)}
          onBackHome={() => setSection('home')}
        />
      )}

      {showProModal && (
        <ProModal
          extrasUnlocked={extrasUnlocked}
          onWatchAdUnlock={handleWatchAdUnlock}
          onClose={() => setShowProModal(false)}
        />
      )}

      {showHelp && (
        <div className="modal-backdrop" onClick={() => setShowHelp(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="section-header">
              <h2 className="section-title">Reglas del juego</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowHelp(false)}
                aria-label="Cerrar ayuda"
              >
                <X size={20} strokeWidth={3} />
              </button>
            </div>
            <p className="helper-text" style={{ color: 'var(--ink)' }}>
              <strong>1.</strong> Elegid <strong>Modo Local</strong> (un solo móvil) o{' '}
              <strong>Modo Multijugador</strong> (sala con código, cada uno en su móvil).
            </p>
            <p className="helper-text" style={{ color: 'var(--ink)' }}>
              <strong>2.</strong> Configurad los impostores y las temáticas (<em>Por Categorías</em>{' '}
              o <em>Modo Libre</em>).
            </p>
            <p className="helper-text" style={{ color: 'var(--ink)' }}>
              <strong>3.</strong> Cada <strong>Inocente</strong> recibirá un{' '}
              <strong>dato real distinto</strong> que parece mentira. El <strong>Impostor</strong>{' '}
              no recibe nada y tendrá que <strong>inventarse un dato creíble</strong>.
            </p>
            <p className="helper-text" style={{ color: 'var(--ink)' }}>
              <strong>4.</strong> Decid vuestros datos en voz alta, haced preguntas y votad quién
              creéis que está mintiendo.
            </p>
            <p className="helper-text" style={{ marginTop: 6 }}>
              Soporte: <strong>impostordatos.soporte@gmail.com</strong>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
