import './style.css';
import { AudioManager } from './game/AudioManager';
import { InputManager } from './game/InputManager';
import { PunchGame } from './game/Game';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const startOverlay = document.getElementById('start-overlay')!;
  const hud = document.getElementById('hud')!;
  const btnStart = document.getElementById('btn-start')!;
  const rendererHint = document.getElementById('renderer-hint')!;

  const settingsModal = document.getElementById('settings-modal')!;
  const btnSettings = document.getElementById('btn-settings')!;
  const btnCloseSettings = document.getElementById('btn-close-settings')!;
  const btnQuality = document.getElementById('btn-quality')!;
  const btnBgm = document.getElementById('btn-bgm')!;
  const btnSfx = document.getElementById('btn-sfx')!;
  const fpsValue = document.getElementById('fps-value')!;
  const frametimeValue = document.getElementById('frametime-value')!;
  const backendValue = document.getElementById('backend-value')!;

  const btnWinterDemo = document.getElementById('btn-winter-demo')!;
  const cutsceneOverlay = document.getElementById('cutscene-overlay')!;
  const cutsceneVideo = document.getElementById('cutscene-video') as HTMLVideoElement;
  const memorialFallback = document.getElementById('memorial-fallback')!;
  const btnSkipCutscene = document.getElementById('btn-skip-cutscene')!;
  const btnReplay = document.getElementById('btn-replay')!;

  const audio = new AudioManager();
  const input = new InputManager();

  const showEndingCutscene = async () => {
    cutsceneOverlay.classList.remove('hidden');
    memorialFallback.classList.add('hidden');
    cutsceneVideo.currentTime = 0;

    try {
      await cutsceneVideo.play();
    } catch {
      // Fallback to heartwarming memorial tribute card if video asset is not yet placed or blocked
      memorialFallback.classList.remove('hidden');
    }
  };

  const game = new PunchGame(
    canvas,
    input,
    audio,
    (fps, ms) => {
      fpsValue.textContent = `${fps}`;
      frametimeValue.textContent = `${ms.toFixed(1)} ms`;
    },
    showEndingCutscene
  );

  const backend = await game.init();
  rendererHint.textContent = `渲染核心：${backend} 已就緒`;
  backendValue.textContent = backend;

  // Start Game (unlocks iOS Safari AudioContext & Video playback)
  btnStart.addEventListener('click', () => {
    audio.unlock();
    startOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
    game.start();
  });

  // Settings Modal
  btnSettings.addEventListener('click', () => {
    settingsModal.classList.remove('hidden');
    game.setPaused(true);
  });

  btnCloseSettings.addEventListener('click', () => {
    settingsModal.classList.add('hidden');
    game.setPaused(false);
  });

  let highQuality = true;
  btnQuality.addEventListener('click', () => {
    highQuality = !highQuality;
    game.setQuality(highQuality);
    btnQuality.textContent = highQuality ? '高畫質 (2x)' : '省電 (1.25x)';
  });

  btnBgm.addEventListener('click', () => {
    audio.bgmEnabled = !audio.bgmEnabled;
    btnBgm.textContent = audio.bgmEnabled ? '開啟' : '關閉';
  });

  btnSfx.addEventListener('click', () => {
    audio.sfxEnabled = !audio.sfxEnabled;
    btnSfx.textContent = audio.sfxEnabled ? '開啟' : '關閉';
  });

  // Quick Winter Finale trigger for Stage 1 validation
  btnWinterDemo.addEventListener('click', () => {
    game.enterWinterFinale();
  });

  const closeCutsceneAndReplay = () => {
    cutsceneVideo.pause();
    cutsceneOverlay.classList.add('hidden');
    game.resetRun();
    game.setPaused(false);
  };

  btnSkipCutscene.addEventListener('click', () => {
    memorialFallback.classList.remove('hidden');
  });
  btnReplay.addEventListener('click', closeCutsceneAndReplay);
}

bootstrap();
