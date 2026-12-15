import ch1Img from '../assets/comics/ch1.jpg';
import ch2Img from '../assets/comics/ch2.jpg';
import ch3Img from '../assets/comics/ch3.jpg';
import ch4Img from '../assets/comics/ch4.jpg';
import ch5Img from '../assets/comics/ch5.jpg';
import endingImg from '../assets/comics/ending.jpg';

export type ComicSceneId =
  | 'ch1_intro'
  | 'ch1_whip'
  | 'ch2_rocks'
  | 'ch2_promise'
  | 'ch3_surround'
  | 'ch3_typhoon'
  | 'ch4_boss'
  | 'ch4_charge'
  | 'ch5_winter'
  | 'ch5_hug'
  | 'end_parting'
  | 'end_keeper'
  | 'end_tribute';

interface MangaFrameSpec {
  img: string;
  objectPos: string;
  scale: string;
  filter?: string;
}

const FRAME_SPECS: Record<ComicSceneId, MangaFrameSpec> = {
  ch1_intro: { img: ch1Img, objectPos: '40% 50%', scale: '1.0' },
  ch1_whip: { img: ch2Img, objectPos: '50% 45%', scale: '1.02' },
  ch2_rocks: { img: ch1Img, objectPos: '72% 45%', scale: '1.18' },
  ch2_promise: { img: ch1Img, objectPos: '28% 55%', scale: '1.22' },
  ch3_surround: { img: ch3Img, objectPos: '50% 58%', scale: '1.18' },
  ch3_typhoon: { img: ch3Img, objectPos: '50% 35%', scale: '1.0' },
  ch4_boss: { img: ch4Img, objectPos: '68% 45%', scale: '1.15' },
  ch4_charge: { img: ch4Img, objectPos: '32% 55%', scale: '1.12' },
  ch5_winter: { img: ch5Img, objectPos: '50% 45%', scale: '1.02' },
  ch5_hug: { img: ch5Img, objectPos: '46% 52%', scale: '1.26' },
  end_parting: {
    img: endingImg,
    objectPos: '25% 55%',
    scale: '1.14',
    filter: 'saturate(0.85)',
  },
  end_keeper: { img: endingImg, objectPos: '52% 62%', scale: '1.2' },
  end_tribute: { img: endingImg, objectPos: '54% 55%', scale: '1.0' },
};

export const ENDING_TRIBUTE_IMG = endingImg;

/**
 * Renders an illustrated Japanese manga panel image with dynamic camera crop/zoom.
 */
export function renderComicPanelHtml(sceneId: ComicSceneId): string {
  const spec = FRAME_SPECS[sceneId];
  const filterCss = spec.filter ? `filter:${spec.filter};` : '';
  return `<img class="manga-panel-img" src="${spec.img}" alt="${sceneId}" style="object-position:${spec.objectPos};transform:scale(${spec.scale});${filterCss}" />`;
}
