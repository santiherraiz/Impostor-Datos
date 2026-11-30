import { useState } from 'react';
import { Check, Crown, PlayCircle, X } from 'lucide-react';

interface ProModalProps {
  extrasUnlocked: boolean;
  onWatchAdUnlock: () => Promise<boolean>;
  onClose: () => void;
}

export function ProModal({ extrasUnlocked, onWatchAdUnlock, onClose }: ProModalProps) {
  const [loading, setLoading] = useState(false);
  const [adError, setAdError] = useState<string | null>(null);

  const handleUnlock = async () => {
    setAdError(null);
    setLoading(true);
    const ok = await onWatchAdUnlock();
    setLoading(false);
    if (!ok) {
      setAdError('No se pudo cargar el anuncio ahora. Comprueba tu conexión e inténtalo de nuevo.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="section-header">
          <h2 className="section-title">
            <Crown size={20} strokeWidth={2.5} color="#d97706" />
            Categorías Extra
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={20} strokeWidth={3} />
          </button>
        </div>

        <div className="fact-paper" style={{ fontSize: '0.95rem', textAlign: 'left' }}>
          <div className="pro-perk-row">
            <Check size={18} strokeWidth={3} color="#059669" />
            <span>
              <strong>Cine y Series:</strong> +18 datos sorprendentes de rodajes y películas.
            </span>
          </div>
          <div className="pro-perk-row">
            <Check size={18} strokeWidth={3} color="#059669" />
            <span>
              <strong>Tecnología e Internet:</strong> +18 curiosidades sobre inventos y la red.
            </span>
          </div>
        </div>

        {adError && (
          <p className="helper-text" style={{ color: '#be123c', textAlign: 'center' }}>
            {adError}
          </p>
        )}

        {extrasUnlocked ? (
          <div className="role-stamp innocent" style={{ textAlign: 'center', transform: 'none' }}>
            Desbloqueadas durante 24 horas
          </div>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={loading}
              onClick={handleUnlock}
            >
              <PlayCircle size={20} strokeWidth={2.5} />
              {loading ? 'Cargando anuncio...' : 'Ver anuncio para desbloquear (24 h)'}
            </button>
            <p className="helper-text" style={{ textAlign: 'center' }}>
              Gratis viendo un anuncio corto. Se activan durante 24 horas.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
