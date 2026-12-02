document.addEventListener('DOMContentLoaded', () => {
  /** @type {any} */
  const win = window;
  const GAME_DATA = win.MD_GAME_DATA;
  if (!GAME_DATA) {
    console.error('Brak obiektu window.MD_GAME_DATA — upewnij się, że plik data.js jest załadowany przed game.js.');
    return;
  }

  const SAVE_KEY = 'md_chan_rog_idle_save_v1';
  const MAX_LEVEL = 100;

  /**
   * Pobiera element DOM po ID.
   * @param {string} id
   * @returns {any}
   */
  function getEl(id) {
    return document.getElementById(id);
  }

  // ===================================================================
  // 1. STAN GRY (Z AUTOMATYCZNYM ZAPISEM DO LOCALSTORAGE)
  // ===================================================================
  const state = {
    playerName: 'Dev',
    mdPoints: 0,
    runMdEarned: 0,
    totalMdEarned: 0,
    totalClicks: 0,
    level: 1,
    exp: 0,
    expToNext: 25,
    prestigeStars: 0,
    combo: 0,
    lastClickTime: 0,
    lastRankPosition: GAME_DATA.rivals.length + 1,
    prestigeConfirmPending: false,
    resetConfirmPending: false,
    equippedOutfit: 'rog_default',
  };

  let sfxEnabled = true;
  let rgbEnabled = true;
  let rgbHue = 345;
  /** @type {any} */
  let synth = null;
  /** @type {any} */
  let toastTimer = null;
  /** @type {any} */
  let prestigeResetTimer = null;
  /** @type {any} */
  let saveResetTimer = null;
  /** @type {any} */
  let goldenHideTimer = null;
  let lastBadgeSignature = '';

  /** @type {any[]} */
  const outfits = GAME_DATA.outfits.map((item) => ({ ...item }));
  /** @type {any[]} */
  const gadgets = GAME_DATA.gadgets.map((item) => ({ ...item }));
  /** @type {any[]} */
  const upgrades = GAME_DATA.upgrades.map((item) => ({ ...item }));
  /** @type {any[]} */
  const rivals = GAME_DATA.rivals;
  /** @type {any[]} */
  const levelRanks = GAME_DATA.levelRanks;

  /** @param {string} name */
  function toVocative(name) {
    return GAME_DATA.toVocative(name);
  }

  // ===================================================================
  // 2. OBLICZENIA IDLE CLICKERA I RANKINGU (ZDEFINIOWANE PRZED UŻYCIEM)
  // ===================================================================
  function getPrestigeRequirement() {
    return 10000 * (state.prestigeStars + 1);
  }

  function getCosmeticBonusPct() {
    let bonus = 0;
    for (const o of outfits) {
      if (o.owned) bonus += o.bonusPct;
    }
    for (const g of gadgets) {
      if (g.owned) bonus += g.bonusPct;
    }
    return bonus;
  }

  function getOwnedCosmeticsCount() {
    const ownedOutfits = outfits.filter((o) => o.owned && o.cost > 0).length;
    const ownedGadgets = gadgets.filter((g) => g.owned).length;
    return ownedOutfits + ownedGadgets;
  }

  function getGlobalMultiplier() {
    const levelBonus = 1 + (state.level - 1) * 0.1;
    const prestigeBonus = 1 + state.prestigeStars * 0.25;
    const cosmeticBonus = 1 + getCosmeticBonusPct() / 100;
    return levelBonus * prestigeBonus * cosmeticBonus;
  }

  function getComboMultiplier() {
    return 1 + Math.min(state.combo, 20) * 0.1;
  }

  function getBaseClickPower() {
    let base = 1;
    for (const upg of upgrades) {
      if (upg.type === 'click') {
        base += upg.power * upg.count;
      }
    }
    return base;
  }

  function getClickGain() {
    return Math.max(1, Math.round(getBaseClickPower() * getGlobalMultiplier() * getComboMultiplier()));
  }

  function getIdlePerSec() {
    let baseIdle = 0;
    for (const upg of upgrades) {
      if (upg.type === 'idle') {
        baseIdle += upg.power * upg.count;
      }
    }
    return baseIdle * getGlobalMultiplier();
  }

  /** @param {any} upg */
  function getUpgradeCost(upg) {
    return Math.floor(upg.baseCost * Math.pow(upg.costMult, upg.count));
  }

  /** @param {number} lv */
  function getRankTitleForLevel(lv) {
    let current = levelRanks[0].name;
    for (const r of levelRanks) {
      if (lv >= r.minLv) current = r.name;
    }
    return current;
  }

  /** @param {number} lv */
  function getExpRequirementForLevel(lv) {
    return Math.floor(25 * Math.pow(1.13, lv - 1) + (lv - 1) * 15);
  }

  function getSortedLeaderboard() {
    const entries = rivals.map((r) => ({ ...r, isPlayer: false }));
    entries.push({
      name: state.playerName || 'Dev',
      level: state.level,
      stars: state.prestigeStars,
      score: Math.floor(state.totalMdEarned),
      isPlayer: true,
    });
    entries.sort((a, b) => b.score - a.score);
    return entries;
  }

  function getCurrentRankPosition() {
    const sorted = getSortedLeaderboard();
    const idx = sorted.findIndex((e) => e.isPlayer);
    return idx >= 0 ? idx + 1 : sorted.length;
  }

  // 16 Osiągnięć
  const achievements = [
    { id: 'first_click', title: 'Pierwszy Commit', desc: 'Kliknij MD-chan 1 raz', check: () => state.totalClicks >= 1, unlocked: false },
    { id: 'swintuch', title: 'Ręce na klawiaturze!', desc: 'Kliknij MD-chan 50 razy', check: () => state.totalClicks >= 50, unlocked: false },
    { id: 'click_maniac', title: 'Mechaniczny Przełącznik', desc: 'Kliknij MD-chan 500 razy', check: () => state.totalClicks >= 500, unlocked: false },
    { id: 'combo_king', title: 'Mistrz Combo x20', desc: 'Osiągnij maksymalne Combo x3.0', check: () => state.combo >= 20, unlocked: false },
    { id: 'fashion_rog', title: 'Stylówa ROG', desc: 'Kup dowolny strój lub gadżet', check: () => getOwnedCosmeticsCount() >= 1, unlocked: false },
    { id: 'full_closet', title: 'Ikona Mody Cyber-ROG', desc: 'Odblokuj 8 strojów lub gadżetów', check: () => getOwnedCosmeticsCount() >= 8, unlocked: false },
    { id: 'wardrobe_master', title: 'Kolekcjoner Totalny', desc: 'Odblokuj wszystkie 15 płatnych ubrań i gadżetów', check: () => getOwnedCosmeticsCount() >= 15, unlocked: false },
    { id: 'auto_dev', title: 'Automatyzacja', desc: 'Osiągnij 10 MD/sek', check: () => getIdlePerSec() >= 10, unlocked: false },
    { id: 'idle_tycoon', title: 'Fabryka Pull Requestów', desc: 'Osiągnij 10 000 MD/sek', check: () => getIdlePerSec() >= 10000, unlocked: false },
    { id: 'lv5', title: 'Awans na Juniora', desc: 'Osiągnij Poziom 5', check: () => state.level >= 5, unlocked: false },
    { id: 'lv25', title: 'Legenda GitHuba', desc: 'Osiągnij Poziom 25', check: () => state.level >= 25, unlocked: false },
    { id: 'lv50', title: 'Inżynier Overclockingu', desc: 'Osiągnij Poziom 50', check: () => state.level >= 50, unlocked: false },
    { id: 'lv100', title: 'Overlord Lv. 100', desc: 'Osiągnij maksymalny Poziom 100!', check: () => state.level >= 100, unlocked: false },
    { id: 'over9000', title: "It's Over 9000!", desc: 'Zdobądź 9 001 łącznych MD', check: () => state.totalMdEarned >= 9001, unlocked: false },
    { id: 'prestige1', title: 'git push --force', desc: 'Zrób swój pierwszy Prestiż', check: () => state.prestigeStars >= 1, unlocked: false },
    { id: 'top1', title: 'Król GitHuba (#1)', desc: 'Zdobądź 1. miejsce w rankingu devów!', check: () => getCurrentRankPosition() === 1, unlocked: false },
  ];

  // ===================================================================
  // 3. REFERENCJE DOM
  // ===================================================================
  const onboardingModal = getEl('nick-onboarding-modal');
  const onboardingForm = getEl('nick-onboarding-form');
  const onboardingInput = getEl('onboarding-nick-input');
  const onboardingError = getEl('onboarding-error');

  const rgbToggleBtn = getEl('rgb-toggle-btn');
  const rgbDot = getEl('rgb-dot');
  const rgbStatusText = getEl('rgb-status-text');
  const sfxToggleBtn = getEl('sfx-toggle-btn');
  const sfxIcon = getEl('sfx-icon');
  const sfxStatusText = getEl('sfx-status-text');
  const resetSaveBtn = getEl('reset-save-btn');

  const statMdPoints = getEl('stat-md-points');
  const statClickPower = getEl('stat-click-power');
  const statMdPerSec = getEl('stat-md-per-sec');
  const statGlobalMult = getEl('stat-global-mult');
  const statLevel = getEl('stat-level');
  const statTitleShort = getEl('stat-title-short');
  const statRankPos = getEl('stat-rank-pos');
  const statRankTotal = getEl('stat-rank-total');
  const statRankNext = getEl('stat-rank-next');
  const statPrestigeStars = getEl('stat-prestige-stars');
  const statPrestigeBonus = getEl('stat-prestige-bonus');
  const prestigeBtn = getEl('prestige-btn');

  const comboBadge = getEl('combo-badge');
  const mascotSpeech = getEl('mascot-speech');
  const goldenEventBtn = getEl('golden-event-btn');
  const particlesLayer = getEl('particles-layer');
  const mascotSvgBtn = getEl('mascot-svg-btn');
  const rankNameEl = getEl('rank-name');
  const expTextEl = getEl('exp-text');
  const expBarEl = getEl('exp-bar');
  const headpatBtn = getEl('headpat-btn');
  const btnClickGain = getEl('btn-click-gain');

  const totalMdTextEl = getEl('total-md-text');
  const totalClicksTextEl = getEl('total-clicks-text');

  const upgradesListEl = getEl('upgrades-list');
  const outfitsListEl = getEl('outfits-list');
  const gadgetsListEl = getEl('gadgets-list');
  const wardrobeBonusBadge = getEl('wardrobe-bonus-badge');
  const leaderboardBodyEl = getEl('leaderboard-body');
  const playerNickInput = getEl('player-nick-input');
  const achievementsGridEl = getEl('achievements-grid');
  const achievementsCountEl = getEl('achievements-count');

  const badgeColorSelect = getEl('badge-color');
  const badgePreviewImg = getEl('badge-preview-img');
  const badgeMarkdownCode = getEl('badge-markdown-code');
  const copyBadgeBtn = getEl('copy-badge-btn');

  const toastEl = getEl('toast');
  const toastMsgEl = getEl('toast-msg');

  // ===================================================================
  // 4. NARZĘDZIA POMOCNICZE (Formatowanie, Toast, Schowek, Dźwięki, RGB)
  // ===================================================================
  /** @param {number} num */
  function formatNum(num) {
    if (!isFinite(num)) return '0';
    if (num < 1000) return Math.floor(num).toLocaleString('pl-PL');
    const units = ['k', 'M', 'B', 'T', 'Qa'];
    let val = num;
    let idx = -1;
    while (val >= 1000 && idx < units.length - 1) {
      val /= 1000;
      idx += 1;
    }
    return `${val.toFixed(val >= 100 ? 1 : 2)}${units[idx]}`;
  }

  /** @param {string} message */
  function showToast(message) {
    toastMsgEl.textContent = message;
    toastEl.classList.remove('opacity-0', 'translate-y-3', 'pointer-events-none');
    toastEl.classList.add('opacity-100', 'translate-y-0');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('opacity-100', 'translate-y-0');
      toastEl.classList.add('opacity-0', 'translate-y-3', 'pointer-events-none');
    }, 2600);
  }

  /** @param {string} text */
  function copyToClipboard(text) {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(temp);
    return ok;
  }

  /**
   * Odtwarza krótką sekwencję nut na syntezatorze Tone.js (jeśli dostępny).
   * @param {string[]} notes
   * @param {string} [duration]
   */
  async function playSynthNote(notes, duration) {
    const noteDuration = duration || '32n';
    const ToneLib = win.Tone;
    if (!sfxEnabled || !ToneLib) return;
    try {
      if (ToneLib.context && ToneLib.context.state !== 'running') {
        await ToneLib.start();
      }
      if (!synth) {
        synth = new ToneLib.PolySynth(ToneLib.Synth, {
          oscillator: { type: 'triangle' },
          envelope: { attack: 0.005, decay: 0.09, sustain: 0.04, release: 0.12 },
          volume: -14,
        }).toDestination();
      }
      const now = ToneLib.now();
      notes.forEach((note, idx) => {
        synth.triggerAttackRelease(note, noteDuration, now + idx * 0.045);
      });
    } catch (e) {
      // Ignoruj ewentualne blokady audio przeglądarki
    }
  }

  /**
   * @param {string} eyes
   * @param {string} mouth
   */
  function setExpression(eyes, mouth) {
    /** @type {Record<string, any>} */
    const eyeMap = {
      normal: document.getElementById('eyes-normal'),
      happy: document.getElementById('eyes-happy'),
      wink: document.getElementById('eyes-wink'),
    };
    Object.keys(eyeMap).forEach((key) => {
      const el = eyeMap[key];
      if (el) el.classList.toggle('hidden', key !== eyes);
    });

    /** @type {Record<string, any>} */
    const mouthMap = {
      idle: document.getElementById('mouth-idle'),
      happy: document.getElementById('mouth-happy'),
      tease: document.getElementById('mouth-tease'),
    };
    Object.keys(mouthMap).forEach((key) => {
      const el = mouthMap[key];
      if (el) el.classList.toggle('hidden', key !== mouth);
    });

    const fxHappy = document.getElementById('fx-happy');
    if (fxHappy) {
      fxHappy.classList.toggle('hidden', eyes !== 'happy');
    }
  }

  /**
   * @param {string} label
   * @param {boolean} [isCrit]
   */
  function spawnParticle(label, isCrit) {
    const crit = Boolean(isCrit);
    const el = document.createElement('span');
    el.textContent = label;
    const leftPct = 22 + Math.random() * 56;
    const topPct = 34 + Math.random() * 32;
    el.style.left = `${leftPct}%`;
    el.style.top = `${topPct}%`;
    el.className = crit
      ? 'absolute font-mono text-sm font-extrabold text-amber-300 drop-shadow animate-popHeart select-none'
      : 'absolute font-mono text-xs font-bold text-rogPink drop-shadow animate-popHeart select-none';
    particlesLayer.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 920);
  }

  // ===================================================================
  // 5. SYSTEM ZAPISU STANU (LOCALSTORAGE + ZAROBEK OFFLINE)
  // ===================================================================
  function saveGameState() {
    try {
      const payload = {
        state: {
          playerName: state.playerName,
          mdPoints: state.mdPoints,
          runMdEarned: state.runMdEarned,
          totalMdEarned: state.totalMdEarned,
          totalClicks: state.totalClicks,
          level: state.level,
          exp: state.exp,
          expToNext: state.expToNext,
          prestigeStars: state.prestigeStars,
          lastRankPosition: state.lastRankPosition,
          equippedOutfit: state.equippedOutfit,
        },
        settings: {
          sfxEnabled,
          rgbEnabled,
        },
        upgrades: upgrades.map((u) => ({ id: u.id, count: u.count })),
        outfits: outfits.map((o) => ({ id: o.id, owned: o.owned })),
        gadgets: gadgets.map((g) => ({ id: g.id, owned: g.owned, equipped: g.equipped })),
        achievements: achievements.map((a) => ({ id: a.id, unlocked: a.unlocked })),
        lastSavedAt: Date.now(),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch (e) {
      // Ignoruj ograniczenia localStorage w trybie prywatnym
    }
  }

  function loadGameState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (!saved || !saved.state) return false;

      Object.assign(state, saved.state);
      if (typeof saved.state.runMdEarned !== 'number') {
        state.runMdEarned = state.mdPoints;
      }
      if (state.level > MAX_LEVEL) {
        state.level = MAX_LEVEL;
      }
      if (saved.settings) {
        sfxEnabled = saved.settings.sfxEnabled !== false;
        rgbEnabled = saved.settings.rgbEnabled !== false;
      }

      if (Array.isArray(saved.upgrades)) {
        saved.upgrades.forEach((su) => {
          const target = upgrades.find((u) => u.id === su.id);
          if (target && typeof su.count === 'number') target.count = su.count;
        });
      }

      if (Array.isArray(saved.outfits)) {
        saved.outfits.forEach((so) => {
          const target = outfits.find((o) => o.id === so.id);
          if (target) target.owned = Boolean(so.owned) || target.cost === 0;
        });
      }

      if (Array.isArray(saved.gadgets)) {
        saved.gadgets.forEach((sg) => {
          const target = gadgets.find((g) => g.id === sg.id);
          if (target) {
            target.owned = Boolean(sg.owned);
            target.equipped = Boolean(sg.equipped);
          }
        });
      }

      if (Array.isArray(saved.achievements)) {
        saved.achievements.forEach((sa) => {
          const target = achievements.find((a) => a.id === sa.id);
          if (target) target.unlocked = Boolean(sa.unlocked);
        });
      }

      if (typeof saved.lastSavedAt === 'number') {
        const elapsedSec = Math.min((Date.now() - saved.lastSavedAt) / 1000, 8 * 3600);
        const idleRate = getIdlePerSec();
        if (elapsedSec >= 10 && idleRate > 0) {
          const offlineGain = Math.floor(idleRate * elapsedSec * 0.5);
          if (offlineGain > 0) {
            state.mdPoints += offlineGain;
            state.runMdEarned += offlineGain;
            state.totalMdEarned += offlineGain;
            setTimeout(() => {
              showToast(`Witaj z powrotem! MD-chan zarobiła offline +${formatNum(offlineGain)} MD! 💤`);
            }, 400);
          }
        }
      }

      return true;
    } catch (e) {
      return false;
    }
  }

  resetSaveBtn.addEventListener('click', () => {
    if (!state.resetConfirmPending) {
      state.resetConfirmPending = true;
      resetSaveBtn.textContent = 'Na pewno? Kliknij 2. raz';
      resetSaveBtn.classList.add('border-rose-500', 'text-rose-400');
      clearTimeout(saveResetTimer);
      saveResetTimer = setTimeout(() => {
        state.resetConfirmPending = false;
        resetSaveBtn.textContent = 'Reset zapisu';
        resetSaveBtn.classList.remove('border-rose-500', 'text-rose-400');
      }, 3200);
      return;
    }

    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (e) {
      // Ignoruj
    }
    window.location.reload();
  });

  sfxToggleBtn.addEventListener('click', () => {
    sfxEnabled = !sfxEnabled;
    sfxToggleBtn.setAttribute('aria-pressed', String(sfxEnabled));
    sfxIcon.textContent = sfxEnabled ? '🔊' : '🔇';
    sfxStatusText.textContent = sfxEnabled ? 'ON' : 'OFF';
    sfxStatusText.className = sfxEnabled ? 'text-emerald-400' : 'text-ghMuted';
    if (sfxEnabled) playSynthNote(['C5', 'G5'], '32n');
  });

  const headbandLed = document.getElementById('headband-led');
  const earcupLedL = document.getElementById('earcup-led-l');
  const earcupLedR = document.getElementById('earcup-led-r');
  const rogEyeLogo = document.getElementById('rog-eye-logo');
  const rgbBar1 = document.getElementById('rgb-bar-1');
  const rgbBar2 = document.getElementById('rgb-bar-2');
  const rgbBar3 = document.getElementById('rgb-bar-3');

  function applyStaticRogColors() {
    const crimson = '#ff003c';
    if (headbandLed) headbandLed.setAttribute('stroke', crimson);
    if (earcupLedL) earcupLedL.setAttribute('stroke', crimson);
    if (earcupLedR) earcupLedR.setAttribute('stroke', crimson);
    if (rogEyeLogo) rogEyeLogo.setAttribute('fill', crimson);
    if (rgbBar1) rgbBar1.setAttribute('fill', crimson);
    if (rgbBar2) rgbBar2.setAttribute('fill', '#a855f7');
    if (rgbBar3) rgbBar3.setAttribute('fill', '#06b6d4');
    rgbDot.style.backgroundColor = crimson;
  }

  rgbToggleBtn.addEventListener('click', () => {
    rgbEnabled = !rgbEnabled;
    rgbToggleBtn.setAttribute('aria-pressed', String(rgbEnabled));
    rgbStatusText.textContent = rgbEnabled ? 'ON' : 'OFF';
    rgbStatusText.className = rgbEnabled ? 'text-rogRed' : 'text-ghMuted';
    if (!rgbEnabled) applyStaticRogColors();
  });

  setInterval(() => {
    if (!rgbEnabled) return;
    rgbHue = (rgbHue + 4) % 360;
    const c1 = `hsl(${rgbHue}, 95%, 56%)`;
    const c2 = `hsl(${(rgbHue + 60) % 360}, 95%, 56%)`;
    const c3 = `hsl(${(rgbHue + 120) % 360}, 95%, 56%)`;
    if (headbandLed) headbandLed.setAttribute('stroke', c1);
    if (earcupLedL) earcupLedL.setAttribute('stroke', c1);
    if (earcupLedR) earcupLedR.setAttribute('stroke', c2);
    if (rogEyeLogo) rogEyeLogo.setAttribute('fill', c1);
    if (rgbBar1) rgbBar1.setAttribute('fill', c1);
    if (rgbBar2) rgbBar2.setAttribute('fill', c2);
    if (rgbBar3) rgbBar3.setAttribute('fill', c3);
    rgbDot.style.backgroundColor = c1;
  }, 65);

  // ===================================================================
  // 6. DOŚWIADCZENIE I OSIĄGNIĘCIA
  // ===================================================================
  /** @param {number} baseAmount */
  function addExp(baseAmount) {
    if (state.level >= MAX_LEVEL) {
      state.level = MAX_LEVEL;
      state.exp = state.expToNext;
      return;
    }

    const multScale = 1 + (Math.log(Math.max(1, getGlobalMultiplier())) / Math.LN10) * 1.4;
    state.exp += baseAmount * multScale;
    let leveledUp = false;

    while (state.exp >= state.expToNext && state.level < MAX_LEVEL) {
      state.exp -= state.expToNext;
      state.level += 1;
      state.expToNext = getExpRequirementForLevel(state.level);
      leveledUp = true;
    }

    if (state.level >= MAX_LEVEL) {
      state.level = MAX_LEVEL;
      state.exp = state.expToNext;
    }

    if (leveledUp) {
      playSynthNote(['C5', 'E5', 'G5', 'C6'], '16n');
      showToast(
        state.level === MAX_LEVEL
          ? 'MAKSYMALNY POZIOM! Osiągnięto Lv. 100! 👑'
          : `AWANS! Osiągnięto Poziom ${state.level}! 🎉`
      );
    }
  }

  function renderAchievements() {
    const unlockedCount = achievements.filter((a) => a.unlocked).length;
    achievementsCountEl.textContent = `${unlockedCount}/${achievements.length}`;

    achievementsGridEl.innerHTML = achievements
      .map(
        (ach) => `
        <div class="p-2.5 rounded-xl border ${
          ach.unlocked
            ? 'border-amber-500/50 bg-amber-500/10 text-ghText'
            : 'border-ghBorder/60 bg-ghBg/40 text-ghMuted opacity-55'
        }">
          <div class="flex items-center justify-between gap-1 font-mono text-xs font-bold">
            <span class="truncate">${ach.unlocked ? '🏆' : '🔒'} ${ach.title}</span>
          </div>
          <p class="text-[11px] mt-0.5 leading-snug">${ach.desc}</p>
        </div>
      `
      )
      .join('');
  }

  function checkAchievements() {
    let newlyUnlocked = false;
    for (const ach of achievements) {
      if (!ach.unlocked && ach.check()) {
        ach.unlocked = true;
        newlyUnlocked = true;
        showToast(`Osiągnięcie: ${ach.title}! 🏆`);
      }
    }
    if (newlyUnlocked) {
      playSynthNote(['E5', 'G5', 'B5'], '16n');
      renderAchievements();
    }
  }

  // ===================================================================
  // 7. SKLEP ULEPSZEŃ, GARDEROBA, RANKING I ODZNAKA
  // ===================================================================
  function renderUpgrades() {
    upgrades.forEach((upg) => {
      const cost = getUpgradeCost(upg);
      const canAfford = state.mdPoints >= cost;

      let card = getEl(`upg-card-${upg.id}`);
      if (!card) {
        card = document.createElement('button');
        card.id = `upg-card-${upg.id}`;
        card.type = 'button';
        card.innerHTML = `
          <div class="flex items-start justify-between gap-2 w-full">
            <div class="min-w-0">
              <p class="font-bold text-xs sm:text-sm text-ghText truncate">${upg.icon} ${upg.name}</p>
              <p class="text-[11px] text-ghMuted mt-0.5">${upg.desc}</p>
            </div>
            <span data-upg-count class="font-mono text-xs font-bold px-2 py-0.5 rounded bg-ghPanel border border-ghBorder text-ghAccent shrink-0">
              x0
            </span>
          </div>
          <div class="flex items-center justify-between w-full pt-2 border-t border-ghBorder/50 font-mono text-xs">
            <span class="text-ghMuted">Koszt:</span>
            <span data-upg-cost>0 MD</span>
          </div>
        `;

        card.addEventListener('click', () => {
          const currentCost = getUpgradeCost(upg);
          if (state.mdPoints < currentCost) return;
          state.mdPoints -= currentCost;
          upg.count += 1;
          playSynthNote(['D5', 'A5'], '32n');
          checkAchievements();
          renderAll();
        });

        upgradesListEl.appendChild(card);
      }

      card.disabled = !canAfford;
      card.className = canAfford
        ? 'p-3.5 rounded-xl border border-ghBorder hover:border-rogRed bg-ghBg/90 hover:bg-ghPanel text-left transition-all cursor-pointer flex flex-col justify-between gap-2 shadow-sm'
        : 'p-3.5 rounded-xl border border-ghBorder/50 bg-ghBg/40 text-left opacity-55 cursor-not-allowed flex flex-col justify-between gap-2';

      const countEl = card.querySelector('[data-upg-count]');
      const costEl = card.querySelector('[data-upg-cost]');
      if (countEl) countEl.textContent = `x${upg.count}`;
      if (costEl) {
        costEl.textContent = `${formatNum(cost)} MD`;
        costEl.className = canAfford ? 'text-emerald-400 font-bold' : 'text-rose-400';
      }
    });
  }

  function updateMascotAppearance() {
    outfits.forEach((o) => {
      const el = document.getElementById(`outfit-${o.id}`);
      if (el) {
        el.classList.toggle('hidden', state.equippedOutfit !== o.id);
      }
    });

    gadgets.forEach((g) => {
      const el = document.getElementById(`gadget-${g.id}`);
      if (el) {
        el.classList.toggle('hidden', !g.equipped);
      }
    });

    wardrobeBonusBadge.textContent = `Bonus stylu: +${getCosmeticBonusPct()}%`;
  }

  function renderWardrobe() {
    outfits.forEach((outfit) => {
      const isEquipped = state.equippedOutfit === outfit.id;
      const canAfford = state.mdPoints >= outfit.cost;

      let btn = getEl(`outfit-btn-${outfit.id}`);
      if (!btn) {
        btn = document.createElement('button');
        btn.id = `outfit-btn-${outfit.id}`;
        btn.type = 'button';
        btn.innerHTML = `
          <div class="flex items-center justify-between gap-2 w-full">
            <span class="font-bold text-xs text-ghText truncate">${outfit.icon} ${outfit.name}</span>
            <span data-outfit-bonus class="font-mono text-[10px] text-rogPink shrink-0"></span>
          </div>
          <div class="flex items-center justify-between w-full pt-1.5 border-t border-ghBorder/50 font-mono text-[11px]">
            <span class="text-ghMuted">Status:</span>
            <span data-outfit-status></span>
          </div>
        `;

        btn.addEventListener('click', () => {
          if (!outfit.owned) {
            if (state.mdPoints < outfit.cost) return;
            state.mdPoints -= outfit.cost;
            outfit.owned = true;
            state.equippedOutfit = outfit.id;
            playSynthNote(['C5', 'E5', 'A5'], '16n');
            showToast(`Kupiono i założono: ${outfit.name}! 👗`);
            mascotSpeech.textContent = `Jak wyglądam w tym stroju, ${toVocative(state.playerName)}? ✨`;
            setExpression('happy', 'happy');
          } else {
            state.equippedOutfit = outfit.id;
            playSynthNote(['G5'], '32n');
            showToast(`Założono: ${outfit.name}`);
          }
          updateMascotAppearance();
          checkAchievements();
          saveGameState();
          renderAll();
        });

        outfitsListEl.appendChild(btn);
      }

      btn.disabled = !outfit.owned && !canAfford;
      if (isEquipped) {
        btn.className =
          'p-3 rounded-xl border border-rogPink bg-rogPink/15 text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5';
      } else if (outfit.owned) {
        btn.className =
          'p-3 rounded-xl border border-ghBorder hover:border-rogPink/70 bg-ghBg/80 hover:bg-ghPanel text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5';
      } else if (canAfford) {
        btn.className =
          'p-3 rounded-xl border border-ghBorder hover:border-emerald-400 bg-ghBg/90 hover:bg-ghPanel text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5';
      } else {
        btn.className =
          'p-3 rounded-xl border border-ghBorder/50 bg-ghBg/40 text-left opacity-55 cursor-not-allowed flex flex-col justify-between gap-1.5';
      }

      const bonusEl = btn.querySelector('[data-outfit-bonus]');
      const statusEl = btn.querySelector('[data-outfit-status]');
      if (bonusEl) bonusEl.textContent = outfit.bonusPct > 0 ? `+${outfit.bonusPct}% MD` : 'Startowy';
      if (statusEl) {
        if (isEquipped) {
          statusEl.textContent = '✓ Założono';
          statusEl.className = 'text-rogPink font-bold';
        } else if (outfit.owned) {
          statusEl.textContent = 'Załóż';
          statusEl.className = 'text-ghAccent font-semibold';
        } else {
          statusEl.textContent = `${formatNum(outfit.cost)} MD`;
          statusEl.className = canAfford ? 'text-emerald-400 font-bold' : 'text-rose-400';
        }
      }
    });

    gadgets.forEach((gadget) => {
      const canAfford = state.mdPoints >= gadget.cost;

      let btn = getEl(`gadget-btn-${gadget.id}`);
      if (!btn) {
        btn = document.createElement('button');
        btn.id = `gadget-btn-${gadget.id}`;
        btn.type = 'button';
        btn.innerHTML = `
          <div class="flex items-center justify-between gap-2 w-full">
            <span class="font-bold text-xs text-ghText truncate">${gadget.icon} ${gadget.name}</span>
            <span class="font-mono text-[10px] text-ghAccent shrink-0">+${gadget.bonusPct}% MD</span>
          </div>
          <div class="flex items-center justify-between w-full pt-1.5 border-t border-ghBorder/50 font-mono text-[11px]">
            <span class="text-ghMuted">Stan:</span>
            <span data-gadget-status></span>
          </div>
        `;

        btn.addEventListener('click', () => {
          if (!gadget.owned) {
            if (state.mdPoints < gadget.cost) return;
            state.mdPoints -= gadget.cost;
            gadget.owned = true;
            gadget.equipped = true;
            playSynthNote(['E5', 'G5', 'B5'], '16n');
            showToast(`Odblokowano gadżet: ${gadget.name}! 🎧`);
            mascotSpeech.textContent = `Dzięki za ${gadget.name}, ${toVocative(state.playerName)}! Od razu +100 do skilla! 🔥`;
            setExpression('happy', 'happy');
          } else {
            gadget.equipped = !gadget.equipped;
            playSynthNote([gadget.equipped ? 'G5' : 'D5'], '32n');
            showToast(gadget.equipped ? `Założono: ${gadget.name}` : `Zdjęto: ${gadget.name}`);
          }
          updateMascotAppearance();
          checkAchievements();
          saveGameState();
          renderAll();
        });

        gadgetsListEl.appendChild(btn);
      }

      btn.disabled = !gadget.owned && !canAfford;
      if (gadget.owned && gadget.equipped) {
        btn.className =
          'p-3 rounded-xl border border-ghAccent bg-ghAccent/15 text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5';
      } else if (gadget.owned) {
        btn.className =
          'p-3 rounded-xl border border-ghBorder hover:border-ghAccent/70 bg-ghBg/80 hover:bg-ghPanel text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5';
      } else if (canAfford) {
        btn.className =
          'p-3 rounded-xl border border-ghBorder hover:border-emerald-400 bg-ghBg/90 hover:bg-ghPanel text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5';
      } else {
        btn.className =
          'p-3 rounded-xl border border-ghBorder/50 bg-ghBg/40 text-left opacity-55 cursor-not-allowed flex flex-col justify-between gap-1.5';
      }

      const statusEl = btn.querySelector('[data-gadget-status]');
      if (statusEl) {
        if (gadget.owned && gadget.equipped) {
          statusEl.textContent = '✓ Widoczne (Zdejmij)';
          statusEl.className = 'text-ghAccent font-bold';
        } else if (gadget.owned) {
          statusEl.textContent = 'Ukryte (Załóż)';
          statusEl.className = 'text-ghMuted font-semibold';
        } else {
          statusEl.textContent = `${formatNum(gadget.cost)} MD`;
          statusEl.className = canAfford ? 'text-emerald-400 font-bold' : 'text-rose-400';
        }
      }
    });
  }

  function renderLeaderboard() {
    const sorted = getSortedLeaderboard();
    const currentPos = getCurrentRankPosition();

    if (currentPos < state.lastRankPosition) {
      showToast(`Awans w rankingu! Jesteś teraz na miejscu #${currentPos}! 🚀`);
    }
    state.lastRankPosition = currentPos;

    leaderboardBodyEl.innerHTML = sorted
      .map((entry, idx) => {
        const pos = idx + 1;
        const medal = pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : `#${pos}`;
        const starsBadge = entry.stars > 0 ? ` <span class="text-amber-400">⭐${entry.stars}</span>` : '';
        return `
          <tr class="${
            entry.isPlayer
              ? 'bg-rogRed/15 text-ghText font-bold'
              : 'text-ghMuted hover:bg-ghPanel/40'
          }">
            <td class="py-2.5 pr-2 whitespace-nowrap">${medal}</td>
            <td class="py-2.5 px-2 truncate max-w-[180px]">
              ${entry.name}${entry.isPlayer ? ' <span class="text-[10px] text-rogRed">(Ty)</span>' : ''}${starsBadge}
            </td>
            <td class="py-2.5 px-2 text-right whitespace-nowrap">Lv. ${entry.level}</td>
            <td class="py-2.5 pl-2 text-right whitespace-nowrap ${entry.isPlayer ? 'text-rogPink' : ''}">
              ${formatNum(entry.score)} MD
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function updateStatsUI() {
    const clickGain = getClickGain();
    const idlePerSec = getIdlePerSec();
    const globalMult = getGlobalMultiplier();
    const comboMult = getComboMultiplier();
    const sortedLeaderboard = getSortedLeaderboard();
    const rankPos = getCurrentRankPosition();
    const totalPlayers = sortedLeaderboard.length;
    const rankTitle = getRankTitleForLevel(state.level);

    statMdPoints.textContent = formatNum(state.mdPoints);
    statClickPower.textContent = `+${formatNum(clickGain)} MD / klik`;
    btnClickGain.textContent = `+${formatNum(clickGain)} MD`;

    statMdPerSec.textContent = `${formatNum(idlePerSec)} / s`;
    statGlobalMult.textContent = `Mnożnik: x${globalMult.toFixed(2)}`;

    statLevel.textContent = String(state.level);
    statTitleShort.textContent = rankTitle;
    rankNameEl.textContent = rankTitle;

    // Karta: Miejsce w rankingu
    statRankPos.textContent = `#${rankPos}`;
    statRankPos.className =
      rankPos === 1
        ? 'text-amber-400'
        : rankPos === 2
        ? 'text-slate-200'
        : rankPos === 3
        ? 'text-amber-500'
        : 'text-ghAccent';
    statRankTotal.textContent = String(totalPlayers);

    if (rankPos === 1) {
      statRankNext.textContent = '👑 Lider rankingu!';
    } else {
      const rivalAbove = sortedLeaderboard[rankPos - 2];
      const missingMd = Math.max(1, rivalAbove.score - Math.floor(state.totalMdEarned) + 1);
      statRankNext.textContent = `Do #${rankPos - 1}: ${formatNum(missingMd)} MD`;
    }

    statPrestigeStars.textContent = String(state.prestigeStars);
    statPrestigeBonus.textContent = `+${state.prestigeStars * 25}%`;

    if (!state.prestigeConfirmPending) {
      const req = getPrestigeRequirement();
      const canPrestige = state.runMdEarned >= req;
      prestigeBtn.disabled = !canPrestige;
      prestigeBtn.title = `Wymaga zdobycia ${formatNum(req)} MD w bieżącym podejściu (aktualnie: ${formatNum(state.runMdEarned)} MD)`;
      if (canPrestige) {
        const potentialStars = Math.max(1, Math.floor(Math.sqrt(state.runMdEarned / req)));
        prestigeBtn.textContent = `Prestiż (+${potentialStars} ⭐)`;
      } else {
        prestigeBtn.textContent = `Prestiż (od ${formatNum(req)} MD)`;
      }
    }

    comboBadge.textContent = `Combo: x${comboMult.toFixed(1)}`;
    comboBadge.className =
      state.combo >= 10
        ? 'font-mono text-xs text-amber-300 bg-amber-500/15 border border-amber-500/40 px-2.5 py-1 rounded-lg transition-colors'
        : 'font-mono text-xs text-ghMuted bg-ghPanel border border-ghBorder px-2.5 py-1 rounded-lg transition-colors';

    if (state.level >= MAX_LEVEL) {
      expTextEl.textContent = `MAX LEVEL (Lv. ${MAX_LEVEL})`;
      expBarEl.style.width = '100%';
    } else {
      const expPct = Math.min(100, Math.round((state.exp / state.expToNext) * 100));
      expTextEl.textContent = `${formatNum(state.exp)} / ${formatNum(state.expToNext)} EXP`;
      expBarEl.style.width = `${expPct}%`;
    }

    totalMdTextEl.textContent = formatNum(state.totalMdEarned);
    totalClicksTextEl.textContent = formatNum(state.totalClicks);
  }

  /** @param {string} text */
  function encodeShieldsSegment(text) {
    return encodeURIComponent(
      text.trim().replace(/-/g, '--').replace(/_/g, '__')
    );
  }

  function updateBadgeGenerator() {
    const nick = state.playerName || 'Dev';
    const rankPos = getCurrentRankPosition();
    const colorHex = badgeColorSelect.value;

    const signature = `${nick}|${state.level}|${rankPos}|${colorHex}`;
    const leftPart = encodeShieldsSegment(`MD-chan | ${nick}`);
    const rightPart = encodeShieldsSegment(`Lv. ${state.level} | Top #${rankPos}`);
    const badgeUrl = `https://img.shields.io/badge/${leftPart}-${rightPart}-${colorHex}?style=for-the-badge&logo=asus&logoColor=white`;

    badgeMarkdownCode.textContent = `![MD-chan Idle Clicker](${badgeUrl})`;

    if (signature !== lastBadgeSignature) {
      lastBadgeSignature = signature;
      badgePreviewImg.src = badgeUrl;
    }
  }

  function renderAll() {
    updateStatsUI();
    renderUpgrades();
    renderWardrobe();
    renderLeaderboard();
    updateBadgeGenerator();
  }

  // ===================================================================
  // 8. INTERAKCJE UŻYTKOWNIKA (KLIKANIE, PRESTIŻ, NICK, ODZNAKA)
  // ===================================================================
  function handleHeadpat() {
    const now = Date.now();
    state.totalClicks += 1;
    state.combo = now - state.lastClickTime < 1500 ? Math.min(state.combo + 1, 20) : 1;
    state.lastClickTime = now;

    const isCrit = Math.random() < 0.12;
    const gain = getClickGain() * (isCrit ? 3 : 1);

    state.mdPoints += gain;
    state.runMdEarned += gain;
    state.totalMdEarned += gain;
    addExp(isCrit ? 3 : 1);

    spawnParticle(
      isCrit ? `CRIT! +${formatNum(gain)} MD 💥` : `+${formatNum(gain)} MD ♥`,
      isCrit
    );

    if (state.totalClicks === 1 || state.totalClicks % 4 === 0) {
      const pool = GAME_DATA.getPersonalizedReactions(state.playerName);
      const reaction = pool[Math.floor(Math.random() * pool.length)];
      mascotSpeech.textContent = reaction.text;
      setExpression(reaction.eyes, reaction.mouth);
    }

    playSynthNote(isCrit ? ['E5', 'B5'] : [state.totalClicks % 2 === 0 ? 'G5' : 'A5'], '32n');
    checkAchievements();
    renderAll();
  }

  headpatBtn.addEventListener('click', handleHeadpat);
  mascotSvgBtn.addEventListener('click', handleHeadpat);
  mascotSvgBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleHeadpat();
    }
  });

  function triggerGoldenEvent() {
    goldenEventBtn.classList.remove('hidden');
    clearTimeout(goldenHideTimer);
    goldenHideTimer = setTimeout(() => {
      goldenEventBtn.classList.add('hidden');
    }, 9000);
  }

  goldenEventBtn.addEventListener('click', () => {
    goldenEventBtn.classList.add('hidden');
    clearTimeout(goldenHideTimer);
    const bonus = Math.max(50, Math.round(getIdlePerSec() * 15 + getClickGain() * 12));
    state.mdPoints += bonus;
    state.runMdEarned += bonus;
    state.totalMdEarned += bonus;
    addExp(8);
    spawnParticle(`GOLDEN PR! +${formatNum(bonus)} MD ⚡`, true);
    playSynthNote(['C5', 'E5', 'G5', 'B5', 'C6'], '16n');
    showToast(`Golden PR zmergowany! +${formatNum(bonus)} MD! ⚡`);
    checkAchievements();
    renderAll();
  });

  setInterval(() => {
    if (!onboardingModal.classList.contains('hidden')) return;
    if (goldenEventBtn.classList.contains('hidden') && Math.random() < 0.45) {
      triggerGoldenEvent();
    }
  }, 25000);

  prestigeBtn.addEventListener('click', () => {
    const req = getPrestigeRequirement();
    if (state.runMdEarned < req) return;

    if (!state.prestigeConfirmPending) {
      state.prestigeConfirmPending = true;
      prestigeBtn.textContent = 'Kliknij ponownie: RESET +⭐!';
      clearTimeout(prestigeResetTimer);
      prestigeResetTimer = setTimeout(() => {
        state.prestigeConfirmPending = false;
        updateStatsUI();
      }, 3200);
      return;
    }

    const gainedStars = Math.max(1, Math.floor(Math.sqrt(state.runMdEarned / req)));
    state.prestigeStars += gainedStars;
    state.prestigeConfirmPending = false;

    state.mdPoints = 0;
    state.runMdEarned = 0;
    state.level = 1;
    state.exp = 0;
    state.expToNext = getExpRequirementForLevel(1);
    state.combo = 0;
    upgrades.forEach((u) => {
      u.count = 0;
    });

    playSynthNote(['G4', 'C5', 'E5', 'G5', 'C6'], '16n');
    showToast(`PRESTIŻ! Zdobyto +${gainedStars} ⭐ (+${gainedStars * 25}% bonusu)!`);
    mascotSpeech.textContent = `git push --force zakończony sukcesem!\nMasz teraz ${state.prestigeStars} ⭐ Prestiżu! 🔥`;
    setExpression('happy', 'happy');

    checkAchievements();
    saveGameState();
    renderAll();
  });

  playerNickInput.addEventListener('input', () => {
    state.playerName = playerNickInput.value.trim() || 'Dev';
    renderLeaderboard();
    updateBadgeGenerator();
    saveGameState();
  });

  onboardingForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const entered = onboardingInput.value.trim();
    if (entered.length < 2) {
      onboardingError.classList.remove('hidden');
      onboardingInput.focus();
      return;
    }

    onboardingError.classList.add('hidden');
    state.playerName = entered;
    playerNickInput.value = entered;
    onboardingModal.classList.add('hidden');

    const voc = toVocative(entered);
    mascotSpeech.textContent = `Cześć ${voc}! Gotowy do roboty?\nKlikaj i ulepszaj mój sprzęt ROG! ✨`;
    setExpression('happy', 'happy');
    playSynthNote(['C5', 'E5', 'G5', 'C6'], '16n');
    showToast(`Witaj w zespole, ${entered}! 🚀`);
    saveGameState();
    renderAll();
  });

  badgeColorSelect.addEventListener('change', updateBadgeGenerator);

  copyBadgeBtn.addEventListener('click', () => {
    const ok = copyToClipboard(badgeMarkdownCode.textContent || '');
    showToast(ok ? 'Skopiowano kod odznaki do schowka!' : 'Zaznacz i skopiuj kod powyżej.');
  });

  // ===================================================================
  // 9. GŁÓWNA PĘTLA GRY I INICJALIZACJA
  // ===================================================================
  let autoSaveTick = 0;
  setInterval(() => {
    const idlePerSec = getIdlePerSec();
    if (idlePerSec > 0) {
      const tickGain = idlePerSec / 10;
      state.mdPoints += tickGain;
      state.runMdEarned += tickGain;
      state.totalMdEarned += tickGain;
      addExp(0.15);
    }

    if (state.combo > 0 && Date.now() - state.lastClickTime > 1800) {
      state.combo = 0;
    }

    autoSaveTick += 1;
    if (autoSaveTick >= 50) {
      autoSaveTick = 0;
      saveGameState();
    }

    checkAchievements();
    renderAll();
  }, 100);

  window.addEventListener('beforeunload', saveGameState);

  const hasSavedGame = loadGameState();
  if (hasSavedGame) {
    onboardingModal.classList.add('hidden');
    playerNickInput.value = state.playerName;
    sfxIcon.textContent = sfxEnabled ? '🔊' : '🔇';
    sfxStatusText.textContent = sfxEnabled ? 'ON' : 'OFF';
    sfxStatusText.className = sfxEnabled ? 'text-emerald-400' : 'text-ghMuted';
    rgbStatusText.textContent = rgbEnabled ? 'ON' : 'OFF';
    rgbStatusText.className = rgbEnabled ? 'text-rogRed' : 'text-ghMuted';
    if (!rgbEnabled) applyStaticRogColors();

    const voc = toVocative(state.playerName);
    mascotSpeech.textContent = `Witaj z powrotem, ${voc}!\nTwój zapis ROG został wczytany~ ✨`;
  } else {
    setTimeout(() => onboardingInput.focus(), 80);
  }

  updateMascotAppearance();
  renderAchievements();
  renderAll();
});
