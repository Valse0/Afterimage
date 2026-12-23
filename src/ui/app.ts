import { sound } from '../audio/soundEngine.ts';
import {
  applyAction,
  createInitialSnapshot,
  findPath,
  getSwapEndpoints,
  getValidSwapTargets,
  samePos,
} from '../core/engine.ts';
import { solveFromSnapshot } from '../core/solver.ts';
import type { Action, GameSnapshot, LevelDef, Locale, Pos } from '../core/types.ts';
import { LEVELS, getLevelsByRegion } from '../data/levels.ts';
import { REGIONS, REGION_ORDER } from '../data/regions.ts';
import { getLocale, onLocaleChange, setLocale, t } from '../i18n/index.ts';
import { LOCALE_LABELS } from '../i18n/translations.ts';
import { AfterimageScene } from '../render/scene.ts';

type Screen = 'menu' | 'map' | 'play';

interface ProgressState {
  completed: Record<string, number>; // levelId -> best turns
  lastLevelId: string;
}

const PROGRESS_KEY = 'afterimage.progress.v1';

const ICONS = {
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
  undo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>`,
  restart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
  hourglass: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 22h14M5 2h14M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></svg>`,
  hint: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a7 7 0 0 0-4 12.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26A7 7 0 0 0 12 2z"/><path d="M9 21h6"/></svg>`,
  rotate: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  map: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
};

function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProgressState>;
      return {
        completed: parsed.completed ?? {},
        lastLevelId: parsed.lastLevelId ?? LEVELS[0].id,
      };
    }
  } catch {
    // Ignore storage issues
  }
  return { completed: {}, lastLevelId: LEVELS[0].id };
}

function saveProgress(p: ProgressState): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    // Ignore
  }
}

export class AfterimageApp {
  private uiRoot: HTMLElement;
  private scene: AfterimageScene;

  private screen: Screen = 'menu';
  private showSettings = false;
  private progress: ProgressState = loadProgress();

  private currentLevel: LevelDef = LEVELS[0];
  private snapshot: GameSnapshot = createInitialSnapshot(LEVELS[0]);
  private undoStack: GameSnapshot[] = [];
  private selectedId: string | null = null;
  private walkQueue: Pos[] = [];
  private walkTimer: number | null = null;
  private hintLayer = 0; // 0 = hidden, 1..3 = progressive layers
  private hintText = '';
  private showTeach = false;
  private resetNotice = false;

