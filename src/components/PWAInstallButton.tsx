import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  Download, Share, PlusSquare, X, Smartphone, CheckCircle2, Sparkles,
  Zap, WifiOff, BellRing, MonitorSmartphone,
} from 'lucide-react';
import { officialLogoImg } from '../lib/logo';

interface PWAInstallButtonProps {
  variant?: 'banner' | 'button' | 'compact' | 'section';
  className?: string;
  onInstalled?: () => void;
}

const DISMISS_KEY = 'ab_install_banner_dismissed_at';
const DISMISS_DAYS = 7;

function bannerDismissedRecently(): boolean {
  try {
    const ts = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return ts > 0 && Date.now() - ts < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

/**
 * Bouton / bannière / section « Télécharger l'application ».
 * - Android & Chrome : invite d'installation native (beforeinstallprompt).
 * - iPhone & iPad (Safari) : modale d'instructions pas à pas.
 * - Déjà installée (mode standalone) : on ne repropose pas.
 */
export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'button',
  className = '',
  onInstalled,
}) => {
  const { isInstallable, isInstalled, isIOS, isIPad, isSafari, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [isDismissed, setIsDismissed] = useState(bannerDismissedRecently);
  const [installing, setInstalling] = useState(false);

  if (isInstalled) {
    if (variant === 'button' || variant === 'section') {
      return (
        <div className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 text-xs font-semibold ${className}`}>
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Application installée sur cet appareil</span>
        </div>
      );
    }
    return null;
  }

  const handleInstallClick = async () => {
    if (!isIOS && isInstallable) {
      setInstalling(true);
      try {
        const success = await install();
        if (success) onInstalled?.();
      } catch (err) {
        console.error('Install prompt error:', err);
        setShowGuideModal(true);
      } finally {
        setInstalling(false);
      }
      return;
    }
    // iPhone/iPad, ou navigateur sans invite native : guide pas à pas.
    setShowGuideModal(true);
  };

  const dismissBanner = () => {
    setIsDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* stockage indisponible : on masque pour la session */
    }
  };

  const deviceLabel = isIPad ? 'iPad' : isIOS ? 'iPhone' : 'téléphone';

  const renderGuideModal = () => {
    if (!showGuideModal) return null;

    return (
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-slide-up"
        onClick={() => setShowGuideModal(false)}
        role="dialog"
        aria-modal="true"
        aria-label="Télécharger l'application Afrique Business"
      >
        <div
          className="w-full max-w-md bg-[#141418] border border-[#D4AF37]/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl overflow-hidden bg-black border border-[#D4AF37]/50 shrink-0">
                <img src={officialLogoImg} alt="Afrique Business" className="w-full h-full object-cover" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">Télécharger l'application</h3>
                <p className="text-[11px] text-[#D4AF37] font-medium">Afrique Business — Tout l'Afrique, un seul marché</p>
              </div>
            </div>
            <button
              onClick={() => setShowGuideModal(false)}
              className="p-1.5 rounded-full bg-zinc-800/80 text-gray-400 hover:text-white cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isIOS ? (
            <div className="space-y-3 text-xs text-gray-200">
              <p className="text-gray-300 font-medium">
                Installez Afrique Business sur votre {deviceLabel} en 3 étapes :
              </p>

              {!isSafari && (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-amber-200 leading-relaxed">
                  Sur {deviceLabel}, l'installation se fait depuis <strong>Safari</strong>.
                  Ouvrez cette page dans Safari, puis suivez les étapes ci-dessous.
                </div>
              )}

              <div className="p-3 rounded-2xl bg-black/50 border border-zinc-800 flex items-start gap-3">
                <div className="w-7 h-7 rounded-xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center font-bold text-xs shrink-0">1</div>
                <div>
                  <p className="font-semibold text-white flex items-center gap-1.5">
                    Touchez le bouton Partager <Share className="w-3.5 h-3.5 text-sky-400" />
                  </p>
                  <p className="text-gray-400 text-[11px] mt-0.5">
                    {isIPad
                      ? "L'icône carrée avec flèche vers le haut, en haut à droite de Safari."
                      : "L'icône carrée avec flèche vers le haut, dans la barre Safari en bas de l'écran."}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-black/50 border border-zinc-800 flex items-start gap-3">
                <div className="w-7 h-7 rounded-xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center font-bold text-xs shrink-0">2</div>
                <div>
                  <p className="font-semibold text-white flex items-center gap-1.5">
                    Choisissez « Sur l'écran d'accueil » <PlusSquare className="w-3.5 h-3.5 text-[#D4AF37]" />
                  </p>
                  <p className="text-gray-400 text-[11px] mt-0.5">
                    Faites défiler la liste des options vers le bas pour la trouver.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-black/50 border border-zinc-800 flex items-start gap-3">
                <div className="w-7 h-7 rounded-xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center font-bold text-xs shrink-0">3</div>
                <div>
                  <p className="font-semibold text-white">Touchez « Ajouter »</p>
                  <p className="text-gray-400 text-[11px] mt-0.5">
                    En haut à droite. L'icône Afrique Business apparaît sur votre écran
                    d'accueil, comme une vraie application.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs text-gray-200">
              <p className="text-gray-300 font-medium">
                Ajoutez Afrique Business à votre écran d'accueil :
              </p>
              <div className="p-3 rounded-2xl bg-black/50 border border-zinc-800 flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
                <p className="text-gray-300 leading-relaxed">
                  Ouvrez le menu de votre navigateur (les <strong className="text-white">3 points ⋮</strong>),
                  puis choisissez <strong className="text-[#D4AF37]">« Installer l'application »</strong> ou{' '}
                  <strong className="text-[#D4AF37]">« Ajouter à l'écran d'accueil »</strong>.
                  L'icône Afrique Business s'installera comme une vraie application.
                </p>
              </div>
            </div>
          )}

          <button
            onClick={() => setShowGuideModal(false)}
            className="w-full py-3 rounded-xl bg-linear-to-r from-[#D4AF37] to-[#F59E0B] text-black font-extrabold text-xs cursor-pointer shadow-lg hover:brightness-110 active:scale-[0.99] transition-all"
          >
            Compris
          </button>
        </div>
      </div>
    );
  };

  // 1. SECTION — bloc bien visible « Télécharger l'application »
  if (variant === 'section') {
    return (
      <>
        <section
          aria-label="Télécharger l'application Afrique Business"
          className={`relative overflow-hidden rounded-3xl bg-linear-to-br from-[#1A1813] via-[#121216] to-[#0A0A0C] border border-[#D4AF37]/40 p-5 sm:p-6 shadow-xl ${className}`}
        >
          <div className="absolute -top-12 -right-12 w-40 h-40 bg-[#D4AF37]/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-black border border-[#D4AF37]/60 shrink-0 shadow-lg">
              <img src={officialLogoImg} alt="Logo Afrique Business" className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                Télécharger l'application
              </h2>
              <p className="text-xs sm:text-[13px] text-gray-400 mt-1 leading-relaxed">
                Installez Afrique Business sur votre téléphone ou votre tablette :
                accès en un toucher, démarrage instantané, même en connexion faible.
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                {['Android', 'iPhone', 'iPad'].map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/15 text-gray-200 text-[10px] font-bold"
                  >
                    <MonitorSmartphone className="w-3 h-3 text-[#D4AF37]" />
                    {label}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] text-[10px] font-bold">
                  <Sparkles className="w-3 h-3" /> Gratuit, sans Play Store ni App Store
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-4 mt-3 text-[11px] text-gray-400">
                <span className="inline-flex items-center gap-1.5"><Zap className="w-3.5 h-3.5 text-[#D4AF37]" /> Rapide en 3G</span>
                <span className="inline-flex items-center gap-1.5"><WifiOff className="w-3.5 h-3.5 text-[#D4AF37]" /> Fonctionne hors-ligne</span>
                <span className="inline-flex items-center gap-1.5"><BellRing className="w-3.5 h-3.5 text-[#D4AF37]" /> Toujours à jour</span>
              </div>
            </div>
            <button
              onClick={handleInstallClick}
              disabled={installing}
              className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-linear-to-r from-[#D4AF37] to-[#F59E0B] hover:from-[#E5BF47] hover:to-[#FBBA33] text-black font-black text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-95 transition-all min-h-[48px] shrink-0"
            >
              <Download className="w-5 h-5 stroke-[2.5]" />
              <span>{installing ? 'Installation…' : "Télécharger l'application"}</span>
            </button>
          </div>
        </section>
        {renderGuideModal()}
      </>
    );
  }

  // 2. BANNER — accueil / flux principal
  if (variant === 'banner') {
    if (isDismissed) return null;

    return (
      <>
        <div className={`relative overflow-hidden rounded-2xl bg-linear-to-br from-[#1A1813] via-[#121216] to-[#0A0A0C] border border-[#D4AF37]/35 p-3.5 sm:p-4 shadow-xl ${className}`}>
          <div className="absolute -top-10 -right-10 w-32 h-32 bg-[#D4AF37]/10 rounded-full blur-2xl pointer-events-none" />
          <button
            onClick={dismissBanner}
            className="absolute top-2.5 right-2.5 p-1 rounded-full text-zinc-400 hover:text-white bg-black/40 hover:bg-black/70 transition-colors cursor-pointer"
            aria-label="Masquer la bannière de téléchargement"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-6 sm:pr-0">
            <div className="flex items-center gap-3">
              <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-black border border-[#D4AF37]/60 shrink-0 shadow-md">
                <img src={officialLogoImg} alt="Afrique Business" className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h4 className="text-xs sm:text-sm font-black text-white tracking-tight">Télécharger l'application</h4>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] text-[10px] font-bold">
                    <Sparkles className="w-2.5 h-2.5" /> Android · iPhone · iPad
                  </span>
                </div>
                <p className="text-[11px] text-gray-400">
                  Accès direct en un toucher, rapide même en 3G, gratuit.
                </p>
              </div>
            </div>

            <button
              onClick={handleInstallClick}
              disabled={installing}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-linear-to-r from-[#D4AF37] to-[#F59E0B] hover:from-[#E5BF47] hover:to-[#FBBA33] text-black font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-95 transition-all min-h-[40px] shrink-0"
            >
              <Download className="w-4 h-4 stroke-[2.5]" />
              <span>{installing ? 'Installation…' : "Télécharger l'application"}</span>
            </button>
          </div>
        </div>
        {renderGuideModal()}
      </>
    );
  }

  // 3. COMPACT — en-têtes / petites surfaces
  if (variant === 'compact') {
    return (
      <>
        <button
          onClick={handleInstallClick}
          disabled={installing}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37]/25 text-xs font-bold cursor-pointer transition-all ${className}`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Télécharger</span>
        </button>
        {renderGuideModal()}
      </>
    );
  }

  // 4. BUTTON — réglages / à propos
  return (
    <>
      <button
        onClick={handleInstallClick}
        disabled={installing}
        className={`w-full py-3 px-4 rounded-xl bg-linear-to-r from-[#D4AF37] to-[#F59E0B] hover:from-[#E5BF47] hover:to-[#FBBA33] text-black font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-[0.98] transition-all min-h-[44px] ${className}`}
      >
        <Download className="w-4 h-4 stroke-[2.5]" />
        <span>{installing ? 'Installation en cours…' : "Télécharger l'application"}</span>
      </button>
      {renderGuideModal()}
    </>
  );
};
