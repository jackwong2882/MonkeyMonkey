# 《衝呀！パンチくん》影音資源指南 (ASSETS_GUIDE)

所有外部資源請置於 `public/assets/` 底下，遊戲以相對路徑（`./assets/...`）載入以相容 GitHub Pages。

## 1. 過場影片 (`public/assets/videos/`)

| 檔名 | 建議秒數 | 觸發時機 | Veo / Kling / ComfyUI 畫面提示詞 |
| :--- | :--- | :--- | :--- |
| `intro_story.mp4` | 6–8 秒 | 首次進入猴山（可選） | Warm cel-shaded Japanese anime style with thick dark-brown outlines, a tiny baby Japanese macaque monkey holding an oversized orange IKEA orangutan plushie toy by the arm on a sunlit zoo monkey mountain, gentle wind, heartwarming |
| `ending_tribute.mp4` | 8–12 秒 | 第 5 關寒冬終章走完最後幾步後 | Soft desaturated winter watercolor anime style, gentle falling snow on a quiet zoo monkey mountain, troop of Japanese macaques bowing respectfully, a zookeeper gently placing an oversized orange orangutan plushie beside the resting baby monkey surrounded by warm yellow flowers, bananas and oranges, emotional tribute |

- **字幕檔與開關**：已內建 `public/assets/videos/ending_tribute_zh_hant.vtt`（WebVTT 繁體中文）。當您將 `ending_tribute.mp4` 放入 `public/assets/videos/` 後，請將 `src/assets/videos/manifest.json` 內的 `"endingVideo"` 設為 `true` 即可啟用有聲影片播放；若尚未放入或手機低電量模式阻擋播放，遊戲會顯示手動播放鈕或紀念插畫結局卡。

## 2. 音效與配樂 (`public/assets/audio/`)

目前遊戲已內建 **多聲部 Web Audio API 程式合成器**（無須外部檔案即可直接遊玩，包含前甩公仔時的可愛猴叫出力聲、連擊昇調「噗！」、吃香蕉／橘子音效、卡石頭聲、大風車結他＋歡呼與冬季鋼琴）。正式版可依需要放入以下檔案至 `public/assets/audio/`：

| 類型 | 建議來源 | 備註 |
| :--- | :--- | :--- |
| `whip_effort.mp3`（前甩＋猴叫出力） | **目前：Web Audio API 合成** / 可換 Freesound CC0 幼猴叫聲 | 每次短按甩公仔都會帶有微幅音高變化 |
| `poof_hit.mp3`（公仔拍臉「噗！」） | **目前：Web Audio API 合成** / 可換卡通氣球彈跳音 | 支援連擊音高遞增（COMBO） |
| `monkey_chatter.mp3`（獼猴群叫聲） | **建議：ElevenLabs Sound Effects / Freesound CC0** | 惡霸猴追逐與散開時使用 |
| `typhoon_rock_bgm.mp3`（大風車熱血結他） | **目前：Web Audio API 合成** / 可換熱血動漫電吉他 Loop + 觀眾歡呼 | 觸發 `#がんばれパンチ` 時切換 |
| `winter_piano.mp3`（冬季靜謐鋼琴） | **目前：Web Audio API 合成** / 可換柔和鋼琴獨奏 | 第 5 關寒冬終章與結局悼念用 |
