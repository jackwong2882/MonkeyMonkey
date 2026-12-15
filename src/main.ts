import './style.css';
import { AudioManager } from './game/AudioManager';
import { InputManager } from './game/InputManager';
import { LevelClearStats, PunchGame } from './game/Game';
import { LEVELS, ENDING_COMIC, ComicPanel } from './game/Levels';
import { renderComicSvg } from './game/ComicArt';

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

  const clearModal = document.getElementById('clear-modal')!;
  const clearTitle = document.getElementById('clear-title')!;
  const clearStars = document.getElementById('clear-stars')!;
  const clearKnocks = document.getElementById('clear-knocks')!;
  const clearFruits = document.getElementById('clear-fruits')!;
  const clearCombo = document.getElementById('clear-combo')!;
  const btnNextLevel = document.getElementById('btn-next-level')!;

  const btnWinterDemo = document.getElementById('btn-winter-demo')!;
  const cutsceneOverlay = document.getElementById('cutscene-overlay')!;
  const cutsceneVideo = document.getElementById('cutscene-video') as HTMLVideoElement;
  const videoPlayPrompt = document.getElementById('video-play-prompt')!;
  const btnManualPlayVideo = document.getElementById('btn-manual-play-video')!;
  const memorialFallback = document.getElementById('memorial-fallback')!;
  const btnSkipCutscene = document.getElementById('btn-skip-cutscene')!;
  const btnRewatchComic = document.getElementById('btn-rewatch-comic')!;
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
      input.active = false;
      input.clearState();
      let idx = 0;

      const renderPanel = () => {
        const p = panels[idx];
        comicChapterTag.textContent = chapterTitle;
        comicPanelBox.className = `manga-panel mood-${p.mood}`;
        comicSfx.textContent = p.sfxText ?? '';
        comicArt.innerHTML = renderComicSvg(p.sceneId);
        comicSpeaker.textContent = p.speaker;
        comicCaption.textContent = p.caption;
        comicPageNum.textContent = `${idx + 1} / ${panels.length}`;
        btnComicNext.textContent = idx === panels.length - 1 ? '出發！ ▶' : '下一格 ▶';
      };

      const cleanup = () => {
        btnComicNext.removeEventListener('click', onAdvance);
        comicPanelBox.removeEventListener('click', onAdvance);
        window.removeEventListener('keydown', onKeyAdvance);
      };

      const onAdvance = () => {
        audio.playPageTurn();
        idx++;
        if (idx >= panels.length) {
          cleanup();
          comicOverlay.classList.add('hidden');
          input.clearState();
          input.active = true;
          resolve();
        } else {
          renderPanel();
        }
      };

      const onKeyAdvance = (e: KeyboardEvent) => {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          onAdvance();
        }
      };

      renderPanel();
      comicOverlay.classList.remove('hidden');
      btnComicNext.addEventListener('click', onAdvance);
      comicPanelBox.addEventListener('click', onAdvance);
      window.addEventListener('keydown', onKeyAdvance);
    });
  };

  const showStageClearModal = (stats: LevelClearStats): Promise<void> => {
    return new Promise((resolve) => {
      input.active = false;
      input.clearState();
      clearTitle.textContent = `${LEVELS[stats.levelIndex].shortName} 過關！`;
      clearStars.textContent = '★'.repeat(stats.stars) + '☆'.repeat(3 - stats.stars);
      clearKnocks.textContent = `${stats.knocks}`;
      clearFruits.textContent = `${stats.fruits} / ${stats.totalFruits}`;
      clearCombo.textContent = `${stats.maxCombo}`;
      clearModal.classList.remove('hidden');

      const onNext = () => {
        btnNextLevel.removeEventListener('click', onNext);
        clearModal.classList.add('hidden');
        resolve();
      };
      btnNextLevel.addEventListener('click', onNext);
    });
  };

  const showEndingCutscene = async () => {
    input.active = false;
    input.clearState();
    await playComicSequence('終章：無聲的雪路', ENDING_COMIC);
    input.active = false;

    cutsceneOverlay.classList.remove('hidden');
    videoPlayPrompt.classList.add('hidden');
    memorialFallback.classList.add('hidden');
    cutsceneVideo.currentTime = 0;

    // Check if the ending video file actually exists & loads cleanly
    try {
      const resp = await fetch('./assets/videos/ending_tribute.mp4', { method: 'HEAD' });
      const contentType = resp.headers.get('content-type') || '';
      if (!resp.ok || !contentType.includes('video')) {
        memorialFallback.classList.remove('hidden');
        return;
      }
      await cutsceneVideo.play();
    } catch {
      // If video exists but autoplay blocked (e.g. iOS Low Power Mode), show manual Play prompt;
      // otherwise show warm memorial fallback card.
      if (cutsceneVideo.readyState >= 1) {
        videoPlayPrompt.classList.remove('hidden');
      } else {
        memorialFallback.classList.remove('hidden');
      }
    }
  };

  btnManualPlayVideo.addEventListener('click', async () => {
    videoPlayPrompt.classList.add('hidden');
    try {
      await cutsceneVideo.play();
    } catch {
      memorialFallback.classList.remove('hidden');
    }
  });

  cutsceneVideo.addEventListener('ended', () => {
    memorialFallback.classList.remove('hidden');
  });

  const game = new PunchGame(
    canvas,
    input,
    audio,
    (fps, ms) => {
      fpsValue.textContent = `${fps}`;
      frametimeValue.textContent = `${ms.toFixed(1)} ms`;
    },
    {
      onLevelClear: async (stats) => {
        await showStageClearModal(stats);
        const nextIdx = stats.levelIndex + 1;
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

  // Start Game -> unlock audio/video on user tap -> Level 1 comic -> start!
  btnStart.addEventListener('click', async () => {
    audio.unlock();
    startOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
    await playComicSequence(LEVELS[0].title, LEVELS[0].introComic);
    game.start(0);
  });

  // Settings Modal
  btnSettings.addEventListener('click', () => {
    input.active = false;
    input.clearState();
    settingsModal.classList.remove('hidden');
    game.setPaused(true);
  });

  btnCloseSettings.addEventListener('click', () => {
    settingsModal.classList.add('hidden');
    input.active = true;
    game.setPaused(false);
  });

  // Stage Select Pills inside Settings
  document.querySelectorAll<HTMLButtonElement>('.stage-pill').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.dataset.level ?? 0);
      settingsModal.classList.add('hidden');
      game.setPaused(true);
      await playComicSequence(LEVELS[idx].title, LEVELS[idx].introComic);
      game.start(idx);
    });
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
    game.start(4);
  });

  btnSkipCutscene.addEventListener('click', () => {
    cutsceneVideo.pause();
    videoPlayPrompt.classList.add('hidden');
    memorialFallback.classList.remove('hidden');
  });

  btnRewatchComic.addEventListener('click', async () => {
    cutsceneOverlay.classList.add('hidden');
    await playComicSequence('終章：無聲的雪路', ENDING_COMIC);
    cutsceneOverlay.classList.remove('hidden');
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
