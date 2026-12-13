# 《衝呀！パンチくん》影音資源指南 (ASSETS_GUIDE)

所有外部資源請置於 `public/assets/` 底下，遊戲以相對路徑（`./assets/...`）載入以相容 GitHub Pages。

## 1. 過場影片 (`public/assets/videos/`)

| 檔名 | 建議秒數 | 觸發時機 | Veo / Kling / ComfyUI 畫面提示詞 |
| :--- | :--- | :--- | :--- |
| `intro_story.mp4` | 6–8 秒 | 首次進入猴山（完整版） | Warm cel-shaded Japanese anime style with thick dark-brown outlines, a tiny baby Japanese macaque monkey holding an oversized orange IKEA orangutan plushie toy by the arm on a sunlit zoo monkey mountain, gentle wind, heartwarming |
| `ending_tribute.mp4` | 8–12 秒 | 冬季終章走完最後幾步 | Soft desaturated winter watercolor anime style, gentle falling snow on a quiet zoo monkey mountain, troop of Japanese macaques bowing respectfully, a zookeeper gently placing an oversized orange orangutan plushie beside the resting baby monkey surrounded by warm yellow flowers, bananas and oranges, emotional tribute |

- **字幕檔**：同目錄可放置 `ending_tribute_zh_hant.vtt`（WebVTT 繁體中文）。若尚未放入 `.mp4` 或手機省電模式阻擋自動播放，遊戲會自動顯示溫暖的紀念圖文卡片作為備援。

## 2. 音效與配樂 (`public/assets/audio/`)

目前 Demo 已內建 **Web Audio API 程式合成音效與 BGM**（無須外部檔案即可直接遊玩）。正式版可將以下高擬真檔案放入 `public/assets/audio/` 替換：

| 類型 | 建議來源 | 備註 |
| :--- | :--- | :--- |
| `poof_hit.mp3`（公仔拍臉「噗！」） | **目前：Web Audio API 合成** / 可換 Freesound CC0 卡通氣球彈跳音 | 建議保留短促 Q 彈的喜感音色 |
| `monkey_chatter.mp3`（獼猴群叫聲） | **建議：ElevenLabs Sound Effects / Freesound CC0** | 惡霸猴追逐與散開時使用 |
| `typhoon_rock_bgm.mp3`（大風車熱血結他） | **目前：Web Audio API 合成** / 可換熱血動漫電吉他 Loop + 觀眾歡呼聲 | 觸發 `#がんばれパンチ` 時切換 |
| `winter_piano.mp3`（冬季靜謐鋼琴） | **目前：Web Audio API 合成** / 可換柔和鋼琴獨奏 | 冬季終章與結局悼念用 |
