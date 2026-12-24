/**
 * App.jsx — top-level React shell. Owns the engine instance and the
 * three.js canvas container, wires pointer/keyboard input to the active
 * tool, and renders the HUD around the canvas. Per-frame data never
 * touches React state; only the throttled engine snapshot does.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Game } from './engine/Game.js';
import { Renderer } from './engine/render/Renderer.js';
import { Loop } from './engine/Loop.js';
import { sound } from './engine/audio/Sound.js';
import { pickTileFromEvent } from './engine/input/Picker.js';
import { TOOLS, roadLineCells, buildFootprintGhost, buildBuildingGhost } from './engine/input/Tools.js';
import { buildingsById } from './data/buildings.js';
import { MUSIC_TRACKS, findMusicTrack } from './data/music.js';
import { useGameSnapshot } from './ui/useGameSnapshot.js';
import { auth, saves as cloudSaves, leaderboard, events, getToken, setToken, clearToken } from './engine/api/client.js';
import { assetLoader } from './engine/render/AssetLoader.js';

import SplashScreen from './ui/SplashScreen.jsx';
import StartMenuDialog from './ui/StartMenuDialog.jsx';
import HUD from './ui/HUD.jsx';
import Toolbar from './ui/Toolbar.jsx';
import BuildTray from './ui/BuildTray.jsx';
import GoalCard from './ui/GoalCard.jsx';
import CoinBubbles from './ui/CoinBubbles.jsx';
import IdOverlay from './ui/IdOverlay.jsx';
import VacancyOverlay from './ui/VacancyOverlay.jsx';
import OccupantOverlay from './ui/OccupantOverlay.jsx';
import RentManagerDialog from './ui/RentManagerDialog.jsx';
import AccountsDialog from './ui/AccountsDialog.jsx';
import Toasts from './ui/Toasts.jsx';
import WeeklyReportDialog from './ui/WeeklyReportDialog.jsx';
import SettingsDialog from './ui/SettingsDialog.jsx';
import HelpDialog from './ui/HelpDialog.jsx';
import InspectPanel from './ui/InspectPanel.jsx';
import AdvicePanel from './ui/AdvicePanel.jsx';
import LoanPaidOffSplash from './ui/LoanPaidOffSplash.jsx';
import AuthDialog from './ui/AuthDialog.jsx';
import LeaderboardDialog from './ui/LeaderboardDialog.jsx';
import ConfirmDialog from './ui/ConfirmDialog.jsx';
import MyCitiesDialog from './ui/MyCitiesDialog.jsx';

/** Injected at build time by vite.config.js from the root .config.json. */
/* global __GAME_CONFIG__ */
const GAME_CONFIG = __GAME_CONFIG__;

