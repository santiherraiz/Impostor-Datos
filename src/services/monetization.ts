import { AdMob, BannerAdPosition, BannerAdSize } from '@capacitor-community/admob';
import { Capacitor } from '@capacitor/core';

const STORAGE_KEY_UNLOCK_UNTIL = 'impostor_datos_extras_until_v1';
const UNLOCK_DURATION_MS = 24 * 60 * 60 * 1000; // 24 horas

const BANNER_AD_ID =
  import.meta.env.VITE_ADMOB_BANNER_ID || 'ca-app-pub-3940256099942544/6300978111';
const INTERSTITIAL_AD_ID =
  import.meta.env.VITE_ADMOB_INTERSTITIAL_ID || 'ca-app-pub-3940256099942544/1033173712';
const REWARDED_AD_ID = import.meta.env.VITE_ADMOB_REWARDED_ID || '';

let admobInitialized = false;
let bannerVisible = false;

export function loadExtrasUnlocked(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_UNLOCK_UNTIL);
    if (!raw) return false;
    const until = Number(raw);
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

export function grantExtrasFor24Hours(): number {
  const until = Date.now() + UNLOCK_DURATION_MS;
  try {
    localStorage.setItem(STORAGE_KEY_UNLOCK_UNTIL, String(until));
  } catch {
    // Ignore storage errors
  }
  return until;
}

export async function initAdMob(): Promise<void> {
  if (!Capacitor.isNativePlatform() || admobInitialized) return;
  try {
    await AdMob.initialize({
      initializeForTesting: !import.meta.env.VITE_ADMOB_BANNER_ID,
    });
    admobInitialized = true;
  } catch {
    // Ignore AdMob init failures on unsupported environments
  }
}

export async function showBannerAd(): Promise<void> {
  if (!Capacitor.isNativePlatform() || bannerVisible) return;
  try {
    await initAdMob();
    await AdMob.showBanner({
      adId: BANNER_AD_ID,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: !import.meta.env.VITE_ADMOB_BANNER_ID,
    });
    bannerVisible = true;
  } catch {
    // Ignore banner errors
  }
}

export async function hideBannerAd(): Promise<void> {
  if (!Capacitor.isNativePlatform() || !bannerVisible) return;
  try {
    await AdMob.hideBanner();
    bannerVisible = false;
  } catch {
    // Ignore hide errors
  }
}

export async function maybeShowInterstitial(roundCount: number): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  // Show an interstitial every 2 completed rounds so gameplay stays fluid
  if (roundCount === 0 || roundCount % 2 !== 0) return;

  try {
    await initAdMob();
    await AdMob.prepareInterstitial({
      adId: INTERSTITIAL_AD_ID,
      isTesting: !import.meta.env.VITE_ADMOB_INTERSTITIAL_ID,
    });
    await AdMob.showInterstitial();
  } catch {
    // Ignore interstitial errors
  }
}

export async function showUnlockExtrasAd(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    grantExtrasFor24Hours();
    return true;
  }

  try {
    await initAdMob();
    if (REWARDED_AD_ID) {
      await AdMob.prepareRewardVideoAd({
        adId: REWARDED_AD_ID,
        isTesting: false,
      });
      await AdMob.showRewardVideoAd();
    } else {
      await AdMob.prepareInterstitial({
        adId: INTERSTITIAL_AD_ID,
        isTesting: !import.meta.env.VITE_ADMOB_INTERSTITIAL_ID,
      });
      await AdMob.showInterstitial();
    }
    grantExtrasFor24Hours();
    return true;
  } catch {
    // Even if ad fails to load (e.g. offline in Local Mode), unlock gracefully or report failure
    return false;
  }
}