  constructor(canvasContainer: HTMLElement, uiRoot: HTMLElement) {
    this.uiRoot = uiRoot;
    this.scene = new AfterimageScene(canvasContainer, {
      onTileTap: (pos) => this.handleTileTap(pos),
      onShadowTap: (id) => this.handleShadowTap(id),
      onPlayerTap: () => this.handlePlayerTap(),
    });

    // Show a gorgeous live sanctuary right behind the main menu!
    const showcaseLevel = LEVELS.find((l) => l.id === 'combo-01') ?? LEVELS[0];
    this.scene.loadLevel(showcaseLevel, createInitialSnapshot(showcaseLevel));

    onLocaleChange(() => this.render());
    window.addEventListener('keydown', this.handleKeyDown);
    this.render();
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.screen !== 'play' || this.showSettings) return;
    if (e.key === 'z' || e.key === 'Z' || (e.key === 'Backspace' && !this.snapshot.won)) {
      this.undo();
    } else if (e.key === 'r' || e.key === 'R') {
      this.restart();
    } else if (e.key === ' ') {
      e.preventDefault();
      if (this.currentLevel.echoDelay > 0) this.performAction({ type: 'wait' });
    } else if (e.key === 'q' || e.key === 'Q') {
      this.scene.rotateCameraQuarter();
    } else if (e.key === 'Escape') {
      this.clearSelection();
    } else if (e.key === 'h' || e.key === 'H') {
      this.triggerHint();
    }
  };

  private stopWalk(): void {
    this.walkQueue = [];
    if (this.walkTimer !== null) {
      window.clearTimeout(this.walkTimer);
      this.walkTimer = null;
    }
  }

  private startLevel(levelId: string): void {
    const level = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0];
    this.stopWalk();
    this.currentLevel = level;
    this.snapshot = createInitialSnapshot(level);
    this.undoStack = [];
    this.selectedId = null;
    this.hintLayer = 0;
    this.hintText = '';
    this.showTeach = !!level.teachKey;
    this.screen = 'play';
    this.progress.lastLevelId = level.id;
    saveProgress(this.progress);

    sound.unlock();
    sound.setRegion(level.region);
    this.scene.loadLevel(level, this.snapshot);
    this.render();
  }

  private clearSelection(): void {
    this.selectedId = null;
    this.scene.setSelectedId(null);
    this.render();
  }

  private clearHint(): void {
    if (this.hintLayer > 0) {
      this.hintLayer = 0;
      this.hintText = '';
      this.scene.setHintTargets(null, null);
    }
  }

  private performAction(action: Action): boolean {
    if (this.snapshot.won) return false;
    const prevPlates = new Set(this.snapshot.activePlates);
    const next = applyAction(this.currentLevel, this.snapshot, action);
    if (!next) {
      sound.playBlocked();
      return false;
    }

    this.undoStack.push(this.snapshot);
    this.snapshot = next;
    this.showTeach = false;
    this.clearHint();
    this.selectedId = null;
    this.scene.setSelectedId(null);
    this.scene.applySnapshotVisuals(next, false);

    // Tactile sound feedback
    if (action.type === 'move') sound.playStep();
    else if (action.type === 'wait') sound.playWait();
    else if (action.type === 'swap') sound.playSwap();

    if (next.echoWarped) {
      window.setTimeout(() => sound.playEchoWarp(), 140);
    }

    // Chime newly activated plates
    for (const key of next.activePlates) {
      if (!prevPlates.has(key)) {
        const [x, y] = key.split(',').map(Number);
        const tile = this.currentLevel.tiles[y]?.[x];
        const ch = tile?.channel ?? 'amber';
        sound.playPlateActivate(ch);
      }
    }

    if (next.won) {
      this.stopWalk();
      const prevBest = this.progress.completed[this.currentLevel.id];
      if (prevBest === undefined || next.turn < prevBest) {
        this.progress.completed[this.currentLevel.id] = next.turn;
      }
      const nextLvl = LEVELS.find((l) => l.number === this.currentLevel.number + 1);
      if (nextLvl) this.progress.lastLevelId = nextLvl.id;
      saveProgress(this.progress);
      sound.playWin();
    }

    this.render();
    return true;
  }

  private handleTileTap(pos: Pos): void {
    if (this.screen !== 'play' || this.snapshot.won || this.showSettings) return;
    sound.unlock();
    this.stopWalk();

    // Check if player tapped an empty shadow anchor while a shadow is selected
    if (this.selectedId) {
      const endpoints = getSwapEndpoints(this.currentLevel, this.snapshot);
      const targets = getValidSwapTargets(this.currentLevel, this.snapshot, this.selectedId);
      const hitTarget = targets.find((ep) => samePos(ep.pos, pos));
      if (hitTarget) {
        this.performAction({ type: 'swap', fromId: this.selectedId, toId: hitTarget.id });
        return;
      }
      // Otherwise cancel selection if tapping non-target
      const tappedOwn = endpoints.find((ep) => ep.id === this.selectedId && samePos(ep.pos, pos));
      if (tappedOwn) {
        this.clearSelection();
        return;
      }
      this.clearSelection();
    }

    // Tapping own tile = wait 1 turn (if echo enabled)
    if (samePos(pos, this.snapshot.player)) {
      if (this.currentLevel.echoDelay > 0) {
        this.performAction({ type: 'wait' });
      }
      return;
    }

    // BFS tap-to-move along walkable path!
    const path = findPath(this.currentLevel, this.snapshot, pos);
    if (!path || path.length === 0) {
      sound.playBlocked();
      return;
    }

    this.walkQueue = path;
    this.stepWalkQueue();
  }

  private stepWalkQueue(): void {
    if (this.walkQueue.length === 0 || this.snapshot.won) {
      this.walkTimer = null;
      return;
    }
    const nextPos = this.walkQueue.shift()!;
    const ok = this.performAction({ type: 'move', to: nextPos });
    if (!ok || this.walkQueue.length === 0 || this.snapshot.won) {
      this.walkQueue = [];
      this.walkTimer = null;
      return;
    }
    this.walkTimer = window.setTimeout(() => this.stepWalkQueue(), 195);
  }

  private handlePlayerTap(): void {
    if (this.screen !== 'play' || this.snapshot.won || this.showSettings) return;
    sound.unlock();
    this.stopWalk();

    if (this.selectedId) {
      const targets = getValidSwapTargets(this.currentLevel, this.snapshot, this.selectedId);
      if (targets.some((ep) => ep.id === 'player')) {
        this.performAction({ type: 'swap', fromId: this.selectedId, toId: 'player' });
        return;
      }
      this.clearSelection();
      return;
    }

    if (this.currentLevel.echoDelay > 0) {
      this.performAction({ type: 'wait' });
    }
  }

  private handleShadowTap(shadowId: string): void {
    if (this.screen !== 'play' || this.snapshot.won || this.showSettings) return;
    sound.unlock();
    this.stopWalk();

    if (this.selectedId === shadowId) {
      this.clearSelection();
      return;
    }

    if (this.selectedId) {
      const targets = getValidSwapTargets(this.currentLevel, this.snapshot, this.selectedId);
      if (targets.some((ep) => ep.id === shadowId)) {
        this.performAction({ type: 'swap', fromId: this.selectedId, toId: shadowId });
        return;
      }
    }

    // Select shadow and light up every valid swap partner!
    const targets = getValidSwapTargets(this.currentLevel, this.snapshot, shadowId);
    if (targets.length === 0) {
      sound.playBlocked();
      return;
    }
    this.selectedId = shadowId;
    sound.playSelect();
    this.scene.setSelectedId(shadowId);
    this.render();
  }

  private undo(): void {
    if (this.undoStack.length === 0) return;
    this.stopWalk();
    this.clearSelection();
    this.clearHint();
    this.snapshot = this.undoStack.pop()!;
    sound.playUndo();
    this.scene.applySnapshotVisuals(this.snapshot, false);
    this.render();
  }

  private restart(): void {
    this.stopWalk();
    this.clearSelection();
    this.clearHint();
    this.undoStack = [];
    this.snapshot = createInitialSnapshot(this.currentLevel);
    this.showTeach = !!this.currentLevel.teachKey;
    sound.playUndo();
    this.scene.applySnapshotVisuals(this.snapshot, true);
    this.render();
  }

  private triggerHint(): void {
    sound.unlock();
    sound.playHint();
    this.stopWalk();
    this.hintLayer = (this.hintLayer % 3) + 1;

    if (this.hintLayer === 1) {
      const p = this.currentLevel.hintTarget ?? this.currentLevel.exit;
      this.scene.setHintTargets(p, null);
      this.hintText = t(this.currentLevel.hintKeys[0]);
    } else if (this.hintLayer === 2) {
      const p = this.currentLevel.hintTarget ?? null;
      this.scene.setHintTargets(p, null);
      this.hintText = t(this.currentLevel.hintKeys[1]);
    } else {
      // Dynamic Layer 3 powered by live BFS solver!
      const action = solveFromSnapshot(this.currentLevel, this.snapshot, 20000);
      if (!action) {
        this.scene.setHintTargets(null, null);
        this.hintText = t('hint.none');
      } else if (action.type === 'wait') {
        this.scene.setHintTargets(this.snapshot.player, null);
        this.hintText = t('hint.step_wait');
      } else if (action.type === 'move') {
        this.scene.setHintTargets(action.to, null);
        this.hintText = t('hint.step_move');
      } else {
        const eps = getSwapEndpoints(this.currentLevel, this.snapshot);
        const a = eps.find((e) => e.id === action.fromId);
        const b = eps.find((e) => e.id === action.toId);
        this.scene.setHintTargets(a?.pos ?? null, b?.pos ?? null);
        this.hintText = t('hint.step_swap');
      }
    }
    this.render();
  }

  private openMenu(): void {
    this.stopWalk();
    this.screen = 'menu';
    this.showSettings = false;
    this.selectedId = null;
    this.scene.setSelectedId(null);
    this.scene.setHintTargets(null, null);
    this.render();
  }

  private openMap(): void {
    this.stopWalk();
    this.screen = 'map';
    this.showSettings = false;
    this.render();
  }

  private render(): void {
    if (this.screen === 'menu') {
      this.uiRoot.innerHTML = this.renderMenuHTML();
      this.bindMenuEvents();
    } else if (this.screen === 'map') {
      this.uiRoot.innerHTML = this.renderMapHTML();
      this.bindMapEvents();
    } else {
      this.uiRoot.innerHTML = this.renderPlayHTML();
      this.bindPlayEvents();
    }

    if (this.showSettings) {
      const wrap = document.createElement('div');
      wrap.innerHTML = this.renderSettingsHTML();
      this.uiRoot.appendChild(wrap.firstElementChild!);
      this.bindSettingsEvents();
    }
  }

  private renderMenuHTML(): string {
    const done = Object.keys(this.progress.completed).length;
    const locale = getLocale();
    const hasProgress = done > 0;
    const locales: Locale[] = ['tr', 'en', 'es-419'];

    return `
      <div class="screen-menu">
        <div class="menu-brand">
          <h1 class="menu-title">${t('app.title')}</h1>
          <p class="menu-tagline">${t('app.tagline')}</p>
        </div>

        <div class="menu-actions interactive">
          <button id="btn-continue" class="icon-btn primary">
            ${ICONS.play}
            <span>${t(hasProgress ? 'menu.continue' : 'menu.play')}</span>
          </button>
          <button id="btn-levels" class="icon-btn">
            ${ICONS.map}
            <span>${t('menu.levels')}</span>
          </button>
          <button id="btn-settings" class="icon-btn">
            ${ICONS.settings}
            <span>${t('menu.settings')}</span>
          </button>
          <div class="menu-progress-note">${t('menu.completed', { done, total: LEVELS.length })}</div>
          <div class="menu-locale-bar">
            ${locales
              .map(
                (loc) =>
                  `<button class="locale-chip ${loc === locale ? 'active' : ''}" data-loc="${loc}">${LOCALE_LABELS[loc]}</button>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  private renderMapHTML(): string {
    const cards = REGION_ORDER.map((rid) => {
      const pal = REGIONS[rid];
      const lvls = getLevelsByRegion(rid);
      const doneCount = lvls.filter((l) => this.progress.completed[l.id] !== undefined).length;
      return `
        <div class="region-card" data-region="${rid}">
          <div class="region-head">
            <h2 class="region-name">${t(pal.nameKey)}</h2>
            <span class="region-count">${doneCount}/${lvls.length}</span>
          </div>
          <p class="region-desc">${t(pal.descKey)}</p>
          <div class="chambers-row">
            ${lvls
              .map((l) => {
                const best = this.progress.completed[l.id];
                const isDone = best !== undefined;
                const isPar = isDone && best <= l.par;
                return `
                  <button class="chamber-node ${isDone ? 'done' : ''}" data-level="${l.id}" aria-label="${t('hud.level', { n: l.number })}">
                    <span>${l.number}</span>
                    ${isDone ? `<span class="chamber-star">${isPar ? '★' : '●'}</span>` : ''}
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="screen-map interactive">
        <div class="map-header">
          <button id="btn-map-back" class="icon-btn">${ICONS.back}<span>${t('menu.back')}</span></button>
          <h1 class="map-title">${t('menu.levels')}</h1>
          <button id="btn-map-settings" class="icon-btn" aria-label="${t('menu.settings')}">${ICONS.settings}</button>
        </div>
        <div class="regions-grid">${cards}</div>
      </div>
    `;
  }

  private renderPlayHTML(): string {
    const lvl = this.currentLevel;
    const isEchoLevel = lvl.echoDelay > 0;
    const isMuted = sound.isMuted();
    const nextLvl = LEVELS.find((l) => l.number === lvl.number + 1);
    const allDone = !nextLvl && this.snapshot.won;

    let bannerHTML = '';
    if (this.selectedId) {
      bannerHTML = `
        <div class="banner-pill swap-banner interactive">
          <span>${t('hud.swap_active')}</span>
          <button id="btn-cancel-swap" class="locale-chip">${t('hud.cancel')}</button>
        </div>
      `;
    } else if (this.hintLayer > 0) {
      const layerLabel = t(`hint.layer_${this.hintLayer}`);
      bannerHTML = `
        <div class="banner-pill hint-banner interactive">
          <span class="hint-tag">${t('hud.hint')} ${this.hintLayer}/3 · ${layerLabel}</span>
          ${this.hintText}
        </div>
      `;
    } else if (this.showTeach && lvl.teachKey) {
      bannerHTML = `
        <div class="banner-pill">
          ${t(lvl.teachKey, { n: lvl.echoDelay })}
        </div>
      `;
    }

    const completeModal = this.snapshot.won
      ? `
      <div class="modal-backdrop interactive">
        <div class="modal-card">
          <h2 class="modal-title">${t(allDone ? 'complete.all_done' : 'complete.title')}</h2>
          <p class="modal-sub">${t(allDone ? 'complete.all_done_sub' : lvl.subtitleKey)}</p>
          <div class="stats-row">
            <div class="stat-box">
              <div class="stat-val">${this.snapshot.turn}</div>
              <div class="stat-lbl">${t('complete.turns')}</div>
            </div>
            <div class="stat-box">
              <div class="stat-val">${lvl.par}</div>
              <div class="stat-lbl">${t('complete.par')}</div>
            </div>
          </div>
          <div class="modal-actions">
            ${
              nextLvl
                ? `<button id="btn-next-level" class="icon-btn primary">${ICONS.play}<span>${t('complete.next')}</span></button>`
                : ''
            }
            <button id="btn-retry-level" class="icon-btn">${ICONS.restart}<span>${t('complete.retry')}</span></button>
            <button id="btn-complete-map" class="icon-btn">${ICONS.map}<span>${t('complete.map')}</span></button>
          </div>
        </div>
      </div>
    `
      : '';

    return `
      <div class="hud-top">
        <div class="hud-group interactive">
          <button id="btn-hud-menu" class="icon-btn" aria-label="${t('hud.pause')}">${ICONS.menu}</button>
          <div class="glass-pill level-badge">
            <span class="level-badge-top">${t('hud.level', { n: lvl.number })}</span>
            <span class="level-badge-title">${t(lvl.titleKey)}</span>
          </div>
        </div>
        <div class="hud-group interactive">
          ${
            isEchoLevel
              ? `<div class="glass-pill delay-badge">${ICONS.hourglass}<span>${t('hud.delay', { n: lvl.echoDelay })}</span></div>`
              : ''
          }
          <div class="glass-pill turn-badge">${t('hud.turn', { n: this.snapshot.turn })}</div>
          <button id="btn-hud-sound" class="icon-btn" aria-label="${t('settings.audio')}">${isMuted ? ICONS.soundOff : ICONS.soundOn}</button>
        </div>
      </div>

      <div class="hud-banners">${bannerHTML}</div>

      <div class="hud-bottom interactive">
        <button id="btn-undo" class="icon-btn" ${this.undoStack.length === 0 ? 'disabled' : ''}>
          ${ICONS.undo}<span class="hide-sm">${t('hud.undo')}</span>
        </button>
        <button id="btn-restart" class="icon-btn">
          ${ICONS.restart}<span class="hide-sm">${t('hud.restart')}</span>
        </button>
        ${
          isEchoLevel
            ? `<button id="btn-wait" class="icon-btn accent-cyan">${ICONS.hourglass}<span>${t('hud.wait')}</span></button>`
            : ''
        }
        <button id="btn-hint" class="icon-btn">
          ${ICONS.hint}<span class="hide-sm">${t('hud.hint')}</span>
        </button>
        <button id="btn-rotate" class="icon-btn" aria-label="${t('hud.rotate')}">
          ${ICONS.rotate}
        </button>
      </div>

      ${completeModal}
    `;
  }

  private renderSettingsHTML(): string {
    const loc = getLocale();
    const locales: Locale[] = ['tr', 'en', 'es-419'];
    const muted = sound.isMuted();

    return `
      <div id="settings-backdrop" class="modal-backdrop interactive">
        <div class="modal-card">
          <h2 class="modal-title">${t('settings.title')}</h2>

          <div class="settings-row">
            <span class="settings-label">${t('settings.language')}</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
              ${locales
                .map(
                  (l) =>
                    `<button class="locale-chip ${l === loc ? 'active' : ''}" data-set-loc="${l}">${LOCALE_LABELS[l]}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="settings-row">
            <span class="settings-label">${t('settings.audio')}</span>
            <button id="btn-toggle-audio" class="locale-chip ${!muted ? 'active' : ''}">
              ${t(muted ? 'settings.off' : 'settings.on')}
            </button>
          </div>

          <div class="settings-row">
            <span class="settings-label">${t('settings.reset_progress')}</span>
            <button id="btn-reset-progress" class="locale-chip">
              ${this.resetNotice ? t('settings.reset_confirm') : t('settings.reset_progress')}
            </button>
          </div>

          <div class="settings-help">
            <strong>${t('settings.controls_title')}:</strong> ${t('settings.controls_body')}
          </div>

          <div class="modal-actions">
            <button id="btn-settings-close" class="icon-btn primary">${t('settings.close')}</button>
          </div>
        </div>
      </div>
    `;
  }

  private bindMenuEvents(): void {
    document.getElementById('btn-continue')?.addEventListener('click', () => {
      sound.unlock();
      this.startLevel(this.progress.lastLevelId);
    });
    document.getElementById('btn-levels')?.addEventListener('click', () => {
      sound.unlock();
      this.openMap();
    });
    document.getElementById('btn-settings')?.addEventListener('click', () => {
      this.resetNotice = false;
      this.showSettings = true;
      this.render();
    });
    this.uiRoot.querySelectorAll('[data-loc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const loc = (btn as HTMLElement).dataset.loc as Locale;
        setLocale(loc);
      });
    });
  }

  private bindMapEvents(): void {
    document.getElementById('btn-map-back')?.addEventListener('click', () => this.openMenu());
    document.getElementById('btn-map-settings')?.addEventListener('click', () => {
      this.resetNotice = false;
      this.showSettings = true;
      this.render();
    });
    this.uiRoot.querySelectorAll('[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.level!;
        this.startLevel(id);
      });
    });
  }

  private bindPlayEvents(): void {
    document.getElementById('btn-hud-menu')?.addEventListener('click', () => this.openMap());
    document.getElementById('btn-hud-sound')?.addEventListener('click', () => {
      sound.toggleMute();
      this.render();
    });
    document.getElementById('btn-undo')?.addEventListener('click', () => this.undo());
    document.getElementById('btn-restart')?.addEventListener('click', () => this.restart());
    document.getElementById('btn-wait')?.addEventListener('click', () => {
      sound.unlock();
      this.stopWalk();
      this.performAction({ type: 'wait' });
    });
    document.getElementById('btn-hint')?.addEventListener('click', () => this.triggerHint());
    document.getElementById('btn-rotate')?.addEventListener('click', () => {
      this.scene.rotateCameraQuarter();
    });
    document.getElementById('btn-cancel-swap')?.addEventListener('click', () => {
      this.clearSelection();
    });
    document.getElementById('btn-next-level')?.addEventListener('click', () => {
      const nextLvl = LEVELS.find((l) => l.number === this.currentLevel.number + 1);
      if (nextLvl) this.startLevel(nextLvl.id);
    });
    document.getElementById('btn-retry-level')?.addEventListener('click', () => this.restart());
    document.getElementById('btn-complete-map')?.addEventListener('click', () => this.openMap());
  }

  private bindSettingsEvents(): void {
    document.getElementById('btn-settings-close')?.addEventListener('click', () => {
      this.showSettings = false;
      this.render();
    });
    document.getElementById('settings-backdrop')?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id === 'settings-backdrop') {
        this.showSettings = false;
        this.render();
      }
    });
    this.uiRoot.querySelectorAll('[data-set-loc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setLocale((btn as HTMLElement).dataset.setLoc as Locale);
      });
    });
    document.getElementById('btn-toggle-audio')?.addEventListener('click', () => {
      sound.toggleMute();
      this.render();
    });
    document.getElementById('btn-reset-progress')?.addEventListener('click', () => {
      this.progress = { completed: {}, lastLevelId: LEVELS[0].id };
      saveProgress(this.progress);
      this.resetNotice = true;
      this.render();
    });
  }
}