export default function App() {
  const [game] = useState(() => {
    const g = new Game(GAME_CONFIG);
    g.setSpeed(0); // stay paused behind the splash/start menu until the player actually starts
    if (GAME_CONFIG.debug) window.__tinyCityGame = g;
    return g;
  });
  const snap = useGameSnapshot(game);

  // 'splash' -> 'menu' -> 'playing'; Escape from gameplay goes back to 'menu'.
  const [screen, setScreen] = useState('splash');
  const [everPlayed, setEverPlayed] = useState(false);
  const screenRef = useRef(screen);
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  // ---- Account / cloud saves / leaderboard -------------------------------
  // This is a fully online game: playing requires an account. An account
  // can have any number of named save slots ("cities" — see MyCitiesDialog);
  // currentSaveId tracks which one is active, so autosave/Save now/Continue
  // all know which slot to keep targeting.
  const [account, setAccount] = useState(null);
  const accountRef = useRef(account);
  useEffect(() => {
    accountRef.current = account;
  }, [account]);
  const [currentSave, setCurrentSave] = useState(null); // { id, name } | null
  const currentSaveRef = useRef(currentSave);
  useEffect(() => {
    currentSaveRef.current = currentSave;
  }, [currentSave]);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authResetToken, setAuthResetToken] = useState('');
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showMyCities, setShowMyCities] = useState(false);

  // Restore a session from a stored token, and/or catch a password-reset
  // link's ?resetToken=... so AuthDialog opens straight into the reset form.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const resetToken = params.get('resetToken');
    if (resetToken) {
      setAuthMode('reset');
      setAuthResetToken(resetToken);
      setShowAuth(true);
      params.delete('resetToken');
      const rest = params.toString();
      window.history.replaceState(null, '', window.location.pathname + (rest ? `?${rest}` : ''));
    } else if (getToken()) {
      auth
        .me()
        .then(({ user }) => setAccount(user))
        .catch(() => clearToken());
    }
  }, []);

  /** After a successful login/register: just land on the menu — an account can have several cities now, so there's no single "the" save to auto-load. */
  const handleAuthenticated = useCallback(({ token, user }) => {
    setToken(token);
    setAccount(user);
    setShowAuth(false);
  }, []);

  /** Logging out ends the session immediately — there's no offline mode to fall back to. */
  const handleLogout = useCallback(() => {
    clearToken();
    setAccount(null);
    setCurrentSave(null);
    game.setSpeed(0);
    setScreen('menu');
    setShowSettings(false);
  }, [game]);

  const [confirmDialog, setConfirmDialog] = useState(null);

  /** Starts a brand new city, named by the player, and pushes it to the cloud immediately so it shows up in My Cities even before the next autosave. */
  const handleNewGame = useCallback(
    (mayorName, cityName) => {
      const start = async () => {
        game.reset();
        game.playerName = mayorName;
        game.setSpeed(1);
        game.notify();
        setEverPlayed(true);
        setScreen('playing');
        try {
          const result = await cloudSaves.push(null, cityName, game.serialize());
          setCurrentSave({ id: result.id, name: cityName });
        } catch (e) {
          game.pushToast(`Could not create "${cityName}" on your account: ${e.message}`);
        }
      };
      if (game.world.buildings.size > 0) {
        setConfirmDialog({
          title: 'Start a new game?',
          message: `This leaves "${currentSave?.name || 'your current city'}" as it last saved, and starts a new one.`,
          confirmLabel: 'Yes, start a new city',
          onConfirm: () => {
            setConfirmDialog(null);
            start();
          },
        });
      } else {
        start();
      }
    },
    [game, currentSave],
  );

  /** Resumes the current in-memory session as-is — no network call, nothing re-fetched. */
  const handleContinue = useCallback(() => {
    game.setSpeed(1);
    setScreen('playing');
  }, [game]);

  /** Opens the My Cities list to pick a saved city to play. */
  const handleLoadGame = useCallback(() => setShowMyCities(true), []);

  /** Explicitly fetches one specific saved city from the cloud, discarding any in-memory changes since the last save. */
  const handleLoadCity = useCallback(
    (id) => {
      const load = async () => {
        try {
          const { save, name } = await cloudSaves.pull(id);
          game.deserialize(save);
          // Diagnostic for the "Goal complete" toast reportedly re-firing after a
          // cloud load — compares what was actually stored against what
          // deserialize() computed from it, so a mismatch shows up in the log
          // instead of only being guessed at.
          events.log('goal.load', {
            saveId: id,
            rawScriptedIndex: save.scriptedIndex,
            rawCompletedGoalIds: save.completedGoalIds,
            rawGoalChainVersion: save.goalChainVersion,
            resolvedScriptedIndex: game.goalSystem.scriptedIndex,
            resolvedCompletedGoalIds: game.goalSystem.completedIds,
            resolvedCurrentGoalId: game.goalSystem.current?.id,
          });
          setCurrentSave({ id, name });
          game.setSpeed(1);
          setEverPlayed(true);
          setShowMyCities(false);
          setScreen('playing');
        } catch (e) {
          game.pushToast(e.message);
        }
      };
      if (game.world.buildings.size > 0) {
        setConfirmDialog({
          title: 'Load this city?',
          message: `This leaves "${currentSave?.name || 'your current city'}" as it last saved, and discards any changes since then.`,
          confirmLabel: 'Yes, load it',
          onConfirm: () => {
            setConfirmDialog(null);
            load();
          },
        });
      } else {
        load();
      }
    },
    [game, currentSave],
  );

  const handleDeleteCity = useCallback(
    (id) =>
      cloudSaves.remove(id).then(() => {
        if (currentSaveRef.current?.id === id) setCurrentSave(null);
      }),
    [],
  );

  const handleReturnToMenu = useCallback(() => {
    if (currentSave) {
      cloudSaves.push(currentSave.id, currentSave.name, game.serialize()).catch((e) => game.pushToast(`Cloud save failed: ${e.message}`));
    }
    game.setSpeed(0);
    setScreen('menu');
  }, [game, currentSave]);

  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const loopRef = useRef(null);
  const pointerModeRef = useRef(null); // 'orbit' | 'pan' | null
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef(null); // road drag start tile
  const lastActionRef = useRef(null); // for Ctrl+Z
  const hoverTileRef = useRef(null); // last tile under the pointer, for refreshing the ghost without pointer movement

  const [activeTool, setActiveTool] = useState(TOOLS.INSPECT);
  const [selectedBuildingId, setSelectedBuildingId] = useState(null);
  // Manual fallback facing (0/90/180/270) for placing a building with no
  // adjacent road to autodetect from yet; null means "no manual choice made,
  // use whatever World.roadFacing/placeBuilding decides". Reset whenever the
  // selection changes so a stale rotation from a previous building doesn't
  // carry over.
  const [manualFacing, setManualFacing] = useState(null);
  useEffect(() => {
    setManualFacing(null);
  }, [selectedBuildingId]);
  const [trayCollapsed, setTrayCollapsed] = useState(false);
  const [roadKind, setRoadKind] = useState('street');
  const [overlay, setOverlay] = useState('none');
  const [inspectBuildingId, setInspectBuildingId] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showRentManager, setShowRentManager] = useState(false);
  const [showAccounts, setShowAccounts] = useState(false);
  const [loanPaidOffPrincipal, setLoanPaidOffPrincipal] = useState(null);
  const [coinScreen, setCoinScreen] = useState([]);
  const [idLabels, setIdLabels] = useState([]);
  const [homeVacancyLabels, setHomeVacancyLabels] = useState([]);
  const [jobVacancyLabels, setJobVacancyLabels] = useState([]);
  const [occupantLabels, setOccupantLabels] = useState([]);
  const [canUndo, setCanUndo] = useState(false);

  // A generic open/close sting for any dialog/panel, driven off whether any
  // of them is currently showing — fires exactly once per open or close no
  // matter which dialog, or how it was opened/closed (button, Escape key,
  // closing one and opening another). The weekly report gets its own,
  // more specific cue instead of the generic "open" one.
  const anyDialogOpen =
    showSettings || showHelp || showRentManager || showAccounts || showLeaderboard || showMyCities || showAuth || !!inspectBuildingId || !!confirmDialog;
  const prevDialogOpenRef = useRef(false);
  useEffect(() => {
    if (anyDialogOpen !== prevDialogOpenRef.current) {
      prevDialogOpenRef.current = anyDialogOpen;
      if (anyDialogOpen) sound.dialogOpen();
      else sound.dialogClose();
    }
  }, [anyDialogOpen]);

  const prevWeeklyReportRef = useRef(false);
  useEffect(() => {
    const isPending = !!snap.pendingWeeklyReport;
    if (isPending && !prevWeeklyReportRef.current) sound.weeklyReport();
    prevWeeklyReportRef.current = isPending;
  }, [snap.pendingWeeklyReport]);

  const setLastAction = useCallback((action) => {
    lastActionRef.current = action;
    setCanUndo(!!action);
  }, []);

  const handleUndo = useCallback(() => {
    const action = lastActionRef.current;
    if (!action) return;
    if (action.type === 'building') game.undoBuilding(action.id);
    else if (action.type === 'road') game.undoRoad(action.action);
    setLastAction(null);
  }, [game, setLastAction]);

  /** Snapshot of every current coin bubble's building/amount, for the transaction log — see events.log in client.js. */
  const snapshotBubbles = useCallback(
    (g) => Array.from(g.coinBubbles.entries()).map(([buildingId, v]) => ({ buildingId, type: v.type, amount: v.amount })),
    [],
  );

  /** Collects every coin bubble at once (button or the C key), with a coin chime per building and a toast. */
  const handleCollectAll = useCallback(() => {
    const bubbleBuildings = Array.from(game.coinBubbles.keys()).map((id) => game.world.buildings.get(id));
    const bubblesBefore = snapshotBubbles(game);
    const cashBefore = game.cash;
    const result = game.collectAll();
    events.log('rent.collectAll', { cashBefore, cashAfter: game.cash, result, bubblesBefore });
    if (result.count === 0) return;
    bubbleBuildings.forEach((b, i) => {
      setTimeout(() => sound.coin(i), i * 80);
      if (b) rendererRef.current?.effects.confettiAt(b.x + b.w / 2, b.z + b.h / 2);
    });
    game.pushToast(`Collected £${result.total} from ${result.count} building(s), after a £${result.fee} handling fee.`);
    game.notify();
  }, [game, snapshotBubbles]);

  const snapCoinsRef = useRef((renderer, g) => {
    const out = [];
    for (const bubble of g.coinBubbles) {
      const [id, v] = bubble;
      const b = g.world.buildings.get(id);
      if (!b) continue;
      const screen = renderer.worldToScreen(b.x + b.w / 2, 1.1, b.z + b.h / 2);
      if (!screen) continue;
      out.push({ buildingId: id, type: v.type, amount: v.amount, late: v.late, arrears: v.arrears, x: screen.x, y: screen.y });
    }
    return out;
  });

  /** Screen-projected "#id" label above every rateable building (housing or commercial), for the Building IDs overlay. */
  const snapIdsRef = useRef((renderer, g) => {
    const out = [];
    for (const b of g.listRateableBuildings()) {
      const screen = renderer.worldToScreen(b.x + b.w / 2, 1.6, b.z + b.h / 2);
      if (!screen) continue;
      out.push({ id: b.id, x: screen.x, y: screen.y });
    }
    return out;
  });

  /** Screen-projected vacancy badge over every house with a free bed, for the Tenant Vacancies overlay. */
  const snapHomeVacanciesRef = useRef((renderer, g) => {
    const out = [];
    for (const { building: b, vacant } of g.listHomeVacancies()) {
      const screen = renderer.worldToScreen(b.x + b.w / 2, 1.6, b.z + b.h / 2);
      if (!screen) continue;
      out.push({ id: b.id, x: screen.x, y: screen.y, vacant });
    }
    return out;
  });

  /** Screen-projected vacancy badge over every workplace with an open slot, for the Job Vacancies overlay. */
  const snapJobVacanciesRef = useRef((renderer, g) => {
    const out = [];
    for (const { building: b, vacant } of g.listJobVacancies()) {
      const screen = renderer.worldToScreen(b.x + b.w / 2, 1.6, b.z + b.h / 2);
      if (!screen) continue;
      out.push({ id: b.id, x: screen.x, y: screen.y, vacant });
    }
    return out;
  });

  /** Screen-projected badge listing every tenant's name over each occupied home, for the "Who lives where" overlay. */
  const snapOccupantsRef = useRef((renderer, g) => {
    const out = [];
    for (const { building: b, tenants } of g.listOccupants()) {
      const screen = renderer.worldToScreen(b.x + b.w / 2, 1.6, b.z + b.h / 2);
      if (!screen) continue;
      out.push({ id: b.id, x: screen.x, y: screen.y, tenants });
    }
    return out;
  });

  // ---- Engine lifecycle -------------------------------------------------

  useEffect(() => {
    const renderer = new Renderer(containerRef.current);
    renderer.setQuality(game.settings.quality);
    renderer.effects.setReducedMotion(game.settings.reducedMotion);
    renderer.setOverlayMode('none');
    rendererRef.current = renderer;
    if (GAME_CONFIG.debug) {
      window.__tinyCityRenderer = renderer;
      window.__assetLoader = assetLoader;
    }

    const loop = new Loop(game, renderer, () => {});
    loop.start();
    loopRef.current = loop;

    sound.setVolumes(game.settings);
    sound.setMusicVolume(game.settings.musicVolume);
    sound.setMusicTrack(findMusicTrack(game.settings.musicTrack)?.file ?? null);

    const projectInterval = setInterval(() => {
      const bubbles = snapCoinsRef.current(renderer, game);
      setCoinScreen(bubbles);
      setIdLabels(snapIdsRef.current(renderer, game));
      setHomeVacancyLabels(snapHomeVacanciesRef.current(renderer, game));
      setJobVacancyLabels(snapJobVacanciesRef.current(renderer, game));
      setOccupantLabels(snapOccupantsRef.current(renderer, game));
    }, 100);

    // The cloud save is the only save there is — autosave pushes to the
    // active city's slot on an interval, and again right before the tab
    // goes out of view. Both are best-effort: a network hiccup shouldn't
    // crash anything, just means that particular autosave tick didn't land.
    const pushAutosave = () => {
      const save = currentSaveRef.current;
      if (accountRef.current && save) {
        cloudSaves.push(save.id, save.name, game.serialize()).catch(() => {});
      }
    };
    const autosaveMs = (game.config.autosaveSeconds || 30) * 1000;
    const autosaveInterval = setInterval(() => {
      if (screenRef.current === 'playing') pushAutosave();
    }, autosaveMs);
    const onHide = () => {
      if (document.visibilityState === 'hidden' && screenRef.current === 'playing') pushAutosave();
    };
    document.addEventListener('visibilitychange', onHide);

    const prevTierRef = { current: game.tier };
    const prevLoanRef = { current: game.loan };
    const prevJamsResolvedRef = { current: game.jamsResolved };
    // Every toast id already reacted to — pruned back down to just what's
    // still live each pass, so this can't grow for the life of the session.
    let seenToastIds = new Set(game.toasts.map((t) => t.id));
    // Snapshot of every current tenant's name/home, diffed on every tick so
    // arrivals and departures are logged regardless of how they happened
    // (move-in, eviction, bulldoze, undo) — an audit trail for "who's
    // actually living here", since population alone can't tell you that.
    let prevTenants = new Map(Array.from(game.tenantSystem.tenants.values()).map((t) => [t.id, { name: t.name, homeId: t.homeId }]));
    const unsubscribe = game.subscribe(() => {
      if (game.tier !== prevTierRef.current) {
        prevTierRef.current = game.tier;
        sound.fanfare();
      }
      if (prevLoanRef.current && !game.loan) {
        sound.loanPaidOff();
        setLoanPaidOffPrincipal(prevLoanRef.current.principal);
      }
      prevLoanRef.current = game.loan;

      if (game.jamsResolved !== prevJamsResolvedRef.current) {
        prevJamsResolvedRef.current = game.jamsResolved;
        sound.jamResolved();
      }

      // Cues driven by toast text, for events with no other hook to watch
      // (they happen inside a day tick, not from a direct UI action) —
      // tier-up and loan payoff are already covered above, so skipped here.
      for (const t of game.toasts) {
        if (seenToastIds.has(t.id)) continue;
        if (/^Goal complete:/.test(t.text)) {
          sound.fanfare();
          // Diagnostic for a reported bug where this toast re-fires for an
          // already-completed goal after a cloud load — captures the goal
          // state at the exact moment it fired, see goal.load above for the
          // state right after loading.
          events.log('goal.complete', {
            text: t.text,
            day: game.gameDay,
            scriptedIndex: game.goalSystem.scriptedIndex,
            completedGoalIds: game.goalSystem.completedIds,
            currentGoalId: game.goalSystem.current?.id,
          });
        } else if (/^Milestone:/.test(t.text)) sound.fanfare();
        else if (/^Evicted \d+ tenant|was evicted\.$/.test(t.text)) sound.eviction();
        else if (/ moved into /.test(t.text)) sound.tenantMoveIn();
        else if (/^Overdrawn:/.test(t.text)) sound.overdrawnWarning();
        else if (/is now connected to a trade route|lost its trade route connection|^Council grant received/.test(t.text)) sound.toast();
      }
      seenToastIds = new Set(game.toasts.map((t) => t.id));

      // Move-in/move-out audit log — see prevTenants above. Reason for a
      // departure is inferred from this same tick's toasts (best-effort;
      // simultaneous unrelated departures in one tick are rare enough not
      // to worry about misattributing).
      const currentTenants = game.tenantSystem.tenants;
      for (const t of currentTenants.values()) {
        if (prevTenants.has(t.id)) continue;
        const home = game.world.buildings.get(t.homeId);
        const homeDef = home && buildingsById[home.buildingId];
        events.log('tenant.moveIn', {
          tenantId: t.id,
          name: t.name,
          homeId: t.homeId,
          homeName: homeDef ? `${homeDef.name} #${t.homeId.replace(/^b/, '')}` : null,
          day: game.gameDay,
        });
      }
      let moveOutReason = 'unknown';
      if (game.toasts.some((t) => /^Evicted \d+ tenant|was evicted\.$/.test(t.text))) moveOutReason = 'evicted';
      else if (game.toasts.some((t) => /moved out when .* was bulldozed/.test(t.text))) moveOutReason = 'bulldozed';
      for (const [id, prev] of prevTenants) {
        if (currentTenants.has(id)) continue;
        events.log('tenant.moveOut', { tenantId: id, name: prev.name, homeId: prev.homeId, reason: moveOutReason, day: game.gameDay });
      }
      prevTenants = new Map(Array.from(currentTenants.values()).map((t) => [t.id, { name: t.name, homeId: t.homeId }]));
    });

    return () => {
      loop.stop();
      renderer.dispose();
      clearInterval(projectInterval);
      clearInterval(autosaveInterval);
      document.removeEventListener('visibilitychange', onHide);
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Settings application ----------------------------------------------

  useEffect(() => {
    if (rendererRef.current) rendererRef.current.setQuality(snap.settings.quality);
    sound.setVolumes({
      masterVolume: snap.settings.masterVolume,
      effectsVolume: snap.settings.effectsVolume,
      ambienceVolume: snap.settings.ambienceVolume,
    });
    sound.setMusicVolume(snap.settings.musicVolume);
    sound.setMusicTrack(findMusicTrack(snap.settings.musicTrack)?.file ?? null);
    if (rendererRef.current) rendererRef.current.effects.setReducedMotion(snap.settings.reducedMotion);
  }, [snap.settings]);

  useEffect(() => {
    rendererRef.current?.setOverlayMode(overlay);
  }, [overlay]);

  // ---- Ghost preview --------------------------------------------------

  const updateGhost = useCallback(
    (tile) => {
      const renderer = rendererRef.current;
      if (!renderer || !tile) {
        renderer?.setGhost(null);
        return;
      }
      if (activeTool === TOOLS.ROAD) {
        const cells = dragRef.current ? roadLineCells(dragRef.current, tile) : [[tile.x, tile.z]];
        const valid = cells.every(([x, z]) => game.world.inBounds(x, z) && game.world.getTile(x, z).type !== 2);
        renderer.setGhost(buildFootprintGhost(cells, valid));
      } else if (activeTool === TOOLS.BUILD && selectedBuildingId) {
        const def = buildingsById[selectedBuildingId];
        const [w, h] = def.size;
        const valid =
          game.world.canPlaceFootprint(tile.x, tile.z, w, h) && def.tier <= snap.tier && snap.cash >= def.cost;
        // Preview the same facing placeBuilding will actually use: autodetect
        // from an adjacent road if there is one, else the player's manual
        // left/right-arrow choice (or the unrotated default).
        const facing = game.world.roadFacing(tile.x, tile.z, w, h) ?? manualFacing ?? 0;
        renderer.setGhost(buildBuildingGhost(tile.x, tile.z, selectedBuildingId, valid, facing));
      } else {
        renderer.setGhost(null);
      }
    },
    [activeTool, selectedBuildingId, game, snap.tier, snap.cash, manualFacing]
  );

  // Cash ticks up every frame, not just on pointer move — if the player is
  // hovering a tile they can't quite afford yet, waiting for the ghost to
  // flip from red to green, re-run the check whenever updateGhost itself
  // changes (i.e. whenever cash/tier/tool/selection changes) rather than
  // only on the next mouse movement.
  useEffect(() => {
    updateGhost(hoverTileRef.current);
  }, [updateGhost]);

  // ---- Pointer input ----------------------------------------------------

  const handlePointerDown = useCallback(
    (e) => {
      sound.start();
      containerRef.current.setPointerCapture(e.pointerId);
      if (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey)) {
        pointerModeRef.current = e.button === 2 ? 'orbit' : 'pan';
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button !== 0) return;
      const tile = pickTileFromEvent(e, containerRef.current, rendererRef.current);
      if (!tile || !game.world.inBounds(tile.x, tile.z)) return;

      if (activeTool === TOOLS.ROAD) {
        dragRef.current = { x: tile.x, z: tile.z };
      } else if (activeTool === TOOLS.BUILD && selectedBuildingId) {
        const id = game.placeBuilding(tile.x, tile.z, selectedBuildingId, manualFacing ?? undefined);
        if (id) {
          setLastAction({ type: 'building', id });
          sound.place();
          rendererRef.current?.effects.dustAt(tile.x + 0.5, tile.z + 0.5);
        } else {
          sound.error();
        }
      } else if (activeTool === TOOLS.BULLDOZE) {
        if (game.bulldozeTile(tile.x, tile.z)) {
          sound.bulldoze();
          rendererRef.current?.effects.crumbleAt(tile.x + 0.5, tile.z + 0.5);
        } else {
          sound.error();
        }
      } else if (activeTool === TOOLS.INSPECT) {
        const t = game.world.getTile(tile.x, tile.z);
        if (t.type === 2) {
          for (const [id, b] of game.world.buildings) {
            if (b.x === t.rootX && b.z === t.rootZ) {
              setInspectBuildingId(id);
              break;
            }
          }
        }
      }
    },
    [activeTool, selectedBuildingId, game, setLastAction, manualFacing]
  );

  const handlePointerMove = useCallback(
    (e) => {
      if (pointerModeRef.current) {
        const dx = e.clientX - lastPointerRef.current.x;
        const dy = e.clientY - lastPointerRef.current.y;
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
        const rig = rendererRef.current?.cameraRig;
        if (!rig) return;
        if (pointerModeRef.current === 'orbit') {
          rig.orbit(-dx * 0.006, -dy * 0.006);
        } else {
          rig.pan(-dx * 0.03, dy * 0.03);
        }
        return;
      }
      const tile = pickTileFromEvent(e, containerRef.current, rendererRef.current);
      hoverTileRef.current = tile;
      updateGhost(tile);
    },
    [updateGhost]
  );

  const handlePointerUp = useCallback(
    (e) => {
      if (pointerModeRef.current) {
        pointerModeRef.current = null;
        return;
      }
      if (activeTool === TOOLS.ROAD && dragRef.current) {
        const tile = pickTileFromEvent(e, containerRef.current, rendererRef.current);
        if (tile) {
          const cells = roadLineCells(dragRef.current, tile);
          const result = game.placeRoadLine(cells, roadKind);
          if (result) {
            setLastAction({ type: 'road', action: result });
            sound.roadSnap();
          } else {
            sound.error();
          }
        }
        dragRef.current = null;
        rendererRef.current?.setGhost(null);
      }
    },
    [activeTool, roadKind, game, setLastAction]
  );

  const handleWheel = useCallback((e) => {
    rendererRef.current?.cameraRig.zoom(e.deltaY * 0.012);
  }, []);

  const handleContextMenu = useCallback((e) => e.preventDefault(), []);

  // ---- Keyboard -----------------------------------------------------

  useEffect(() => {
    const onKeyDown = (e) => {
      if (screen !== 'playing') return;
      sound.start();
      const rig = rendererRef.current?.cameraRig;
      switch (e.key) {
        case '1':
          setActiveTool(TOOLS.ROAD);
          break;
        case '2':
          setActiveTool(TOOLS.BUILD);
          break;
        case '3':
          setActiveTool(TOOLS.BULLDOZE);
          break;
        case '4':
          setActiveTool(TOOLS.INSPECT);
          break;
        case 'c':
        case 'C':
          if (!e.ctrlKey && !e.metaKey) handleCollectAll();
          break;
        case ' ':
          e.preventDefault();
          game.togglePause();
          break;
        case '[':
          game.setSpeed(Math.max(0, [0, 1, 2, 4][Math.max(0, [0, 1, 2, 4].indexOf(game.speed) - 1)] ?? 1));
          break;
        case ']':
          game.setSpeed([0, 1, 2, 4][Math.min(3, [0, 1, 2, 4].indexOf(game.speed) + 1)] ?? 1);
          break;
        case 'q':
        case 'Q':
          rig?.snapRotate(-1);
          break;
        case 'e':
        case 'E':
          rig?.snapRotate(1);
          break;
        case 'Escape': {
          // First press closes any open panel/dialog and resets the tool;
          // a second press, once there's nothing left to close, backs all
          // the way out to the start menu.
          const anythingToClose =
            showSettings || showHelp || showRentManager || showAccounts || !!inspectBuildingId || activeTool !== TOOLS.INSPECT || !!dragRef.current;
          setActiveTool(TOOLS.INSPECT);
          setSelectedBuildingId(null);
          setInspectBuildingId(null);
          setShowSettings(false);
          setShowHelp(false);
          setShowRentManager(false);
          setShowAccounts(false);
          rendererRef.current?.setGhost(null);
          dragRef.current = null;
          if (!anythingToClose) handleReturnToMenu();
          break;
        }
        case '?':
          setShowHelp((v) => !v);
          break;
        case 'w':
        case 'ArrowUp':
          rig?.pan(0, -0.6);
          break;
        case 's':
        case 'ArrowDown':
          rig?.pan(0, 0.6);
          break;
        case 'a':
          rig?.pan(-0.6, 0);
          break;
        case 'd':
          rig?.pan(0.6, 0);
          break;
        case 'ArrowLeft':
          // While placing a building, rotate its pending facing instead of
          // panning (WASD still pans either way) — only takes visible
          // effect once placed if no road is there yet to autodetect from.
          if (activeTool === TOOLS.BUILD && selectedBuildingId) {
            setManualFacing((f) => ((f ?? 0) + 270) % 360);
          } else {
            rig?.pan(-0.6, 0);
          }
          break;
        case 'ArrowRight':
          if (activeTool === TOOLS.BUILD && selectedBuildingId) {
            setManualFacing((f) => ((f ?? 0) + 90) % 360);
          } else {
            rig?.pan(0.6, 0);
          }
          break;
        case 'z':
          if (e.ctrlKey) {
            e.preventDefault();
            handleUndo();
          }
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [game, handleUndo, handleCollectAll, handleReturnToMenu, screen, showSettings, showHelp, showRentManager, showAccounts, inspectBuildingId, activeTool, selectedBuildingId]);

  // ---- Derived data for panels --------------------------------------

  const inspectBuilding = inspectBuildingId ? game.world.buildings.get(inspectBuildingId) : null;

  return (
    <div className="app-shell">
      <div
        className="viewport"
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
      />

      {screen === 'splash' && <SplashScreen onContinue={() => setScreen('menu')} />}

      {screen === 'menu' && (
        <StartMenuDialog
          initialName={game.playerName || ''}
          resuming={everPlayed}
          onContinue={handleContinue}
          onNewGame={handleNewGame}
          onLoadGame={handleLoadGame}
          account={account}
          onOpenLogin={() => {
            setAuthMode('login');
            setShowAuth(true);
          }}
          onLogout={handleLogout}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
        />
      )}

      {showAuth && (
        <AuthDialog
          initialMode={authMode}
          initialResetToken={authResetToken}
          onLogin={auth.login}
          onRegister={auth.register}
          onRequestReset={auth.requestReset}
          onResetPassword={auth.resetPassword}
          onAuthenticated={handleAuthenticated}
          onClose={() => setShowAuth(false)}
        />
      )}

      {showLeaderboard && <LeaderboardDialog onLoad={leaderboard.top} onClose={() => setShowLeaderboard(false)} />}

      {showMyCities && (
        <MyCitiesDialog
          onList={cloudSaves.list}
          onLoad={handleLoadCity}
          onDelete={handleDeleteCity}
          onClose={() => setShowMyCities(false)}
        />
      )}

      <Toasts toasts={snap.toasts} onDismiss={(id) => game.dismissToast(id)} />

      {confirmDialog && (
        <ConfirmDialog
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmLabel={confirmDialog.confirmLabel || 'Confirm'}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog(null)}
        />
      )}

      {screen === 'playing' && (
        <>
      <HUD snap={snap} onSpeed={(s) => game.setSpeed(s)} onOpenSettings={() => setShowSettings(true)} onOpenHelp={() => setShowHelp(true)} />

      <Toolbar
        activeTool={activeTool}
        onSelectTool={(t) => {
          setActiveTool(t);
          if (t !== TOOLS.BUILD) setSelectedBuildingId(null);
          if (t === TOOLS.BUILD) setTrayCollapsed(false);
        }}
        overlay={overlay}
        onSelectOverlay={setOverlay}
        tier={snap.tier}
        roadKind={roadKind}
        onSelectRoadKind={setRoadKind}
        canUndo={canUndo}
        onUndo={handleUndo}
        dueCount={snap.coinBubbles.length}
        dueTotal={snap.coinBubbles.reduce((sum, b) => sum + b.amount, 0)}
        dueArrears={snap.coinBubbles.some((b) => b.arrears)}
        dueLate={snap.coinBubbles.some((b) => b.late)}
        onCollectAll={handleCollectAll}
        onOpenRentManager={() => setShowRentManager(true)}
        onOpenAccounts={() => setShowAccounts(true)}
        onOpenLeaderboard={() => setShowLeaderboard(true)}
      />

      {overlay === 'ids' && <IdOverlay labels={idLabels} />}
      {overlay === 'homeVacancies' && <VacancyOverlay labels={homeVacancyLabels} kind="home" />}
      {overlay === 'jobVacancies' && <VacancyOverlay labels={jobVacancyLabels} kind="job" />}
      {overlay === 'occupants' && <OccupantOverlay labels={occupantLabels} />}

      {activeTool === TOOLS.BUILD && (
        <BuildTray
          tier={snap.tier}
          selectedBuildingId={selectedBuildingId}
          onSelect={(id) => {
            setSelectedBuildingId(id);
            setTrayCollapsed(true);
          }}
          cash={snap.cash}
          collapsed={trayCollapsed}
          onToggleCollapsed={() => setTrayCollapsed((c) => !c)}
        />
      )}

      <GoalCard text={snap.goalText} />

      <CoinBubbles
        bubbles={coinScreen}
        onCollect={(id) => {
          const building = game.world.buildings.get(id);
          const tenantsBefore = (building?.tenantIds || []).map((tid) => {
            const t = game.tenantSystem.tenants.get(tid);
            return t && { tenantId: tid, homeId: t.homeId, rentOwed: t.rentOwed, rentDue: t.rentDue };
          });
          const bubblesBefore = snapshotBubbles(game);
          const cashBefore = game.cash;
          const amount = game.collectCoin(id);
          events.log('rent.collect', {
            buildingId: id,
            amountCollected: amount,
            cashBefore,
            cashAfter: game.cash,
            tenantsBefore,
            bubblesBefore,
            bubblesAfter: snapshotBubbles(game),
          });
          if (amount > 0) {
            sound.coin(game.combo);
            if (building) rendererRef.current?.effects.confettiAt(building.x + building.w / 2, building.z + building.h / 2);
          }
        }}
      />

      {inspectBuilding && (
        <InspectPanel
          building={inspectBuilding}
          tenants={game.tenantSystem.tenants}
          payFactor={(t) => game.tenantSystem.payFactor(t, game.world.buildings.get(t.homeId))}
          onClose={() => setInspectBuildingId(null)}
          onBulldoze={() => {
            game.bulldozeBuilding(inspectBuildingId);
            setInspectBuildingId(null);
          }}
          onEvictArrears={() => game.evictBuilding(inspectBuildingId)}
          onSetRent={(rentLevel) => game.setRent(inspectBuildingId, rentLevel)}
          tradeConnected={game.isTradeConnected(inspectBuildingId)}
        />
      )}

      {snap.pendingWeeklyReport && (
        <WeeklyReportDialog
          report={snap.pendingWeeklyReport}
          onClose={() => game.acknowledgeWeeklyReport()}
          onOpenAccounts={() => {
            game.acknowledgeWeeklyReport();
            setShowAccounts(true);
          }}
        />
      )}

      {showRentManager && (
        <RentManagerDialog
          buildings={game.listRateableBuildings()}
          onSetRent={(buildingId, rentLevel) => game.setRent(buildingId, rentLevel)}
          onAdjustRentMany={(buildingIds, percentChange) => game.adjustRentMany(buildingIds, percentChange)}
          onClose={() => setShowRentManager(false)}
        />
      )}

      {showAccounts && (
        <AccountsDialog
          snapshot={game.getAccountsSnapshot()}
          onClose={() => setShowAccounts(false)}
          onTakeLoan={(packageId) => game.takeLoan(packageId)}
          onRepayLoanInFull={() => game.repayLoanInFull()}
          onEvictTenant={(tenantId) => game.evictTenant(tenantId)}
        />
      )}

      {loanPaidOffPrincipal != null && (
        <LoanPaidOffSplash principal={loanPaidOffPrincipal} onDone={() => setLoanPaidOffPrincipal(null)} />
      )}

      {snap.overdrawn && snap.canUseGrant && (
        <div className="overdrawn-banner" role="alert">
          <span>Overdrawn. Upkeep still applies.</span>
          <button type="button" className="btn btn--primary" onClick={() => game.acceptCouncilGrant()}>
            Accept council grant (+£1000, once per tier)
          </button>
        </div>
      )}

      {showSettings && (
        <SettingsDialog
          settings={snap.settings}
          musicTracks={MUSIC_TRACKS}
          onChange={(patch) => {
            game.settings = { ...game.settings, ...patch };
            game.notify();
          }}
          onClose={() => setShowSettings(false)}
          onSave={() => {
            if (!currentSave) {
              game.pushToast('No active city to save — start or load one from the menu.');
              return;
            }
            cloudSaves
              .push(currentSave.id, currentSave.name, game.serialize())
              .then(() => game.pushToast('Saved to your account.'))
              .catch((e) => game.pushToast(`Save failed: ${e.message}`));
          }}
          onNewGame={() => {
            setConfirmDialog({
              title: 'Start a new game?',
              message: `This leaves "${currentSave?.name || 'your current city'}" as it last saved. Name and start a new one from the menu.`,
              confirmLabel: 'Yes, go to the menu',
              onConfirm: () => {
                setConfirmDialog(null);
                setShowSettings(false);
                game.setSpeed(0);
                setScreen('menu');
              },
            });
          }}
          account={account}
          onOpenLogin={() => {
            setAuthMode('login');
            setShowAuth(true);
          }}
          onLogout={handleLogout}
        />
      )}

      {showHelp && <HelpDialog onClose={() => setShowHelp(false)} />}

      <AdvicePanel game={game} population={snap.population} cash={snap.cash} avgHappiness={snap.avgHappiness} />
        </>
      )}
    </div>
  );
}
