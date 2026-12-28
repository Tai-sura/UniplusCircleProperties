# Uni+ 圓形宇宙｜HKDSE 圓的基本性質互動實驗室

**Uni+ Circle Universe** — 零建置、100% 離線自託管、嚴格等比例（`sx === sy`）嘅 HKDSE 數學《圓的基本性質》（Basic Properties of Circles）互動教學 Web App。

## 核心模組（4 大實驗站 · 11 個子模式）

1. **站 1｜弦與圓心（Chords & Centre）**
   - `perp` 垂徑定理（及「偏離圓心」反例測試）
   - `equal` 等弦等距（雙弦自由調整 / 鎖定等長）
2. **站 2｜圓心角・半圓・同弓（Centre, Semicircle & Same Segment）**
   - `centre` 圓心角兩倍圓周角（支援箭頭型、重疊邊型、**反角 > 180°** 自動識別）
   - `semi` 半圓上的圓周角 90°（明確剔除直徑端點 A、B）
   - `same` 同弓形內的圓周角（跨過弦線自動切換「對角互補 180°」提示）
3. **站 3｜圓內接四邊形 & 四點共圓（Cyclic Quad & Concyclic）**
   - `opp` 對角互補 180°（內置 **🔥 `OABC` 假圓內接拆伏開關**）
   - `ext` 圓內接四邊形外角 = 內對角
   - `concyclic` 四點共圓判別實驗室（拖動第 4 點 `D`，滿足條件即發光浮現外接圓）
4. **站 4｜切線與交錯弓形（Tangents & Alternate Segment）**
   - `rad` 360° 滾動切線 ⊥ 半徑
   - `kite` 切線風箏（`KA = KB`、`∠O + ∠K = 180°`）
   - `alt` 交錯弓形角（左右雙側同色配對＋**割線→切線極限動畫證明**）

## 配套功能

- **3×3 九宮格官方 Reason 總表**：一鍵開啟 9 張等比例微圖卡，顯示考評局中英 Reason，點擊即跳轉對應互動模型。
- **評測套件**：60 秒找角衝榜挑戰（含連擊 Combo、模擬級數 `Lv 3 → 5**` 與錯題跳轉）、16 題 HKDSE 風格 MC、4 題 Paper 1 證明結構長題（含 1M/1A 步驟分與官方 Reason）。
- **雙主題 × 雙語 × 劇院模式**：黑金深色劇院 / Warm Ivory 淺色筆記紙，`zh-HK` / `en` 無縫切換（保留當前拖拉點位），`SessionStateStack` 支援 `Esc` 還原狀態。
- **導演與 QA Hooks**：`window.__sim`、`window.__film`、`window.__ready`。

## 驗證指令

```bash
# Layer 1 — 數學引擎單元與邊界測試
node scripts/test_circle_engine.mjs

# Layer 1 — 雙語對齊、資源清單與零外露回歸
node scripts/verify_content_regression.mjs

# Layer 2 — Chromium & WebKit 跨裝置 Playwright E2E
python3 scripts/verify_circle_e2e.py
```

## 課程三層區分說明

1. **官方課程範圍**：對應香港中學文憑試數學（必修部分）「圓的基本性質」與幾何證明 Reason 表記。所有練習題均為 Uni+ 原創 HKDSE 風格題目，並無虛構歷屆年份或題號。
2. **Uni+ 教學標準**：中英雙語同步術語、常見失分伏位（如 `OABC` 非圓內接四邊形、反角圓心角、未證共圓即引外角）、P1–P8 教學預設。
3. **模型假設**：標準圓半徑預設 `R = 5`（等比例坐標 `sx === sy`），內部全程以 IEEE-754 雙精度運算，僅於顯示層取位。
