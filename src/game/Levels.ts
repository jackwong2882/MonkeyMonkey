export interface ComicPanel {
  speaker: string;
  mood: 'warm' | 'funny' | 'tense' | 'sad';
  artEmoji: string;
  caption: string;
  sfxText?: string;
}

export interface LevelConfig {
  id: number;
  title: string;
  subtitle: string;
  length: number;
  runSpeed: number;
  rockCount: number;
  bullyCount: number;
  hasBoss?: boolean;
  isWinter?: boolean;
  skyColor: number;
  groundColor: number;
  introComic: ComicPanel[];
}

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    title: '第 1 關：初入猴山',
    subtitle: '拖著大毛公仔，勇敢邁出第一步！',
    length: 75,
    runSpeed: 6.4,
    rockCount: 5,
    bullyCount: 4,
    skyColor: 0x9bd7ff,
    groundColor: 0xc9b382,
    introComic: [
      {
        speaker: '旁白',
        mood: 'warm',
        artEmoji: '🐒🧡🦧',
        caption: '在市川市動植物園的猴山上，小獼猴 パンチくん 總是緊緊抓著一隻比自己還大的 IKEA 紅毛猩猩毛公仔。',
        sfxText: 'ぎゅっ…',
      },
      {
        speaker: 'パンチくん',
        mood: 'funny',
        artEmoji: '💨🦧✨',
        caption: '只要短按「甩公仔」把猩猩公仔向前甩出去，就能把擋路的調皮大猴拍飛！遇到石頭記得按「跳躍」喔！',
        sfxText: 'ぷっ!!',
      },
    ],
  },
  {
    id: 2,
    title: '第 2 關：亂石坡道',
    subtitle: '小心公仔被石頭卡住！',
    length: 90,
    runSpeed: 6.8,
    rockCount: 8,
    bullyCount: 6,
    skyColor: 0xa8e0ff,
    groundColor: 0xc2aa78,
    introComic: [
      {
        speaker: '惡霸猴們',
        mood: 'tense',
        artEmoji: '🪨😠🐒',
        caption: '「喂！那隻小不點怎麼還拖著破布娃娃不放？大家把石頭滾到路上捉弄牠！」',
        sfxText: 'ガヤガヤ…',
      },
      {
        speaker: 'パンチくん',
        mood: 'warm',
        artEmoji: '🦧💪💦',
        caption: '「嗚…好重，但這是我最重要的朋友，絕對不能放手！」',
      },
    ],
  },
  {
    id: 3,
    title: '第 3 關：猴群包圍',
    subtitle: '長按「攬實」集滿 #がんばれパンチ！',
    length: 105,
    runSpeed: 7.0,
    rockCount: 8,
    bullyCount: 9,
    skyColor: 0xffd6a5,
    groundColor: 0xc49e72,
    introComic: [
      {
        speaker: '旁白',
        mood: 'tense',
        artEmoji: '🐒🐒🫂🦧',
        caption: '黃昏來臨，越來越多的獼猴圍了上來。パンチくん 停下腳步，把臉埋進溫暖的紅毛猩猩胸口。',
        sfxText: 'ドキドキ…',
      },
      {
        speaker: '應援團',
        mood: 'funny',
        artEmoji: '🌪️🔥🦧',
        caption: '「#がんばれパンチ！」長按「攬實」集滿勇氣條，就能發動「猩猩大風車」吹飛全場！',
        sfxText: 'ゴゴゴゴ！',
      },
    ],
  },
  {
    id: 4,
    title: '第 4 關：秋風落葉與猴王',
    subtitle: '用熱血大風車衝破最後防線！',
    length: 120,
    runSpeed: 7.3,
    rockCount: 9,
    bullyCount: 10,
    hasBoss: true,
    skyColor: 0xffb98a,
    groundColor: 0xb8865c,
    introComic: [
      {
        speaker: '大塊頭猴王',
        mood: 'tense',
        artEmoji: '🦍💢🍂',
        caption: '猴群裡體型最大的首領擋在終點前，秋風捲起漫天枯葉！',
        sfxText: 'ドォォン!!',
      },
      {
        speaker: 'パンチくん',
        mood: 'funny',
        artEmoji: '🔥🦧🌪️',
        caption: '「上吧，紅毛猩猩！這一次，我們要一起衝過去！」',
        sfxText: 'うおおお！',
      },
    ],
  },
  {
    id: 5,
    title: '第 5 關：寒冬終章',
    subtitle: 'War for the Planet of the Apes — 最後的靜謐雪途',
    length: 55,
    runSpeed: 2.8,
    rockCount: 0,
    bullyCount: 8,
    isWinter: true,
    skyColor: 0x6c7a89,
    groundColor: 0x9aa5b1,
    introComic: [
      {
        speaker: '旁白',
        mood: 'sad',
        artEmoji: '❄️🌲🐒',
        caption: '嚴冬降臨，猴山被冷冽的銀白風雪覆蓋。パンチくん 的腳步越來越沉重，連奔跑與揮擊的力氣都漸漸消失…',
        sfxText: 'ヒュー…',
      },
      {
        speaker: '旁白',
        mood: 'sad',
        artEmoji: '🫂🦧❄️',
        caption: '現在唯一能做的，只有緊緊「攬實」懷裡的紅毛猩猩公仔。請按住按鍵，陪牠走完最後這段路。',
      },
    ],
  },
];

export const ENDING_COMIC: ComicPanel[] = [
  {
    speaker: '猴群',
    mood: 'sad',
    artEmoji: '❄️🐒🙇‍♂️🐒❄️',
    caption: '風雪中，曾經追趕牠的猴群安靜了下來，一隻隻低頭往兩旁退開，讓出了一條安靜的道路。',
    sfxText: 'シーン…',
  },
  {
    speaker: '飼育員',
    mood: 'sad',
    artEmoji: '🧑‍🌾🧡🦧',
    caption: 'パンチくん 終於走到了終點，安心地閉上眼睛。飼育員紅著眼眶，輕輕把那隻紅毛猩猩毛公仔放回牠身旁。',
  },
  {
    speaker: '市川市動植物園',
    mood: 'warm',
    artEmoji: '🌼🍊🍌🌸',
    caption: '大家擺滿了鮮花、橘子與香蕉。「你已經很努力了，パンチくん。在另一個世界也要繼續抱著公仔快樂奔跑喔。」',
  },
];
