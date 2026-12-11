import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/**
 * Capture globale de l'événement d'installation dès le chargement du module.
 * `beforeinstallprompt` peut se déclencher avant le montage des composants
 * React : sans cette capture, le bouton « Télécharger » raterait l'invite
 * native Android/Chrome.
 */
let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(p: BeforeInstallPromptEvent | null) => void>();

function setDeferredPromptGlobal(p: BeforeInstallPromptEvent | null) {
  deferredPromptGlobal = p;
  promptListeners.forEach((fn) => fn(p));
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    setDeferredPromptGlobal(e as BeforeInstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => {
    setDeferredPromptGlobal(null);
  });
}

export interface PWAInstallState {
  /** Invite native disponible (Android / Chrome / Edge). */
  isInstallable: boolean;
  /** App déjà installée / ouverte en mode standalone. */
  isInstalled: boolean;
  /** iPhone, iPad ou iPod (y compris iPadOS qui se déclare comme un Mac). */
  isIOS: boolean;
  isIPad: boolean;
  isAndroid: boolean;
  /** Safari (seul navigateur iOS pouvant installer sur l'écran d'accueil). */
  isSafari: boolean;
  install: () => Promise<boolean>;
}

export function usePWAInstall(): PWAInstallState {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    deferredPromptGlobal
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isIPad, setIsIPad] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isSafari, setIsSafari] = useState(false);

  useEffect(() => {
    const checkStandalone = () => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
        document.referrer.includes('android-app://');
      setIsInstalled(standalone);
    };
    checkStandalone();

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsInstalled(true);
    };
    mediaQuery.addEventListener?.('change', handleMediaChange);

    const ua = window.navigator.userAgent;
    const uaLower = ua.toLowerCase();
    // iPadOS 13+ se déclare comme macOS : on le reconnaît à l'écran tactile.
    const ipadOS =
      /ipad/.test(uaLower) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const iosDevice = (/iphone|ipad|ipod/.test(uaLower) || ipadOS) && !(window as any).MSStream;
    setIsIOS(iosDevice);
    setIsIPad(ipadOS);
    setIsAndroid(/android/.test(uaLower));
    // Safari = moteur WebKit sans les marqueurs des autres navigateurs iOS/desktop.
    setIsSafari(
      /safari/.test(uaLower) && !/chrome|crios|fxios|edgios|android/.test(uaLower)
    );

    const onPrompt = (p: BeforeInstallPromptEvent | null) => setDeferredPrompt(p);
    promptListeners.add(onPrompt);
    setDeferredPrompt(deferredPromptGlobal);

    const handleAppInstalled = () => setIsInstalled(true);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      mediaQuery.removeEventListener?.('change', handleMediaChange);
      promptListeners.delete(onPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = deferredPrompt || deferredPromptGlobal;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPromptGlobal(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    isIPad,
    isAndroid,
    isSafari,
    install,
  };
}

import {
  onServiceWorkerUpdate,
  activateWaitingWorkerAndHardReload,
  checkForUpdates,
  UpdateInfo
} from '../lib/registerServiceWorker';

export function usePWAUpdate() {
  const [hasUpdate, setHasUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    const unsub = onServiceWorkerUpdate((info) => {
      setHasUpdate(true);
      setUpdateInfo(info);
    });
    return () => unsub();
  }, []);

  const updateApp = async () => {
    setIsUpdating(true);
    await activateWaitingWorkerAndHardReload();
  };

  const dismissUpdate = () => {
    setHasUpdate(false);
  };

  return {
    hasUpdate,
    updateInfo,
    isUpdating,
    updateApp,
    dismissUpdate,
    checkForUpdates,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
