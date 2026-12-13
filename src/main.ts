import './style.css';
import { AudioManager } from './game/AudioManager';
import { InputManager } from './game/InputManager';
import { PunchGame } from './game/Game';
import { LEVELS, ENDING_COMIC, ComicPanel } from './game/Levels';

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

  // Comic Storyteller Elements
  const comicOverlay = document.getElementById('comic-overlay')!;
  const comicChapterTag = document.getElementById('comic-chapter-tag')!;
  const comicPanelBox = document.getElementById('comic-panel-box')!;
  const comicSfx = document.getElementById('comic-sfx')!;
  const comicArt = document.getElementById('comic-art')!;
  const comicSpeaker = document.getElementById('comic-speaker')!;
  const comicCaption = document.getElementById('comic-caption')!;
  const comicPageNum = document.getElementById('comic-page-num')!;
  const btnComicNext = document.getElementById('btn-comic-next')!;

  const audio = new AudioManager();
  const input = new InputManager();

  const playComicSequence = (chapterTitle: string, panels: ComicPanel[]): Promise<void> => {
    return new Promise((resolve) => {
      let idx = 0;
      const renderPanel = () => {
        const p = panels[idx];
        comicChapterTag.textContent = chapterTitle;
        comicPanelBox.className = `manga-panel mood-${p.mood}`;
        comicSfx.textContent = p.sfxText ?? '';
        comicArt.textContent = p.artEmoji;
        comicSpeaker.textContent = p.speaker;
        comicCaption.textContent = p.caption;
        comicPageNum.textContent = `${idx + 1} / ${panels.length}`;
        btnComicNext.textContent = idx === panels.length - 1 ? '出發！ ▶' : '下一格 ▶';
      };

      const onAdvance = () => {
        audio.playPageTurn();
        idx++;
        if (idx >= panels.length) {
          btnComicNext.removeEventListener('click', onAdvance);
          comicOverlay.classList.add('hidden');
          resolve();
        } else {
          renderPanel();
        }
      };

      renderPanel();
      comicOverlay.classList.remove('hidden');
      btnComicNext.addEventListener('click', onAdvance);
    });
  };

  const showEndingCutscene = async () => {
    await playComicSequence('終章：無聲的雪路', ENDING_COMIC);
    cutsceneOverlay.classList.remove('hidden');
    memorialFallback.classList.add('hidden');
    cutsceneVideo.currentTime = 0;

    try {
      await cutsceneVideo.play();
    } catch {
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
    {
      onLevelClear: async (clearedLevelIdx) => {
        const nextIdx = clearedLevelIdx + 1;
        if (nextIdx < LEVELS.length) {
          const nextCfg = LEVELS[nextIdx];
          await playComicSequence(nextCfg.title, nextCfg.introComic);
          game.loadLevel(nextIdx);
          game.setPaused(false);
        } else {
          await showEndingCutscene();
        }
      },
      onWinterComplete: showEndingCutscene,
    }
  );

  const backend = await game.init();
  rendererHint.textContent = `渲染核心：${backend} 已就緒`;
  backendValue.textContent = backend;

  // Start Game -> Show Level 1 Comic Storyteller then start Level 1
  btnStart.addEventListener('click', async () => {
    audio.unlock();
    startOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
    await playComicSequence(LEVELS[0].title, LEVELS[0].introComic);
    game.start(0);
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

  // Quick jump to Level 5 (War for the Planet of the Apes Winter Finale)
  btnWinterDemo.addEventListener('click', async () => {
    game.setPaused(true);
    await playComicSequence(LEVELS[4].title, LEVELS[4].introComic);
    game.loadLevel(4);
    game.setPaused(false);
  });

  btnSkipCutscene.addEventListener('click', () => {
    memorialFallback.classList.remove('hidden');
  });

  btnReplay.addEventListener('click', async () => {
    cutsceneVideo.pause();
    cutsceneOverlay.classList.add('hidden');
    await playComicSequence(LEVELS[0].title, LEVELS[0].introComic);
    game.start(0);
  });
}

bootstrap();
