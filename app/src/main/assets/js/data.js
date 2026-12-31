// 遊戲資料：怪獸、賽道、車輛外觀。全部為原創設定。
(function (root) {
  'use strict';
  const MONSTERS = [
    { id: 'dino', name: '角角龍', type: '龍', color: '#2fb8ae', dark: '#e0552c', kart: '#ff8a3c', price: 0,
      special: 'stomp', move: '恐龍大腳步', desc: '有三支角的小恐龍，最愛吃葉子和跟人賽跑。' },
    { id: 'ember', name: '炭炭', type: '火', color: '#ff6a3d', dark: '#b2321c', kart: '#ffab1a', price: 0,
      special: 'dash', move: '熱呼呼衝刺', desc: '愛睡覺的小煤炭，一興奮頭上就冒火。' },
    { id: 'bubble', name: '泡咚', type: '水', color: '#35c4e8', dark: '#1273a8', kart: '#ff8fb8', price: 0,
      special: 'shield', move: '泡泡護盾', desc: '戴著果凍帽子，走路會發出咚咚聲。' },
    { id: 'pod', name: '豆莢莢', type: '草', color: '#76cf4a', dark: '#2f7f36', kart: '#ff9142', price: 40,
      special: 'beans', move: '滾滾豆子', desc: '住在豆莢裡，最喜歡曬太陽。' },
    { id: 'storm', name: '轟轟雲', type: '電', color: '#7a6cf0', dark: '#3c2f9c', kart: '#ffe14d', price: 60,
      special: 'zap', move: '轟隆閃電', desc: '一朵小雷雲，打噴嚏就會打雷。' },
    { id: 'pop', name: '冰棒棒', type: '冰', color: '#8fe3f7', dark: '#3a93c4', kart: '#5b7cfa', price: 80,
      special: 'freeze', move: '冰涼涼', desc: '被咬了一口的冰棒，永遠不會融化。' },
    { id: 'boulder', name: '石墩墩', type: '岩', color: '#b79a80', dark: '#6b5342', kart: '#4fc18b', price: 100,
      special: 'giant', move: '變大大', desc: '頭上長蘑菇的石頭，力氣最大。' },
    { id: 'whirl', name: '轉轉', type: '風', color: '#ffe9c4', dark: '#c98f4e', kart: '#28c7b7', price: 120,
      special: 'fly', move: '風車飛飛', desc: '頭上有風車，風一吹就想起飛。' },
    { id: 'moon', name: '月眠眠', type: '星', color: '#ffd95e', dark: '#c18a1c', kart: '#6a4fd0', price: 150,
      special: 'magnet', move: '星星磁鐵', desc: '戴睡帽的小月亮，會吸引星星。' }
  ];

  // pts：直接指定形狀；r：等角度控制點的半徑比例；h：同樣位置的高度
  const TRACKS = [
    { id: 'meadow', name: '微風草原', laps: 3, length: 960, seed: 7,
      r: [1.1, 1.18, 1, .78, .86, 1.12, 1.2, .98, .8, .9, 1.1, 1.02], h: [0, 0, 3, 7, 9, 6, 2, 0, 3, 6, 4, 1],
      forks: 1, cones: 5,
      pal: { skyTop: '#2f8fe8', skyLow: '#d6f3ff', fog: '#c9ecff', ground: '#7ccf4f', ground2: '#4fae45', shoulder: '#a6e065',
        road: '#747d97', curbA: '#ffffff', curbB: '#ff5a5f', sun: '#fff1cf', hemi: '#b8e2ff', hemiG: '#7fb455', water: null } },
    { id: 'jungle', name: '恐龍叢林', laps: 3, length: 1000, seed: 11,
      pts: [[0, -1], [.6, -1.05], [1.15, -.8], [1.3, -.2], [1.05, .35], [.5, .45], [-.02, .36], [-.38, .75], [-.85, 1.12], [-1.35, .85], [-1.4, .15], [-1.15, -.5], [-.6, -.92]], h: [0, 0, 2, 5, 7, 6, 3, 1, 2, 5, 6, 3, 1],
      forks: 1, cones: 5,
      pal: { skyTop: '#2b9bd8', skyLow: '#e6ffd6', fog: '#c4ecc8', ground: '#5fb04a', ground2: '#348a4a', shoulder: '#8cc65a',
        road: '#a08d74', line: 'rgba(255,240,190,.9)', curbA: '#ffe9b0', curbB: '#e0702c', sun: '#fff0b8', hemi: '#c8ffd8', hemiG: '#5f8a48', water: '#2cc4a8' } },
    { id: 'beach', name: '貝殼海灣', laps: 3, length: 1000, seed: 21,
      r: [1.25, 1.1, .8, .9, 1.16, 1.12, .84, .78, 1.05, 1.24, 1.1, 1.04], h: [1, 1, 2, 5, 6, 3, 1, 1, 4, 5, 3, 1],
      forks: 1, cones: 6,
      pal: { skyTop: '#1b86dd', skyLow: '#ffeccb', fog: '#e3f3ee', ground: '#ffe2a0', ground2: '#f3c877', shoulder: '#fff0c4',
        road: '#978a9c', curbA: '#ffffff', curbB: '#1fb5c9', sun: '#fff0c9', hemi: '#c9f1ff', hemiG: '#e0c48c', water: '#1fc3d4' } },
    { id: 'candy', name: '糖果王國', laps: 3, length: 1020, seed: 64,
      pts: [[1.15, .1], [.75, .6], [.28, .98], [-.28, .98], [-.75, .6], [-1.15, .1], [-1.3, -.5], [-.95, -.98], [-.45, -.9], [0, -.64], [.45, -.9], [.95, -.98], [1.3, -.5]], h: [0, 0, 2, 5, 7, 5, 3, 5, 7, 5, 3, 1, 0],
      forks: 1, cones: 6,
      pal: { skyTop: '#6aa8ff', skyLow: '#ffdcef', fog: '#ffd9ea', ground: '#ffc3dc', ground2: '#c4efd6', shoulder: '#ffe3f0',
        road: '#a9683f', line: 'rgba(255,250,240,.95)', curbA: '#ffffff', curbB: '#ff4f7e', sun: '#fff0dc', hemi: '#ffe0f2', hemiG: '#e0a8c4', water: '#ff9ccb' } },
    { id: 'desert', name: '仙人掌峽谷', laps: 3, length: 1080, seed: 77,
      pts: [[-.2, -1.05], [.5, -1.1], [1.1, -.95], [1.3, -.42], [.88, -.05], [.42, .24], [.58, .68], [1.08, .9], [1.2, 1.35], [.65, 1.65], [-.1, 1.6], [-.75, 1.25], [-1.05, .6], [-1.1, -.1], [-.8, -.75]], h: [0, 0, 3, 7, 9, 7, 4, 3, 6, 9, 8, 5, 2, 0, 0],
      forks: 2, cones: 7,
      pal: { skyTop: '#2f8fd0', skyLow: '#ffe3b4', fog: '#f7d9b0', ground: '#f0a862', ground2: '#d9814a', shoulder: '#f7c281',
        road: '#b8754e', line: 'rgba(255,244,220,.9)', curbA: '#fff3d6', curbB: '#2fa3b8', sun: '#ffe2ae', hemi: '#ffe6c4', hemiG: '#c47a4a', water: null } },
    { id: 'reef', name: '海底世界', laps: 3, length: 1040, seed: 88,
      r: [1.08, 1.2, .95, .84, 1.12, 1.2, .92, .84, 1.08, 1.22, 1, .88], h: [0, 1, 4, 8, 7, 3, 1, 4, 8, 6, 2, 0],
      forks: 1, cones: 7,
      pal: { skyTop: '#3fd0e8', skyLow: '#1677b8', fog: '#1f86bd', ground: '#e8d5a0', ground2: '#8fc4b8', shoulder: '#f4e6b8',
        road: '#5f8fae', curbA: '#ffffff', curbB: '#ff7a9c', sun: '#d8fff6', hemi: '#a8f0ff', hemiG: '#4f98a8', water: null } },
    { id: 'volcano', name: '咕嚕火山', laps: 3, length: 1040, seed: 33,
      r: [1.08, .84, .92, 1.22, 1.16, .84, .84, 1.15, 1.2, .92, .84, 1.06], h: [0, 3, 8, 10, 6, 3, 5, 10, 12, 8, 3, 0],
      forks: 2, cones: 8,
      pal: { skyTop: '#3a1f5c', skyLow: '#ff9a5a', fog: '#e88763', ground: '#74506a', ground2: '#4f3654', shoulder: '#96667a',
        road: '#5b4f6e', curbA: '#ffd45c', curbB: '#e8483a', sun: '#ffd0a0', hemi: '#ffb48f', hemiG: '#7c4a63', water: '#ff6a1f' } },
    { id: 'night', name: '燈籠夜市', laps: 3, length: 1080, seed: 95,
      pts: [[0, -1], [.75, -1.02], [1.25, -.8], [1.38, -.2], [1.32, .45], [1.02, .92], [.5, .88], [.15, .5], [-.3, .5], [-.62, .9], [-1.12, .98], [-1.4, .5], [-1.38, -.15], [-1.2, -.75], [-.7, -1]], h: [0, 0, 1, 3, 4, 3, 1, 0, 1, 3, 4, 3, 1, 0, 0],
      forks: 2, cones: 8,
      pal: { skyTop: '#141a58', skyLow: '#8a57b0', fog: '#5a489a', ground: '#7f7cc0', ground2: '#6664a8', shoulder: '#9a92c8',
        road: '#5a5d8e', line: 'rgba(255,214,120,.95)', curbA: '#ffd25c', curbB: '#e8434f', sun: '#b8c4ff', hemi: '#a9a4ff', hemiG: '#8a5a78', water: null } },
    { id: 'snow', name: '極光雪原', laps: 3, length: 1080, seed: 52,
      r: [1.16, 1.2, .9, .76, 1, 1.22, 1.02, .78, .92, 1.2, 1.12, .92], h: [0, 2, 6, 9, 10, 6, 1, 0, 3, 8, 6, 2],
      forks: 2, cones: 9,
      pal: { skyTop: '#141c56', skyLow: '#7fd6e0', fog: '#86bfdc', ground: '#eef7ff', ground2: '#bfdcf5', shoulder: '#ffffff',
        road: '#6f86b0', curbA: '#ffffff', curbB: '#6b5cf0', sun: '#e2ecff', hemi: '#a9d0ff', hemiG: '#a7bbe6', water: '#6cc7ea' } },
    { id: 'space', name: '星空太空站', laps: 3, length: 1140, seed: 120,
      r: [1.2, 1.06, .8, .86, 1.14, 1.22, 1, .78, .9, 1.2, 1.12, .84, .84, 1.08], h: [0, 3, 8, 12, 12, 7, 3, 4, 9, 13, 10, 5, 1, 0],
      forks: 2, cones: 9,
      pal: { skyTop: '#0a0a33', skyLow: '#3b2a86', fog: '#2a2266', ground: '#958bdc', ground2: '#7168b8', shoulder: '#b3aaf0',
        road: '#525ca0', line: 'rgba(110,240,255,.95)', curbA: '#e6ecff', curbB: '#8a5cff', sun: '#e8e4ff', hemi: '#b4b0ff', hemiG: '#6a5cb0', water: null } }
  ];

  // 外觀不同，速度都一樣；color 是原色
  const CARS = [
    { id: 'classic', name: '小賽車', price: 0 },
    { id: 'egg', name: '恐龍蛋車', price: 0 },
    { id: 'truck', name: '大腳車', color: '#8a4fe0', price: 40 },
    { id: 'fire', name: '消防車', color: '#ee3b3b', price: 50 },
    { id: 'digger', name: '挖土機', color: '#ffb41f', price: 50 },
    { id: 'train', name: '嘟嘟火車', color: '#2f7fe0', price: 60 },
    { id: 'cake', name: '草莓蛋糕車', color: '#ff7fa6', price: 60 },
    { id: 'rocket', name: '火箭車', color: '#ff4f4f', price: 80 },
    { id: 'super', name: '閃電跑車', color: '#1fa8e8', price: 100 }
  ];
  const PAINTS = [
    { id: 'own', name: '原色', color: null, price: 0 },
    { id: 'red', name: '草莓紅', color: '#f0414e', price: 15 },
    { id: 'blue', name: '天空藍', color: '#2f8cf5', price: 15 },
    { id: 'green', name: '青蘋果', color: '#4cc552', price: 15 },
    { id: 'pink', name: '泡泡糖', color: '#ff7ec0', price: 25 },
    { id: 'orange', name: '橘子', color: '#ff8a26', price: 15 },
    { id: 'purple', name: '葡萄紫', color: '#8b4fe0', price: 25 },
    { id: 'mint', name: '薄荷', color: '#35cdb4', price: 25 },
    { id: 'white', name: '牛奶白', color: '#f1f1f6', price: 25 },
    { id: 'black', name: '黑夜', color: '#363a52', price: 25 },
    { id: 'gold', name: '黃金', color: '#ffbf1f', price: 60, metal: true },
    { id: 'silver', name: '銀河', color: '#b9c6e0', price: 60, metal: true }
  ];
  const WHEELS = [
    { id: 'plain', name: '圓輪胎', hub: '#ffffff', tire: '#30344a', price: 0 },
    { id: 'dino', name: '腳印輪', hub: '#fff0c9', tire: '#1f8f96', tread: '#ff8a3c', price: 0 },
    { id: 'mud', name: '越野輪', hub: '#ff9b3d', tire: '#4a3f3a', price: 20 },
    { id: 'flower', name: '花花輪', hub: '#ffd23f', tire: '#ff7ec0', price: 20 },
    { id: 'candy', name: '糖果輪', hub: '#ffffff', tire: '#ee4b5e', price: 30 },
    { id: 'star', name: '星光輪', hub: '#ffe14d', tire: '#5b46d6', price: 45 },
    { id: 'rainbow', name: '彩虹輪', hub: '#ffffff', tire: '#3a3560', tread: '#ff7ec0', price: 60 }
  ];
  const PRIZE = [30, 24, 20, 16, 14, 12]; // 最後一名也有獎勵

  const D = { MONSTERS, CARS, TRACKS, PAINTS, WHEELS, PRIZE };
  if (typeof module !== 'undefined') module.exports = D; else root.DATA = D;
})(typeof window !== 'undefined' ? window : globalThis);
