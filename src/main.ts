import './style.css';
import { SynthAudio } from './audio/synthAudio';
import { StarlaneGame } from './game/StarlaneGame';
import { GameDebugSnapshot, HudState } from './game/types';
import { parseSavePayload, SavePayload, ytSdk } from './sdk/ytgame';

declare global {
  interface Window {
    __gameDebug?: () => GameDebugSnapshot;
  }
}

function getEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element #${id}`);
  }
  return el as T;
}

async function bootstrap(): Promise<void> {
  const appEl = getEl<HTMLDivElement>('app');
  const canvasHost = getEl<HTMLDivElement>('game-canvas-host');

  const hudScore = getEl<HTMLElement>('hud-score');
  const hudBest = getEl<HTMLElement>('hud-best');
  const hudDist = getEl<HTMLElement>('hud-dist');
  const hudAudioStatus = getEl<HTMLElement>('hud-audio-status');
  const btnBgm = getEl<HTMLButtonElement>('btn-bgm');
  const btnPause = getEl<HTMLButtonElement>('btn-pause');

  const buffCombo = getEl<HTMLElement>('buff-combo');
  const buffShield = getEl<HTMLElement>('buff-shield');
  const buffMagnet = getEl<HTMLElement>('buff-magnet');
  const eventBanner = getEl<HTMLElement>('event-banner');

  const overlayTitle = getEl<HTMLElement>('overlay-title');
  const titleBestValue = getEl<HTMLElement>('title-best-value');
  const btnPlay = getEl<HTMLButtonElement>('btn-play');

  const overlayPause = getEl<HTMLElement>('overlay-pause');
  const pauseKicker = getEl<HTMLElement>('pause-kicker');
  const pauseSubtext = getEl<HTMLElement>('pause-subtext');
  const pauseActions = getEl<HTMLElement>('pause-actions');
  const btnResume = getEl<HTMLButtonElement>('btn-resume');
  const btnPauseRestart = getEl<HTMLButtonElement>('btn-pause-restart');

  const overlayGameOver = getEl<HTMLElement>('overlay-gameover');
  const finalScore = getEl<HTMLElement>('final-score');
  const finalBest = getEl<HTMLElement>('final-best');
  const finalDist = getEl<HTMLElement>('final-dist');
  const finalCrystals = getEl<HTMLElement>('final-crystals');
  const btnReplay = getEl<HTMLButtonElement>('btn-replay');

  const audio = new SynthAudio();

  // Persistent save state (hydrated strictly via ytSdk.loadData() before any saveData())
  let saveState: SavePayload = {
    bestScore: 0,
    bestDistance: 0,
    totalCrystals: 0,
    gamesPlayed: 0,
  };
  let lastSentBestScore = 0;

  // Step 1: Read initial YouTube Playables audio state & sync subordinate audio controls
  const syncAudioUi = (): void => {
    const ytEnabled = audio.isYouTubeAudioEnabled;
    hudAudioStatus.textContent = ytEnabled ? 'SFX ON' : 'MUTED';
    hudAudioStatus.classList.toggle('is-muted', !ytEnabled);

    if (!ytEnabled) {
      btnBgm.disabled = true;
      btnBgm.textContent = 'BGM OFF';
      btnBgm.classList.remove('is-active');
      btnBgm.setAttribute('aria-pressed', 'false');
    } else {
      btnBgm.disabled = false;
      const bgmOn = audio.isBgmUserEnabled;
      btnBgm.textContent = bgmOn ? 'BGM ON' : 'BGM OFF';
      btnBgm.classList.toggle('is-active', bgmOn);
      btnBgm.setAttribute('aria-pressed', String(bgmOn));
    }
  };

  const initialAudioEnabled = ytSdk.isAudioEnabled();
  audio.setYouTubeAudioEnabled(initialAudioEnabled);
  syncAudioUi();

  let bannerTimeoutId: number | null = null;
  const showBanner = (text: string, tone: 'cyan' | 'gold' | 'magenta' | 'crimson'): void => {
    eventBanner.textContent = text;
    eventBanner.dataset.tone = tone;
    eventBanner.classList.add('is-visible');
    if (bannerTimeoutId !== null) {
      window.clearTimeout(bannerTimeoutId);
    }
    bannerTimeoutId = window.setTimeout(() => {
      eventBanner.classList.remove('is-visible');
      bannerTimeoutId = null;
    }, 1500);
  };

  const syncHud = (state: HudState): void => {
    appEl.dataset.layout = state.layoutMode;
    appEl.dataset.phase = state.phase;

    const scoreText = String(state.score);
    const bestText = String(state.bestScore);
    if (hudScore.textContent !== scoreText) hudScore.textContent = scoreText;
    if (hudBest.textContent !== bestText) hudBest.textContent = bestText;
    hudDist.textContent = `${state.distance}m`;
    titleBestValue.textContent = bestText;

    // Active gameplay buff pills
    const showBuffs = state.phase === 'playing' && !state.pausedByHost;
    buffCombo.hidden = !(showBuffs && state.combo > 1);
    if (!buffCombo.hidden) {
      buffCombo.textContent = `x${state.combo} COMBO`;
    }
    buffShield.hidden = !(showBuffs && state.hasShield);
    buffMagnet.hidden = !(showBuffs && state.magnetRemaining > 0);
    if (!buffMagnet.hidden) {
      buffMagnet.textContent = `MAGNET ${state.magnetRemaining.toFixed(1)}s`;
    }

    // Pause button active only during play and never when host-paused
    btnPause.disabled = state.pausedByHost || state.phase !== 'playing';

    // Overlays
    overlayTitle.classList.toggle('is-open', state.phase === 'title' && !state.pausedByHost);
    overlayGameOver.classList.toggle('is-open', state.phase === 'gameover' && !state.pausedByHost);

    if (state.phase === 'gameover') {
      finalScore.textContent = scoreText;
      finalBest.textContent = bestText;
      finalDist.textContent = `${state.distance}m`;
      finalCrystals.textContent = String(state.crystals);
    }

    // Pause Overlay: strict YouTube Playables host-pause rules
    const showPauseOverlay = state.pausedByHost || state.phase === 'paused';
    overlayPause.classList.toggle('is-open', showPauseOverlay);
    if (state.pausedByHost) {
      pauseKicker.textContent = 'HOST PAUSE';
      pauseSubtext.textContent = 'Paused by YouTube Playables';
      pauseActions.hidden = true;
      btnResume.hidden = true;
      btnResume.disabled = true;
      btnPauseRestart.hidden = true;
      btnPauseRestart.disabled = true;
    } else {
      pauseKicker.textContent = 'STANDBY';
      pauseSubtext.textContent = 'Thrusters locked in neutral drift.';
      pauseActions.hidden = false;
      btnResume.hidden = false;
      btnResume.disabled = false;
      btnPauseRestart.hidden = false;
      btnPauseRestart.disabled = false;
    }
  };

  let resolveFirstFrame!: () => void;
  const firstFrameRenderedPromise = new Promise<void>((resolve) => {
    resolveFirstFrame = resolve;
  });

  const persistProgress = (
    reason: 'milestone' | 'pause' | 'gameover',
    score: number,
    bestScore: number,
    distance: number,
    crystals: number,
  ): void => {
    if (!ytSdk.isDataLoaded) return;

    const cleanScore = Math.max(0, Math.floor(score));
    const cleanBest = Math.max(saveState.bestScore, Math.floor(bestScore), cleanScore);
    const cleanDist = Math.max(saveState.bestDistance, Math.floor(distance));

    const prevBest = saveState.bestScore;
    saveState.bestScore = cleanBest;
    saveState.bestDistance = cleanDist;
    if (reason === 'gameover') {
      saveState.totalCrystals += Math.max(0, Math.floor(crystals));
      saveState.gamesPlayed += 1;
    }

    const shouldSave =
      reason === 'gameover' ||
      reason === 'milestone' ||
      (reason === 'pause' && (cleanBest > prevBest || cleanScore > 0));

    if (shouldSave) {
      void ytSdk.saveData(JSON.stringify(saveState));
    }

    // Send integer score matching cloud-saved bestScore on new best / game over
    if (
      cleanBest > 0 &&
      (cleanBest > lastSentBestScore || (reason === 'gameover' && cleanBest >= lastSentBestScore))
    ) {
      if (cleanBest > lastSentBestScore) {
        lastSentBestScore = cleanBest;
        void ytSdk.sendScore(cleanBest);
      } else if (reason === 'gameover' && lastSentBestScore === 0) {
        lastSentBestScore = cleanBest;
        void ytSdk.sendScore(cleanBest);
      }
    }
  };

  // Step 2: Instantiate 3D WebGL game (renders first real 3D frame -> fires ytSdk.firstFrameReady())
  const game = new StarlaneGame(canvasHost, audio, {
    onHudUpdate: syncHud,
    onBanner: showBanner,
    onScorePunch: () => {
      if (typeof hudScore.animate === 'function') {
        hudScore.animate([{ transform: 'scale(1.24)' }, { transform: 'scale(1)' }], {
          duration: 130,
          easing: 'ease-out',
        });
      }
    },
    onSaveRequested: persistProgress,
    onFirstFrameRendered: () => {
      ytSdk.firstFrameReady();
      resolveFirstFrame();
    },
  });

  // Expose Playwright / QA debug hook
  window.__gameDebug = () => game.getDebugSnapshot();

  // Wire YouTube Playables system events strictly (NEVER use document visibilitychange for pause!)
  ytSdk.onAudioEnabledChange((enabled) => {
    audio.setYouTubeAudioEnabled(enabled);
    syncAudioUi();
  });

  ytSdk.onPause(() => {
    game.setHostPaused(true);
  });

  ytSdk.onResume(() => {
    game.setHostPaused(false);
  });

  // Wire HUD buttons
  btnPlay.addEventListener('click', () => {
    if (game.isPausedByHost) return;
    game.startGame();
  });

  btnReplay.addEventListener('click', () => {
    if (game.isPausedByHost) return;
    game.restartGame();
  });

  btnPause.addEventListener('click', () => {
    if (game.isPausedByHost) return;
    game.pauseManual();
  });

  btnResume.addEventListener('click', () => {
    if (game.isPausedByHost) return;
    game.resumeManual();
  });

  btnPauseRestart.addEventListener('click', () => {
    if (game.isPausedByHost) return;
    game.restartGame();
  });

  btnBgm.addEventListener('click', () => {
    if (!audio.isYouTubeAudioEnabled) {
      syncAudioUi();
      return;
    }
    audio.unlock();
    audio.toggleBgm();
    audio.playUiClick();
    syncAudioUi();
  });

  // Desktop keyboard controls (ArrowLeft/Right, A/D, Space/W/ArrowUp, P/Esc, Space/Enter to start/retry)
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (game.isPausedByHost) return;

    const code = e.code;
    const key = e.key;

    if (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (game.currentPhase === 'title') {
      if (code === 'Space' || code === 'Enter') {
        game.startGame();
      }
      return;
    }

    if (game.currentPhase === 'gameover') {
      if (code === 'Space' || code === 'Enter') {
        game.restartGame();
      }
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (!e.repeat) {
        game.toggleManualPause();
      }
      return;
    }

    if (game.currentPhase !== 'playing' || e.repeat) return;

    if (code === 'ArrowLeft' || code === 'KeyA' || key === 'a' || key === 'A') {
      game.steer(-1);
    } else if (code === 'ArrowRight' || code === 'KeyD' || key === 'd' || key === 'D') {
      game.steer(1);
    } else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || key === 'w' || key === 'W') {
      game.jump();
    }
  });

  // Responsive Mobile Swipe & Pointer Drag Controls on the 3D Canvas
  const canvas = game.canvasElement;
  let activePointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let gestureConsumed = false;

  const evaluateSwipe = (x: number, y: number, thresholdPx: number): boolean => {
    const dx = x - startX;
    const dy = y - startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (absX >= thresholdPx && absX > absY * 1.08) {
      game.steer(dx > 0 ? 1 : -1);
      return true;
    }
    if (dy <= -thresholdPx && absY > absX * 1.08) {
      game.jump();
      return true;
    }
    return false;
  };

  canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    if (game.isPausedByHost || game.currentPhase !== 'playing') return;
    if (activePointerId !== null) return;
    audio.unlock();
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    gestureConsumed = false;
  });

  canvas.addEventListener('pointermove', (e: PointerEvent) => {
    if (activePointerId !== e.pointerId || gestureConsumed) return;
    if (evaluateSwipe(e.clientX, e.clientY, 24)) {
      gestureConsumed = true;
    }
  });

  const endPointerGesture = (e: PointerEvent): void => {
    if (activePointerId !== e.pointerId) return;
    if (!gestureConsumed) {
      evaluateSwipe(e.clientX, e.clientY, 18);
    }
    activePointerId = null;
    gestureConsumed = false;
  };

  canvas.addEventListener('pointerup', endPointerGesture);
  canvas.addEventListener('pointercancel', endPointerGesture);

  // Fallback for synthetic TouchEvent dispatchers that do not emit PointerEvents
  let touchActive = false;
  canvas.addEventListener(
    'touchstart',
    (e: TouchEvent) => {
      if (activePointerId !== null || game.isPausedByHost || game.currentPhase !== 'playing') return;
      const t = e.changedTouches[0];
      if (!t) return;
      audio.unlock();
      touchActive = true;
      startX = t.clientX;
      startY = t.clientY;
      gestureConsumed = false;
    },
    { passive: true },
  );

  canvas.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      if (!touchActive || activePointerId !== null || gestureConsumed) return;
      const t = e.changedTouches[0];
      if (!t) return;
      if (evaluateSwipe(t.clientX, t.clientY, 24)) {
        gestureConsumed = true;
      }
    },
    { passive: true },
  );

  canvas.addEventListener(
    'touchend',
    (e: TouchEvent) => {
      if (!touchActive || activePointerId !== null) return;
      const t = e.changedTouches[0];
      if (t && !gestureConsumed) {
        evaluateSwipe(t.clientX, t.clientY, 18);
      }
      touchActive = false;
      gestureConsumed = false;
    },
    { passive: true },
  );

  // Seamless viewport resize across Desktop 1280x720 and Mobile Portrait 390x844
  window.addEventListener('resize', () => {
    game.handleResize();
  });

  // Step 3: Strict YouTube Playables lifecycle completion:
  // firstFrameReady() -> await loadData() -> startLoop() -> gameReady()
  await firstFrameRenderedPromise;
  const loadedRaw = await ytSdk.loadData();
  saveState = parseSavePayload(loadedRaw);
  lastSentBestScore = saveState.bestScore;
  game.hydrateSavedBestScore(saveState.bestScore);
  game.startLoop();

  // Wait one animation frame after hydration so the DOM + 3D canvas are 100% interactive
  await new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
  ytSdk.gameReady();
}

void bootstrap();
