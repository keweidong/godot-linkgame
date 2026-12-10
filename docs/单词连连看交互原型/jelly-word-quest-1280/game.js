(function () {
  "use strict";

  const scriptBaseUrl = new URL(".", document.currentScript?.src || location.href);
  const backgroundMusicUrl = new URL("assets/audio/第一关半音量.mp3", scriptBaseUrl).href;
  const CHALLENGE_TIME = 480;
  const MAX_HINTS = 100;
  const CHALLENGE_COST = 50;
  const INITIAL_LIGHTNING = 1024;
  const encouragementCopies = ["答对啦！", "太棒啦！", "好眼力！", "稳稳拿下！", "被你找到啦！"];

  let currentPage = "L00";
  let currentState = "L00-S01";
  let currentLevel = 1;
  let game = null;
  let toastTimer = null;
  let timerHandle = null;
  let transitionTimer = null;
  let startupTimer = null;
  let tutorialSeen = false;
  let lightning = INITIAL_LIGHTNING;
  let encouragementQueue = [];
  let pendingGameToast = "";
  let activeLayer = null;
  const levelBoards = new Map();

  const levels = [
    { id: 1, name: "果冻苗圃", size: 3, time: 35, turns: [0,0,0], orientation: "horizontal", theme: "果冻花园", words: [["CAT","猫"],["DOG","狗"],["SUN","太阳"]] },
    { id: 2, name: "糖果溪谷", size: 3, time: 40, turns: [0,0,0], orientation: "vertical", theme: "糖果溪谷", words: [["ONE","一"],["TWO","二"],["SIX","六"]] },
    { id: 3, name: "贝壳浅滩", size: 4, time: 45, turns: [1,1,1,1], theme: "海湾寻宝", words: [["SEA","海"],["BAY","海湾"],["MAP","地图"],["GEM","宝石"]] },
    { id: 4, name: "萤火森林", size: 4, time: 50, turns: [1,1,1,1], theme: "森林夜行", words: [["OWL","猫头鹰"],["FOX","狐狸"],["ELK","麋鹿"],["MOTH","飞蛾"]] },
    { id: 5, name: "水果工坊", size: 5, time: 60, turns: [2,2,2,2], theme: "水果果冻", words: [["PEAR","梨"],["PLUM","李子"],["LIME","青柠"],["KIWI","猕猴桃"]] },
    { id: 6, name: "薄荷农场", size: 5, time: 70, turns: [2,2,2,2,2], theme: "田园工坊", words: [["WHEAT","小麦"],["FIELD","田地"],["PLANT","植物"],["HORSE","马"],["SHEEP","绵羊"]] },
    { id: 7, name: "星球码头", size: 6, time: 80, turns: [3,3,3,3,3], theme: "太空码头", words: [["COMET","彗星"],["ROBOT","机器人"],["VENUS","金星"],["EARTH","地球"],["ALIEN","外星人"]] },
    { id: 8, name: "彩虹峡谷", size: 6, time: 90, turns: [3,3,3,3,3,3], theme: "彩虹峡谷", words: [["CLOUD","云"],["LIGHT","光"],["COLOR","颜色"],["PRISM","棱镜"],["MAGIC","魔法"],["SHINE","闪耀"]] },
    { id: 9, name: "暴风观测站", size: 7, time: 105, turns: [2,3,3,2,3,4], theme: "天气观测站", words: [["STORM","暴风雨"],["CLOUD","云"],["RADAR","雷达"],["WINDY","有风的"],["BREEZE","微风"],["THUNDER","雷声"]] },
    { id: 10, name: "王牌秘境", size: 7, time: 120, turns: [1,2,3,3,3,4], theme: "扑克牌秘境", words: [["HEART","红心"],["SPADE","黑桃"],["CLUBS","梅花"],["QUEEN","王后"],["JOKER","小丑"],["DIAMOND","方片"]] }
  ];

  const fixedPaths = {
    1: [[0,1,2],[6,7,8],[3,4,5]],
    2: [[0,3,6],[2,5,8],[1,4,7]],
    3: [[1,0,4],[2,3,7],[8,12,13],[11,15,14]],
    4: [[1,0,4],[2,3,7],[8,12,13],[6,10,14,15]],
    5: [[0,5,6,1],[2,3,8,9],[10,15,16,21],[14,19,18,23]],
    6: [[1,0,5,10,11],[2,3,4,9,8],[13,14,19,24,23],[16,15,20,21,22],[6,7,12,17,18]],
    7: [[0,6,7,1,2],[3,4,10,11,17],[18,24,25,31,32],[23,29,28,34,35],[12,13,19,20,26]],
    8: [[0,6,7,1,2],[3,4,10,11,17],[18,24,25,31,32],[23,29,28,34,35],[12,13,19,20,26],[8,14,15,21,22]],
    9: [[21,28,35,36,43],[0,7,8,1,2],[4,5,12,13,20],[27,34,41,40,47],[31,38,39,46,45,44],[3,10,17,18,25,26,33]],
    10: [[1,0,7,14,21],[2,3,10,17,18],[4,5,12,13,20],[28,35,36,43,44],[34,41,40,47,48],[27,26,33,32,39,46,45]]
  };

  /* ========== Audio Engine ========== */
  const audioEngine = {
    enabled: true,
    interacted: false,
    context: null,
    master: null,
    sfxGain: null,
    bgmElement: null,
    currentTrack: null,
    duckTimer: null,

    ensure() {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      if (!this.context) {
        this.context = new Ctor();
        this.master = this.context.createGain();
        this.sfxGain = this.context.createGain();
        this.master.gain.value = 0.9;
        this.sfxGain.gain.value = 0.72;
        this.sfxGain.connect(this.master);
        this.master.connect(this.context.destination);
      }
      if (!this.bgmElement) {
        this.bgmElement = new Audio(backgroundMusicUrl);
        this.bgmElement.loop = true;
        this.bgmElement.preload = "auto";
        this.bgmElement.volume = 0.6;
      }
      this.interacted = true;
      if (this.context.state === "suspended") this.context.resume().catch(() => {});
      return true;
    },

    tone(frequency, duration, volume, type, destination, delay) {
      if (!this.context || !this.enabled) return;
      const start = this.context.currentTime + (delay || 0);
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(destination || this.sfxGain);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    },

    play(type, step) {
      if (!this.enabled || !this.ensure()) return;
      const offset = Number(step || 0);
      const sounds = {
        click: () => this.tone(520, 0.07, 0.045, "sine"),
        start: () => { this.duck(760, 0.16); this.tone(294, 0.17, 0.2, "sawtooth"); this.tone(440, 0.24, 0.18, "triangle", this.sfxGain, 0.055); this.tone(659, 0.32, 0.16, "triangle", this.sfxGain, 0.12); },
        cell: () => this.tone(390 + Math.min(10, offset) * 28, 0.08, 2, "sine"),
        hint: () => { this.tone(620, 0.12, 0.06, "triangle"); this.tone(780, 0.16, 0.05, "triangle", this.sfxGain, 0.09); },
        correct: () => { this.duck(620, 0.26); [523,659,784,1047].forEach((f, i) => this.tone(f, 0.34, 0.11, "triangle", this.sfxGain, i * 0.05)); },
        wrong: () => { this.tone(330, 0.16, 0.06, "sine"); this.tone(247, 0.22, 0.05, "sine", this.sfxGain, 0.08); },
        fever: () => { this.duck(920, 0.12); [392,523,659,784,1047,1319].forEach((f, i) => this.tone(f, 0.48, 0.1, i < 2 ? "sawtooth" : "triangle", this.sfxGain, i * 0.04)); },
        pause: () => this.tone(280, 0.18, 0.05, "triangle"),
        supply: () => [440,554,659].forEach((f, i) => this.tone(f, 0.24, 0.065, "triangle", this.sfxGain, i * 0.07)),
        unlock: () => [523,659,880].forEach((f, i) => this.tone(f, 0.34, 0.07, "triangle", this.sfxGain, i * 0.09))
      };
      (sounds[type] || sounds.click)();
    },

    duck(duration, volume) {
      if (!this.bgmElement || this.bgmElement.paused) return;
      clearTimeout(this.duckTimer);
      this.bgmElement.volume = Math.max(0, Math.min(1, volume));
      this.duckTimer = setTimeout(() => { if (this.bgmElement && this.enabled) this.bgmElement.volume = 0.6; }, duration || 600);
    },

    startTrack(trackId) {
      if (!this.enabled || !this.interacted || !this.ensure()) return;
      if (this.currentTrack === trackId && !this.bgmElement.paused) return;
      this.currentTrack = trackId;
      this.bgmElement.volume = 0.6;
      this.bgmElement.play().catch(() => {});
    },

    stopTrack() { this.bgmElement?.pause(); this.currentTrack = null; },

    setEnabled(value) {
      this.enabled = Boolean(value);
      if (!this.enabled) {
        this.stopTrack();
        if ("speechSynthesis" in window) try { speechSynthesis.cancel(); } catch (_) {}
      } else { this.ensure(); syncBackgroundMusic(); }
    }
  };

  function syncBackgroundMusic() {
    if (!audioEngine.enabled || !audioEngine.interacted) return;
    if (["P00","P02","P03","P04"].includes(currentPage)) audioEngine.startTrack("bgm");
    else audioEngine.stopTrack();
  }

  /* ========== Board Generation ========== */
  function seeded(seed) {
    let value = seed >>> 0;
    return function () { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
  }

  function shuffled(items, random) { return [...items].sort(() => random() - 0.5); }

  function findPath(size, length, targetTurns, used, random, orientation) {
    const starts = shuffled(Array.from({ length: size * size }, (_, i) => i), random);
    const baseDirs = orientation === "horizontal" ? [[0,1],[0,-1]] : orientation === "vertical" ? [[1,0],[-1,0]] : [[1,0],[-1,0],[0,1],[0,-1]];
    const key = (r, c) => r * size + c;
    function walk(path, lastDir, turns) {
      if (path.length === length) return turns === targetTurns ? path : null;
      const remaining = length - path.length;
      if (turns > targetTurns || turns + remaining < targetTurns) return null;
      const last = path[path.length - 1];
      const row = Math.floor(last / size), col = last % size;
      for (const dir of shuffled(baseDirs, random)) {
        const nr = row + dir[0], nc = col + dir[1];
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        const next = key(nr, nc);
        if (used.has(next) || path.includes(next)) continue;
        const nt = lastDir && (lastDir[0] !== dir[0] || lastDir[1] !== dir[1]) ? turns + 1 : turns;
        const result = walk([...path, next], dir, nt);
        if (result) return result;
      }
      return null;
    }
    for (const start of starts) { if (used.has(start)) continue; const path = walk([start], null, 0); if (path) return path; }
    return null;
  }

  function generateBoard(level) {
    if (levelBoards.has(level.id)) return levelBoards.get(level.id);
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (fixedPaths[level.id]) {
      const random = seeded(level.id * 10000 + 31);
      const letters = Array.from({ length: level.size * level.size }, () => alphabet[Math.floor(random() * alphabet.length)]);
      fixedPaths[level.id].forEach((path, wi) => { [...level.words[wi][0]].forEach((l, li) => { letters[path[li]] = l; }); });
      const fixed = { letters, wordPaths: fixedPaths[level.id].map(p => [...p]) };
      levelBoards.set(level.id, fixed);
      return fixed;
    }
    for (let attempt = 0; attempt < 5000; attempt++) {
      const random = seeded(level.id * 10000 + attempt * 97 + 31);
      const used = new Set();
      const wordPaths = [];
      let failed = false;
      for (let i = 0; i < level.words.length; i++) {
        const path = findPath(level.size, level.words[i][0].length, level.turns[i], used, random, level.orientation);
        if (!path) { failed = true; break; }
        path.forEach(c => used.add(c));
        wordPaths.push(path);
      }
      if (failed) continue;
      const letters = Array.from({ length: level.size * level.size }, () => alphabet[Math.floor(random() * alphabet.length)]);
      level.words.forEach((entry, wi) => { [...entry[0]].forEach((l, li) => { letters[wordPaths[wi][li]] = l; }); });
      const result = { letters, wordPaths };
      levelBoards.set(level.id, result);
      return result;
    }
    const fallback = { letters: Array(level.size * level.size).fill("A"), wordPaths: [] };
    levelBoards.set(level.id, fallback);
    return fallback;
  }

  /* ========== Utilities ========== */
  function levelConfig() { return levels.find(l => l.id === currentLevel) || levels[0]; }

  function formatTime(seconds) {
    const safe = Math.max(0, Math.ceil(Number(seconds) || 0));
    return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
  }

  function lightningIcon() { return `<span class="lightning-icon" aria-hidden="true"></span>`; }

  function energyPill() { return `<div class="energy-pill" aria-label="当前闪电值 ${lightning}">${lightningIcon()}<strong>${lightning}</strong></div>`; }

  function nextEncouragement() {
    if (!encouragementQueue.length) encouragementQueue = shuffled(encouragementCopies, Math.random);
    return encouragementQueue.shift();
  }

  function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2200);
  }

  /* ========== Game State ========== */
  function ensureGame(reset) {
    if (!game || reset) {
      game = {
        stageId: currentLevel, time: CHALLENGE_TIME, hints: MAX_HINTS,
        combo: 0, maxCombo: 0, errors: 0, completedWords: 0,
        foundWords: new Set(), foundCells: new Set(),
        selected: [], dragging: false, moved: false, pointerStart: null,
        lastClicked: null, lastMatchedWordIndex: null,
        lastCorrectPath: [], lastWrongPath: [], lastCorrectWord: "",
        feedbackLocked: false, encouragement: "",
        sound: audioEngine.enabled
      };
    }
  }

  /* ========== Screen Templates ========== */
  function startupLoadingTemplate() {
    const isSuccess = currentState === "L00-S02";
    const isOffline = currentState === "L00-S03";
    const isNetworkError = currentState === "L00-S04";
    const isRetrying = currentState === "L00-S05";
    const progress = isSuccess ? 100 : isRetrying ? 58 : 32;
    const showNetworkModal = isOffline || isNetworkError;
    return `<section class="screen startup-screen ${isSuccess ? "is-success" : ""}" id="l00-startup-loading" data-state-id="${currentState}">
      <div class="startup-clouds" aria-hidden="true"></div>
      <main class="startup-content">
        <h2 class="startup-logo" aria-label="单词连连看"><span>单词</span><span>连连看</span></h2>
        <div class="startup-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><i style="--startup-progress:${progress}%"></i></div>
        <p>${isSuccess ? "准备好啦！" : isRetrying ? "正在重新连接…" : "等等我，马上就好啦…"}</p>
      </main>
      <div class="modal-layer network-layer" id="networkModal" ${showNetworkModal ? "" : "hidden"}><div class="modal-card network-card" role="dialog" aria-modal="true"><h3>${isOffline ? "网络未连接，请检查网络设置" : "网络好像开小差了，请刷新重试"}</h3><div class="modal-actions"><button class="secondary" data-action="cancel-loading">取消</button><button class="network-primary" data-action="${isOffline ? "network-settings" : "retry-loading"}">${isOffline ? "设置网络" : "刷新"}</button></div></div></div>
    </section>`;
  }

  function gameToastTemplate() {
    return pendingGameToast ? `<div class="game-toast" role="status">${lightningIcon()}<span>${pendingGameToast}</span></div>` : "";
  }

  function homeScreenTemplate() {
    return `<section class="screen home-screen" id="p00-game-home" data-state-id="${currentState}">
      <div class="home-sky-decoration home-cloud-one" aria-hidden="true"></div>
      <div class="home-sky-decoration home-cloud-two" aria-hidden="true"></div>
      <div class="home-jelly jelly-one" aria-hidden="true"></div>
      <div class="home-jelly jelly-two" aria-hidden="true"></div>
      <div class="home-jelly jelly-three" aria-hidden="true"></div>
      <main class="home-hero">
        <p class="home-kicker">JELLY WORD QUEST</p>
        <h2 class="art-title" aria-label="单词连连看"><span>单词</span><span>连连看</span></h2>
        <button class="home-start-button" data-action="start-game"><span>开始挑战</span></button>
      </main>
      <div class="home-ground" aria-hidden="true"><span></span><span></span><span></span></div>
    </section>`;
  }

  function gameplayTemplate() {
    const level = levelConfig();
    const board = generateBoard(level);
    const found = game?.foundWords || new Set();
    const time = game?.time ?? CHALLENGE_TIME;
    const stateClass = currentState === "P02-S15" ? "state-fever" : "";
    const themeClass = level.id === 4 ? "theme-night" : level.id === 7 ? "theme-space" : "";
    const lastCorrectPath = game?.lastCorrectPath || [];
    const lastWrongPath = game?.lastWrongPath || [];
    const cells = board.letters.map((letter, index) => {
      const feedbackClass = lastWrongPath.includes(index) ? "is-wrong" : lastCorrectPath.includes(index) ? "is-success-path" : "";
      const isCleared = game?.foundCells?.has(index) && !lastCorrectPath.includes(index);
      const tileColor = `tile-color-${((index * 7 + level.id * 3) % 6) + 1}`;
      return `<button class="letter-cell ${tileColor} ${feedbackClass} ${isCleared ? "is-cleared" : ""}" data-cell="${index}" aria-label="${isCleared ? "已消除空位" : `第 ${Math.floor(index/level.size)+1} 行第 ${index%level.size+1} 列，字母 ${letter}`}" ${isCleared ? "disabled" : ""}>${isCleared ? "" : letter}</button>`;
    }).join("");
    const wordItems = level.words.map((entry, index) => {
      const isFound = found.has(index);
      const isClearing = isFound && game?.lastMatchedWordIndex === index;
      const burst = isClearing ? `<span class="word-burst" aria-hidden="true">${Array.from({ length: 18 }, (_, p) => `<i style="--p:${p}"></i>`).join("")}</span>` : "";
      const card = `<div class="word-item ${isFound ? "is-found" : ""} ${isClearing ? "is-clearing" : ""}"><span><strong>${entry[0].toLowerCase()}</strong><span>${entry[1]}</span></span></div>${burst}`;
      return `<div class="word-slot ${isFound ? "is-complete" : ""}" data-word="${index}">${card}</div>`;
    }).join("");
    const dangerClass = time <= 30 || currentState === "P02-S12" ? "danger" : time <= 60 || currentState === "P02-S11" ? "warning" : "";
    const hintsRemaining = game?.hints ?? MAX_HINTS;
    const totalWords = levels.reduce((s, l) => s + l.words.length, 0);
    const completedTotal = game?.completedWords || 0;
    const progress = Math.round((completedTotal / totalWords) * 100);
    return `<section class="screen gameplay-screen ${themeClass} ${stateClass}" id="p02-gameplay" data-state-id="${currentState}">
      <header class="hud">
        <div class="hud-left"><button class="hud-button back-button" data-action="back-challenge" aria-label="返回"><span aria-hidden="true">←</span></button></div>
        <div class="level-title-center"><div class="challenge-progress-wrap"><div class="challenge-progress" role="progressbar" aria-label="已找到 ${completedTotal} / ${totalWords} 个单词"><span class="challenge-progress-fill" style="width:${progress}%"></span></div><b class="challenge-count">${completedTotal} / ${totalWords}</b></div></div>
        <div class="hud-right"><div class="hud-value timer-value ${dangerClass}" aria-label="剩余时间 ${formatTime(time)}"><strong id="timerValue">${formatTime(time)}</strong></div></div>
      </header>
      <div class="game-workspace">
        <aside class="target-panel"><div class="word-list">${wordItems}</div><button class="hint-button ${hintsRemaining <= 0 ? "is-empty" : ""}" data-action="hint" aria-label="${hintsRemaining > 0 ? `使用提示，剩余 ${hintsRemaining} 次` : "提示次数已用完"}"><span>提示</span><small>${hintsRemaining}</small></button></aside>
        <main class="board-panel"><div class="board-shell"><svg class="selection-path" id="selectionPath" aria-hidden="true"><polyline></polyline></svg><div class="letter-board" style="grid-template-columns:repeat(${level.size},1fr)" role="grid" aria-label="${level.size} 乘 ${level.size} 字母棋盘">${cells}</div></div></main>
      </div>
      ${gameToastTemplate()}
      ${celebrationTemplate()}
      ${modalTemplates()}
    </section>`;
  }

  function celebrationTemplate() {
    const tiers = {
      "P02-S05": [game?.encouragement || "答对啦！", "tier-1"],
      "P02-S13": [game?.encouragement || "太棒啦！", "tier-2"],
      "P02-S14": [game?.encouragement || "稳稳拿下！", "tier-3"],
      "P02-S15": [game?.encouragement || "被你找到啦！", "tier-4"]
    };
    const tier = tiers[currentState];
    const comboCopy = `COMBO ×${Math.max(1, game?.combo || 1)}`;
    const confetti = Array.from({ length: 48 }, (_, i) => `<i style="--i:${i};--x:${(i * 37) % 100}%;--delay:${(i % 8) * 24}ms"></i>`).join("");
    return `<div id="celebrationLayer" class="celebration-layer ${tier ? `is-visible ${tier[1]}` : ""}" aria-hidden="${tier ? "false" : "true"}"><div class="celebration-flash"></div><div class="celebration-rays"></div><div class="celebration-burst"></div><div class="celebration-copy"><strong>${comboCopy}</strong><span>${tier?.[0] || "答对啦！"}</span></div><div class="confetti-field">${confetti}</div></div>`;
  }

  function modalTemplates() {
    const showGuide = activeLayer === "L01";
    const showConfirm = activeLayer === "L03";
    return `<div class="modal-layer" id="guideModal" data-layer="L01" ${showGuide ? "" : "hidden"}><div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="guideTitle"><h3 id="guideTitle">上下左右，连出单词</h3><p>按照目标词的字母顺序连接相邻果冻格，左侧数字表示剩余提示次数。</p><div class="guide-steps"><div class="guide-step"><strong>1</strong>找到首字母</div><div class="guide-step"><strong>2</strong>上下左右连接</div><div class="guide-step"><strong>3</strong>松手完成</div></div><div class="modal-actions"><button class="secondary" data-action="skip-guide">跳过</button><button class="primary" data-action="finish-guide">开始寻找</button></div></div></div>
      <div class="modal-layer" id="exitConfirmModal" data-layer="L03" ${showConfirm ? "" : "hidden"}><div class="modal-card exit-confirm-card" role="dialog" aria-modal="true" aria-labelledby="exitTitle"><h3 id="exitTitle">要退出单词连连看吗？</h3><p>退出再回来，要消耗闪电值哦</p><div class="modal-actions exit-actions"><button class="primary" data-action="cancel-end">继续挑战</button><button class="danger-outline" data-action="confirm-end">退出</button></div></div></div>`;
  }

  function resultTemplate(pageId) {
    if (pageId === "P03") {
      const completed = game?.completedWords || 0;
      const total = levels.reduce((s, l) => s + l.words.length, 0);
      return `<section class="screen result-screen result-failure" id="p03-gameplay-timeout" data-state-id="${currentState}">${energyPill()}<div class="result-card"><div class="result-jelly failure" aria-hidden="true"></div><h2 class="result-art-title failure-title">挑战失败</h2><p>已完成 ${completed} / ${total} 个单词</p><div class="result-actions"><button class="secondary" data-action="back-home">返回首页</button><button class="primary cost-action" data-action="retry-challenge"><span>重新挑战</span><b>${lightningIcon()}${CHALLENGE_COST}</b></button></div></div></section>`;
    }
    const total = levels.reduce((s, l) => s + l.words.length, 0);
    return `<section class="screen result-screen result-success" id="p04-level-result" data-state-id="${currentState}">${energyPill()}<div class="success-rays" aria-hidden="true"></div><div class="result-card"><div class="result-jelly" aria-hidden="true"></div><h2 class="result-art-title success-title">挑战成功</h2><p>全部 ${total} 个单词已完成</p><div class="result-stats"><div class="result-stat"><span>完成单词</span><strong>${total}</strong></div><div class="result-stat"><span>剩余时间</span><strong>${formatTime(game?.time || 0)}</strong></div><div class="result-stat"><span>最高连击</span><strong>×${game?.maxCombo || 0}</strong></div></div><div class="result-actions"><button class="secondary" data-action="back-home">返回首页</button><button class="primary cost-action" data-action="restart-challenge"><span>再来一次</span><b>${lightningIcon()}${CHALLENGE_COST}</b></button></div></div></section>`;
  }

  /* ========== Render & Activate ========== */
  function renderScreen() {
    stopTimer();
    clearTimeout(startupTimer);
    const host = document.getElementById("screenHost");
    if (!host) return;
    if (currentPage === "L00") host.innerHTML = startupLoadingTemplate();
    else if (currentPage === "P00") host.innerHTML = homeScreenTemplate();
    else if (currentPage === "P02") host.innerHTML = gameplayTemplate();
    else if (["P03","P04"].includes(currentPage)) host.innerHTML = resultTemplate(currentPage);
    else {
      currentPage = "P00";
      currentState = "P00-S01";
      activeLayer = null;
      host.innerHTML = homeScreenTemplate();
    }
    bindScreenInteractions();
    if (currentPage === "P02" && !activeLayer) startTimer();
    if (currentPage === "L00") scheduleStartupTransition();
    syncBackgroundMusic();
  }

  function activate(pageId, stateId) {
    const targetState = stateId || defaultStateFor(pageId);
    currentPage = pageId;
    currentState = targetState;
    const stateLayers = { "L01-S01":"L01","L01-S02":"L01","L01-S03":"L01","L01-S04":"L01","L03-S01":"L03","L03-S02":"L03","L03-S03":"L03" };
    activeLayer = stateLayers[targetState] || null;
    if (pageId === "P02") { ensureGame(false); applyStatePreset(targetState); }
    renderScreen();
  }

  function defaultStateFor(pageId) {
    return { L00: "L00-S01", P00: "P00-S01", P02: "P02-S01", P03: "P03-S01", P04: "P04-S01" }[pageId];
  }

  function applyStatePreset(stateId) {
    if (!game) return;
    if (stateId === "P02-S11") game.time = 60;
    if (stateId === "P02-S12") game.time = 30;
    if (stateId === "P02-S10") game.hints = 0;
    if (stateId === "P02-S13") game.combo = Math.max(game.combo, 2);
    if (stateId === "P02-S14") game.combo = Math.max(game.combo, 3);
    if (stateId === "P02-S15") game.combo = Math.max(game.combo, 5);
  }

  function scheduleStartupTransition() {
    if (currentState === "L00-S01") startupTimer = setTimeout(() => activate("L00", "L00-S02"), 1200);
    else if (currentState === "L00-S02") startupTimer = setTimeout(() => activate("P00", "P00-S01"), 380);
    else if (currentState === "L00-S05") startupTimer = setTimeout(() => activate("L00", "L00-S01"), 850);
  }

  /* ========== Challenge Flow ========== */
  function startNewChallenge(showTutorial) {
    clearTimeout(transitionTimer);
    currentLevel = 1;
    ensureGame(true);
    const state = showTutorial && !tutorialSeen ? "L01-S01" : "P02-S01";
    activate("P02", state);
  }

  function startPaidChallenge(showTutorial, insufficientState) {
    if (lightning < CHALLENGE_COST) {
      activate(currentPage, insufficientState);
      showToast("闪电值不足");
      return false;
    }
    lightning -= CHALLENGE_COST;
    pendingGameToast = `已消耗 ${CHALLENGE_COST} 个闪电值`;
    startNewChallenge(showTutorial);
    setTimeout(() => { pendingGameToast = ""; document.querySelector(".game-toast")?.remove(); }, 1700);
    return true;
  }

  function advanceDifficulty() {
    if (!game || currentLevel >= levels.length) return;
    activate("P02", "P02-S24");
    clearTimeout(transitionTimer);
    transitionTimer = setTimeout(() => {
      currentLevel += 1;
      game.stageId = currentLevel;
      game.foundWords = new Set();
      game.foundCells = new Set();
      game.selected = [];
      game.dragging = false;
      game.lastClicked = null;
      game.lastMatchedWordIndex = null;
      game.lastCorrectPath = [];
      game.lastWrongPath = [];
      game.lastCorrectWord = "";
      game.feedbackLocked = false;
      activate("P02", "P02-S01");
    }, 160);
  }

  /* ========== Screen Interactions ========== */
  function bindScreenInteractions() {
    const screen = document.querySelector(".screen");
    if (!screen) return;
    screen.querySelector("[data-action='start-game']")?.addEventListener("click", () => { audioEngine.play("start"); startPaidChallenge(true, "P00-S01"); });
    screen.querySelector("[data-action='hint']")?.addEventListener("click", useHint);
    screen.querySelector("[data-action='back-challenge']")?.addEventListener("click", () => { audioEngine.play("pause"); activate("P02", "L03-S01"); });
    screen.querySelector("[data-action='cancel-end']")?.addEventListener("click", () => activate("P02", "P02-S01"));
    screen.querySelector("[data-action='confirm-end']")?.addEventListener("click", () => { game = null; currentLevel = 1; activate("P00", "P00-S01"); });
    screen.querySelectorAll("[data-action='skip-guide'],[data-action='finish-guide']").forEach(b => b.addEventListener("click", () => { tutorialSeen = true; activate("P02", "P02-S01"); }));
    screen.querySelector("[data-action='retry-challenge']")?.addEventListener("click", () => startPaidChallenge(false, "P03-S01"));
    screen.querySelector("[data-action='restart-challenge']")?.addEventListener("click", () => startPaidChallenge(false, "P04-S01"));
    screen.querySelectorAll("[data-action='back-home']").forEach(b => b.addEventListener("click", () => { game = null; currentLevel = 1; activate("P00", "P00-S01"); }));
    screen.querySelector("[data-action='network-settings']")?.addEventListener("click", () => showToast("请在设备设置中连接网络"));
    screen.querySelector("[data-action='retry-loading']")?.addEventListener("click", () => activate("L00", "L00-S05"));
    screen.querySelector("[data-action='cancel-loading']")?.addEventListener("click", () => activate("P00", "P00-S01"));
    if (currentPage === "P02") {
      bindBoardInteractions();
      if (game?.lastMatchedWordIndex !== null && game?.lastMatchedWordIndex !== undefined) requestAnimationFrame(runCorrectTransfer);
      if (game?.lastWrongPath?.length) requestAnimationFrame(runWrongFeedback);
    }
  }

  /* ========== Board Interactions ========== */
  function bindBoardInteractions() {
    ensureGame(false);
    const board = document.querySelector(".letter-board");
    if (!board) return;
    syncBoardClasses();
    board.addEventListener("pointerdown", event => {
      const cell = event.target.closest("[data-cell]");
      if (!cell || activeLayer || game.feedbackLocked) return;
      const index = Number(cell.dataset.cell);
      game.dragging = true;
      game.moved = false;
      game.pointerStart = index;
      addCell(index);
      board.setPointerCapture?.(event.pointerId);
    });
    board.addEventListener("pointermove", event => {
      if (!game.dragging) return;
      const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest?.("[data-cell]");
      if (!cell || !board.contains(cell)) return;
      const index = Number(cell.dataset.cell);
      if (index !== game.selected[game.selected.length - 1]) { game.moved = true; addCell(index); }
    });
    board.addEventListener("pointerup", event => {
      if (!game.dragging) return;
      const cell = event.target.closest("[data-cell]");
      const index = cell ? Number(cell.dataset.cell) : null;
      game.dragging = false;
      if (game.moved) validateSelection();
      else if (game.lastClicked === index && game.selected.length > 1) validateSelection();
      else game.lastClicked = index;
    });
    board.addEventListener("pointercancel", () => cancelSelection(false));
    board.addEventListener("keydown", handleBoardKeydown);
  }

  function addCell(index) {
    const size = levelConfig().size;
    const sel = game.selected;
    if (game.foundCells.has(index)) return;
    if (!sel.length) { sel.push(index); audioEngine.play("cell", sel.length); syncBoardClasses(); return; }
    const last = sel[sel.length - 1];
    if (index === last) return;
    if (sel.length > 1 && index === sel[sel.length - 2]) { sel.pop(); syncBoardClasses(); return; }
    if (sel.includes(index)) return;
    const lr = Math.floor(last / size), lc = last % size;
    const r = Math.floor(index / size), c = index % size;
    const dist = Math.abs(r - lr) + Math.abs(c - lc);
    if (dist === 1) sel.push(index);
    else if (r === lr || c === lc) {
      const step = r === lr ? (c > lc ? 1 : -1) : (r > lr ? size : -size);
      for (let cursor = last + step; cursor !== index + step; cursor += step) {
        if (sel.includes(cursor)) return;
        sel.push(cursor);
      }
    }
    audioEngine.play("cell", sel.length);
    syncBoardClasses();
  }

  function syncBoardClasses() {
    document.querySelectorAll(".letter-cell").forEach(cell => {
      const index = Number(cell.dataset.cell);
      cell.classList.toggle("is-selected", game.selected.includes(index));
      const isCleared = game.foundCells.has(index) && !game.lastCorrectPath.includes(index);
      cell.classList.toggle("is-cleared", isCleared);
      cell.disabled = isCleared;
    });
    renderSelectionPath();
  }

  function renderSelectionPath() {
    const svg = document.getElementById("selectionPath");
    const shell = svg?.closest(".board-shell");
    const polyline = svg?.querySelector("polyline");
    if (!svg || !shell || !polyline || !game) return;
    const activePath = game.selected.length ? game.selected : game.lastWrongPath.length ? game.lastWrongPath : game.lastCorrectPath;
    const shellRect = shell.getBoundingClientRect();
    const scaleX = shellRect.width ? shell.offsetWidth / shellRect.width : 1;
    const scaleY = shellRect.height ? shell.offsetHeight / shellRect.height : 1;
    svg.setAttribute("viewBox", `0 0 ${shell.offsetWidth} ${shell.offsetHeight}`);
    const points = activePath.map(index => {
      const cell = shell.querySelector(`[data-cell="${index}"]`);
      if (!cell) return null;
      const rect = cell.getBoundingClientRect();
      return `${(rect.left - shellRect.left + rect.width / 2) * scaleX},${(rect.top - shellRect.top + rect.height / 2) * scaleY}`;
    }).filter(Boolean);
    polyline.setAttribute("points", points.join(" "));
    svg.classList.toggle("is-wrong", !game.selected.length && game.lastWrongPath.length > 0);
    svg.classList.toggle("is-correct", !game.selected.length && game.lastCorrectPath.length > 0);
  }

  function handleBoardKeydown(event) {
    if (game.feedbackLocked) return;
    const cell = event.target.closest("[data-cell]");
    if (!cell) return;
    const size = levelConfig().size;
    const index = Number(cell.dataset.cell);
    let next = index;
    if (event.key === "ArrowRight" && index % size < size - 1) next += 1;
    else if (event.key === "ArrowLeft" && index % size > 0) next -= 1;
    else if (event.key === "ArrowDown" && index + size < size * size) next += size;
    else if (event.key === "ArrowUp" && index - size >= 0) next -= size;
    else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (game.lastClicked === index && game.selected.length > 1) validateSelection();
      else { addCell(index); game.lastClicked = index; }
      return;
    } else return;
    event.preventDefault();
    document.querySelector(`[data-cell="${next}"]`)?.focus();
  }

  function samePath(a, b) { return a.length === b.length && a.every((v, i) => v === b[i]); }

  function validateSelection() {
    if (!game.selected.length) return;
    const level = levelConfig();
    const board = generateBoard(level);
    let match = -1;
    for (let i = 0; i < board.wordPaths.length; i++) {
      const path = board.wordPaths[i];
      if (samePath(game.selected, path) || samePath(game.selected, [...path].reverse())) { match = i; break; }
    }
    if (match >= 0 && game.foundWords.has(match)) {
      audioEngine.play("wrong");
      game.lastWrongPath = [...game.selected];
      game.feedbackLocked = true;
      game.combo = 0;
      game.selected = [];
      activate("P02", "P02-S16");
      return;
    }
    if (match >= 0) {
      const selectedPath = [...game.selected];
      game.foundWords.add(match);
      board.wordPaths[match].forEach(c => game.foundCells.add(c));
      game.combo += 1;
      game.maxCombo = Math.max(game.maxCombo, game.combo);
      game.completedWords += 1;
      game.errors = 0;
      const word = level.words[match][0].toLowerCase();
      game.lastMatchedWordIndex = match;
      game.lastCorrectPath = selectedPath;
      game.lastCorrectWord = word;
      game.encouragement = nextEncouragement();
      audioEngine.play(game.combo >= 5 ? "fever" : "correct");
      if (game.sound && audioEngine.enabled && "speechSynthesis" in window) {
        try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(word)); } catch (_) {}
      }
      game.selected = [];
      const nextState = game.combo >= 5 ? "P02-S15" : game.combo >= 3 ? "P02-S14" : game.combo === 2 ? "P02-S13" : "P02-S05";
      activate("P02", nextState);
      if (game.foundWords.size === level.words.length) {
        clearTimeout(transitionTimer);
        transitionTimer = setTimeout(() => {
          if (currentLevel >= levels.length) activate("P04", "P04-S01");
          else advanceDifficulty();
        }, 1000);
      }
    } else {
      audioEngine.play("wrong");
      game.lastWrongPath = [...game.selected];
      game.feedbackLocked = true;
      game.errors += 1;
      game.combo = 0;
      game.selected = [];
      const state = game.errors >= 3 ? "P02-S08" : game.errors === 2 ? "P02-S07" : "P02-S06";
      activate("P02", state);
      showAdaptiveHelp();
    }
  }

  /* ========== Correct Transfer Animation ========== */
  function runCorrectTransfer() {
    const screen = document.querySelector(".gameplay-screen");
    const wordIndex = game?.lastMatchedWordIndex;
    const sourceIndex = game?.lastCorrectPath?.[game.lastCorrectPath.length - 1];
    const source = screen?.querySelector(`[data-cell="${sourceIndex}"]`);
    const target = screen?.querySelector(`.word-slot[data-word="${wordIndex}"]`);
    if (!screen || !source || !target) return;
    const screenRect = screen.getBoundingClientRect();
    const sourceRect = source.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const flight = document.createElement("div");
    flight.className = "word-flight";
    flight.innerHTML = `<span>${game.lastCorrectWord}</span><i></i><i></i><i></i><i></i><i></i><i></i>`;
    flight.style.left = `${sourceRect.left - screenRect.left + sourceRect.width / 2}px`;
    flight.style.top = `${sourceRect.top - screenRect.top + sourceRect.height / 2}px`;
    screen.appendChild(flight);
    const deltaX = targetRect.left - sourceRect.left + targetRect.width / 2 - sourceRect.width / 2;
    const deltaY = targetRect.top - sourceRect.top + targetRect.height / 2 - sourceRect.height / 2;
    flight.animate([
      { transform: "translate(-50%,-50%) scale(.35) rotate(-8deg)", opacity: 0 },
      { offset: .18, transform: "translate(-50%,-50%) scale(1.18) rotate(4deg)", opacity: 1 },
      { offset: .65, transform: `translate(calc(-50% + ${deltaX * .62}px), calc(-50% + ${deltaY * .48 - 70}px)) scale(.92) rotate(-5deg)`, opacity: 1 },
      { transform: `translate(calc(-50% + ${deltaX}px), calc(-50% + ${deltaY}px)) scale(.45) rotate(8deg)`, opacity: .25 }
    ], { duration: 420, easing: "cubic-bezier(.2,.75,.25,1)", fill: "forwards" });
    const correctCells = game.lastCorrectPath.map(i => screen.querySelector(`[data-cell="${i}"]`)).filter(Boolean);
    setTimeout(() => target.classList.add("is-impact"), 280);
    setTimeout(() => {
      target.classList.add("is-complete");
      target.querySelector(".word-item")?.classList.add("is-found");
      correctCells.forEach(c => c.classList.add("is-clearing-out"));
    }, 420);
    setTimeout(() => {
      target.classList.remove("is-impact");
      target.classList.add("is-complete");
      target.querySelector(".word-item")?.classList.remove("is-clearing");
      correctCells.forEach(c => { c.textContent = ""; c.disabled = true; c.className = "letter-cell is-cleared"; c.setAttribute("aria-label", "已消除空位"); });
      flight.remove();
      if (game) { game.lastMatchedWordIndex = null; game.lastCorrectPath = []; game.lastCorrectWord = ""; }
      renderSelectionPath();
    }, 900);
  }

  function runWrongFeedback() {
    setTimeout(() => {
      document.querySelectorAll(".letter-cell.is-wrong").forEach(c => c.classList.remove("is-wrong"));
      if (game) { game.lastWrongPath = []; game.feedbackLocked = false; }
      renderSelectionPath();
    }, 300);
  }

  function showAdaptiveHelp() {
    const board = generateBoard(levelConfig());
    const target = board.wordPaths.find((_, i) => !game.foundWords.has(i));
    if (!target || game.errors < 2) return;
    document.querySelector(`[data-cell="${target[0]}"]`)?.classList.add("is-hint");
    if (game.errors >= 3) document.querySelector(`[data-cell="${target[1]}"]`)?.classList.add("is-hint");
  }

  function cancelSelection(countError) {
    game.selected = [];
    game.dragging = false;
    syncBoardClasses();
    if (countError) game.errors += 1;
  }

  function useHint() {
    ensureGame(false);
    if (game.hints <= 0) {
      audioEngine.play("wrong");
      const button = document.querySelector(".hint-button");
      button?.classList.remove("is-empty-bump");
      void button?.offsetWidth;
      button?.classList.add("is-empty-bump");
      showToast("提示次数用完啦");
      return;
    }
    game.hints -= 1;
    audioEngine.play("hint");
    activate("P02", "P02-S09");
    const board = generateBoard(levelConfig());
    const wordIndex = board.wordPaths.findIndex((_, i) => !game.foundWords.has(i));
    if (wordIndex >= 0) {
      board.wordPaths[wordIndex].forEach(i => document.querySelector(`[data-cell="${i}"]`)?.classList.add("is-hint"));
      const word = levelConfig().words[wordIndex][0].toLowerCase();
      if (game.sound && audioEngine.enabled && "speechSynthesis" in window) {
        try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(word)); } catch (_) {}
      }
    }
  }

  /* ========== Timer ========== */
  function startTimer() {
    if (currentPage !== "P02" || activeLayer) return;
    ensureGame(false);
    stopTimer();
    timerHandle = setInterval(() => {
      game.time = Math.max(0, game.time - 1);
      const timer = document.getElementById("timerValue");
      if (timer) {
        timer.textContent = formatTime(game.time);
        const box = timer.closest(".timer-value");
        if (box) {
          box.classList.toggle("warning", game.time <= 60 && game.time > 30);
          box.classList.toggle("danger", game.time <= 30);
          box.classList.toggle("critical", game.time <= 10);
          if (game.time <= 30) { box.classList.remove("tick-shake"); void box.offsetWidth; box.classList.add("tick-shake"); }
        }
      }
      if (game.time <= 0) { stopTimer(); activate("P03", "P03-S01"); }
    }, 1000);
  }

  function stopTimer() { if (timerHandle) { clearInterval(timerHandle); timerHandle = null; } }

  /* ========== Auto Scale ========== */
  function scaleToFit() {
    // CSS handles viewport sizing via 100vw/100vh — no transform needed
  }

  /* ========== Global Audio Gesture ========== */
  function bindGlobalAudioGestures() {
    document.addEventListener("pointerdown", event => {
      const button = event.target.closest("button");
      if (!button) return;
      audioEngine.ensure();
      syncBackgroundMusic();
      const action = button.dataset.action;
      if (!button.classList.contains("letter-cell") && action !== "start-game") {
        audioEngine.play("click");
      }
    }, { capture: true });
  }

  /* ========== Init ========== */
  function init() {
    scaleToFit();
    window.addEventListener("resize", scaleToFit);
    bindGlobalAudioGestures();
    ensureGame(false);
    activate(currentPage, currentState);
  }

  window.JellyPrototype = {
    levels,
    audio: audioEngine,
    activate,
    startNewChallenge,
    getGame() { return game; },
    getLightning() { return lightning; },
    getCurrentStage() { return currentLevel; },
    getBoard(levelId) {
      const level = levels.find(l => l.id === Number(levelId));
      return level ? generateBoard(level) : null;
    }
  };

  init();
})();
