# 怪獸衝衝賽車

給 4 歲以上小朋友玩的直向 3D 賽車遊戲（Android）。全程離線，沒有廣告、登入或課金。
角色、車子、圖示、音樂與音效都是原創，由程式產生；天空、地面、樹木與岩石使用 [Poly Haven](https://polyhaven.com) 的掃描素材（CC0）。

## 玩法

- 車子自動前進。**按住螢幕左半邊／右半邊**轉彎，中間的大按鈕轉滿後可以放絕招
- 撿星星會讓絕招更快準備好，踩到黃色加速板會衝刺
- 岔路走彎道內側是捷徑，外側星星比較多
- **輕鬆**：自動幫忙轉彎，電腦不會攻擊玩家，完全不碰螢幕也能跑完；**普通**：彎道會往外甩，要自己轉彎
- 比賽得到的星星可以解鎖怪獸、車子、車色和輪胎（車子只影響外觀）；跑完一條賽道就會開放下一條，最後一名也有獎勵
- 按首頁的「選手」可以選怪獸；同一隻跑完 3 場、8 場會各長大一次，外觀更華麗

10 條賽道：微風草原、恐龍叢林、貝殼海灣、糖果王國、仙人掌峽谷、海底世界、咕嚕火山、燈籠夜市、極光雪原、星空太空站。

| 怪獸 | 屬性 | 絕招 |
|---|---|---|
| 角角龍 | 龍 | 恐龍大腳步：用力一踩，震到附近的車 |
| 炭炭 | 火 | 熱呼呼衝刺：最快的加速 |
| 泡咚 | 水 | 泡泡護盾：不怕障礙和攻擊 |
| 豆莢莢 | 草 | 滾滾豆子：在後方留下豆子 |
| 轟轟雲 | 電 | 轟隆閃電：讓前面三台變慢 |
| 冰棒棒 | 冰 | 冰涼涼：凍住前面一台 |
| 石墩墩 | 岩 | 變大大：撞開其他車 |
| 轉轉 | 風 | 風車飛飛：從空中飛過去 |
| 月眠眠 | 星 | 星星磁鐵：吸引附近的星星 |

## 安裝

到 [Releases](../../releases/latest) 下載 APK。需要 Android 7 以上。語音使用手機內建的中文語音引擎，沒有時會保持安靜。

## 程式

用 [Godot 4.6.3](https://godotengine.org) 開 `game/` 就能玩（方向鍵轉彎、空白鍵放絕招）。

| 位置 | 內容 |
|---|---|
| `game/scripts/race.gd`、`track.gd` | 比賽規則、電腦對手與賽道幾何（不依賴畫面） |
| `game/scripts/main.gd`、`ui.gd` | 流程、鏡頭、操作與介面 |
| `game/scripts/world.gd`、`racer.gd`、`fx.gd` | 場景、怪獸與車子、特效 |
| `game/scripts/game.gd`、`old_save.gd` | 存檔，以及從 v3 搬移進度 |
| `game/shaders/` | 著色器 |
| `game/assets/` | 由 `tools/bake/` 產生的模型、貼圖、聲音與資料，不要手動修改 |
| `tools/bake/` | 用程式產生素材：`data.js` 怪獸與價格、`models.js` 怪獸、`cars.js` 車子、`themes.js` 賽道裝飾、`audio.js` 音樂、`sfx.py` 音效 |
| `tools/real/` | 下載並精簡 Poly Haven 掃描素材：`fetch.py` 下載、`build.py` 樹木岩石、`surface.py` 天空與表面 |

重新產生素材（需要 Playwright）：先 `node tools/bake/bake.js`，再 `godot --headless --path game -s ../tools/bake/mesh.gd -- 0 1`。

字型：[Chiron GoRound TC](https://github.com/chiron-fonts/chiron-go-round-tc)（SIL OFL，只保留用到的字；新增文字後要重跑 `tools/bake/font.sh`）。產生素材時使用 [Three.js](https://threejs.org) r160（MIT）。

## 測試與發佈

- 規則：`godot --headless --path game -s tests/test.gd -- 0 1`
- 操作流程：`godot --fixed-fps 60 --path game -s tests/flow.gd`
- 截圖：`godot --path game -s tests/shot.gd -- 輸出資料夾 home:meadow race:reef:14`
- 發新版：更新 `game/export_presets.cfg` 的 `version/code`、`version/name` 和 `CHANGELOG.md`，推到 `main` 後會自動測試、簽名並發佈 Release
