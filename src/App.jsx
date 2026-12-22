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
import { exportSaveToFile, importSaveFromFile, hasSave } from './engine/save/Save.js';
import { useGameSnapshot } from './ui/useGameSnapshot.js';

import SplashScreen from './ui/SplashScreen.jsx';
import StartMenuDialog from './ui/StartMenuDialog.jsx';
import HUD from './ui/HUD.jsx';
import Toolbar from './ui/Toolbar.jsx';
import BuildTray from './ui/BuildTray.jsx';
import GoalCard from './ui/GoalCard.jsx';
import CoinBubbles from './ui/CoinBubbles.jsx';
import IdOverlay from './ui/IdOverlay.jsx';
import RentManagerDialog from './ui/RentManagerDialog.jsx';
import AccountsDialog from './ui/AccountsDialog.jsx';
import Toasts from './ui/Toasts.jsx';
import WeeklyReportDialog from './ui/WeeklyReportDialog.jsx';
import SettingsDialog from './ui/SettingsDialog.jsx';
import HelpDialog from './ui/HelpDialog.jsx';
import InspectPanel from './ui/InspectPanel.jsx';
import DebugPanel from './ui/DebugPanel.jsx';
import LoanPaidOffSplash from './ui/LoanPaidOffSplash.jsx';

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

  const handleNewGame = useCallback(
    (name) => {
      const hasProgress = game.world.buildings.size > 0;
      if (hasProgress && !window.confirm('Start a new game? This replaces your current city.')) return;
      game.reset();
      game.playerName = name;
      game.setSpeed(1);
      game.notify();
      setEverPlayed(true);
      setScreen('playing');
    },
    [game],
  );

  const handleLoadGame = useCallback(() => {
    if (!game.loadFromSlot('main')) return;
    game.setSpeed(1);
    setEverPlayed(true);
    setScreen('playing');
  }, [game]);

  const handleReturnToMenu = useCallback(() => {
    game.save('main');
    game.setSpeed(0);
    setScreen('menu');
  }, [game]);

  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const loopRef = useRef(null);
  const pointerModeRef = useRef(null); // 'orbit' | 'pan' | null
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef(null); // road drag start tile
  const lastActionRef = useRef(null); // for Ctrl+Z
  const hoverTileRef = useRef(null); // last tile under the pointer, for refreshing the ghost without pointer movement

  const [activeTool, setActiveTool] = useState(TOOLS.ROAD);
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
  const [debugStats, setDebugStats] = useState({ fps: 0, vehicleCount: 0 });
  const [canUndo, setCanUndo] = useState(false);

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

  /** Collects every coin bubble at once (button or the C key), with a coin chime per building and a toast. */
  const handleCollectAll = useCallback(() => {
    const bubbleBuildings = Array.from(game.coinBubbles.keys()).map((id) => game.world.buildings.get(id));
    const result = game.collectAll();
    if (result.count === 0) return;
    bubbleBuildings.forEach((b, i) => {
      setTimeout(() => sound.coin(i), i * 80);
      if (b) rendererRef.current?.effects.confettiAt(b.x + b.w / 2, b.z + b.h / 2);
    });
    game.pushToast(`Collected £${result.total} from ${result.count} building(s), after a £${result.fee} handling fee.`);
    game.notify();
  }, [game]);

  const snapCoinsRef = useRef((renderer, g) => {
    const out = [];
    for (const bubble of g.coinBubbles) {
      const [id, v] = bubble;
      const b = g.world.buildings.get(id);
      if (!b) continue;
      const screen = renderer.worldToScreen(b.x + b.w / 2, 1.1, b.z + b.h / 2);
      if (!screen) continue;
      out.push({ buildingId: id, amount: v.amount, late: v.late, arrears: v.arrears, x: screen.x, y: screen.y });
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

  // ---- Engine lifecycle -------------------------------------------------

  useEffect(() => {
    const renderer = new Renderer(containerRef.current);
    renderer.setQuality(game.settings.quality);
    renderer.effects.setReducedMotion(game.settings.reducedMotion);
    renderer.setOverlayMode('none');
    rendererRef.current = renderer;
    if (GAME_CONFIG.debug) window.__tinyCityRenderer = renderer;

    const loop = new Loop(game, renderer, () => {});
    loop.start();
    loopRef.current = loop;

    sound.setVolumes(game.settings);

    const projectInterval = setInterval(() => {
      const bubbles = snapCoinsRef.current(renderer, game);
      setCoinScreen(bubbles);
      setIdLabels(snapIdsRef.current(renderer, game));
      setDebugStats({ fps: Math.round(1 / Math.max(0.001, loop.lastDt || 0.016)), vehicleCount: game.trafficSystem.vehicles.size });
    }, 100);

    const autosaveMs = (game.config.autosaveSeconds || 30) * 1000;
    const autosaveInterval = setInterval(() => {
      if (screenRef.current === 'playing') game.save('main');
    }, autosaveMs);
    const onHide = () => {
      if (document.visibilityState === 'hidden' && screenRef.current === 'playing') game.save('main');
    };
    document.addEventListener('visibilitychange', onHide);

    const prevTierRef = { current: game.tier };
    const prevLoanRef = { current: game.loan };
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
          hasSave={hasSave('main')}
          resuming={everPlayed}
          onNewGame={handleNewGame}
          onLoadGame={handleLoadGame}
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
      />

      {overlay === 'ids' && <IdOverlay labels={idLabels} />}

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
          const amount = game.collectCoin(id);
          if (amount > 0) {
            sound.coin(game.combo);
            const b = game.world.buildings.get(id);
            if (b) rendererRef.current?.effects.confettiAt(b.x + b.w / 2, b.z + b.h / 2);
          }
        }}
      />

      <Toasts toasts={snap.toasts} onDismiss={(id) => game.dismissToast(id)} />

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
          onChange={(patch) => {
            game.settings = { ...game.settings, ...patch };
            game.notify();
          }}
          onClose={() => setShowSettings(false)}
          onSave={() => game.save('main')}
          onExport={() => exportSaveToFile(game.serialize())}
          onImport={async (file) => {
            const data = await importSaveFromFile(file);
            if (data) game.deserialize(data);
          }}
          onNewGame={() => {
            if (window.confirm('Start a new game? This replaces your current city.')) {
              game.reset();
              game.notify();
              setShowSettings(false);
            }
          }}
        />
      )}

      {showHelp && <HelpDialog onClose={() => setShowHelp(false)} />}

      {game.config.debug && (
        <DebugPanel
          stats={debugStats}
          onAddCash={() => {
            game.cash += 10000;
            game.notify();
          }}
          onSkipDay={() => {
            game.runDay();
            game.notify();
          }}
          onSpawnTenants={() => {
            for (let i = 0; i < 20; i++) game.tenantSystem.tryMoveIn(game.world);
            game.notify();
          }}
        />
      )}
        </>
      )}
    </div>
  );
}
