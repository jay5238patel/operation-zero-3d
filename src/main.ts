import './style.css';
import { Engine } from './core/Engine';
import { TestGround } from './world/TestGround';
import { DebugHUD } from './ui/DebugHUD';
import { PlayerModel } from './player/PlayerModel';
import { PlayerController } from './player/PlayerController';
import { HealthSystem } from './player/HealthSystem';
import { ThirdPersonCamera } from './camera/ThirdPersonCamera';
import { TouchControls } from './ui/TouchControls';
import { MemoryStore } from './memory/MemoryStore';
import { MovementMemoryHook } from './memory/MovementMemoryHook';
import { SpyLogbookUI } from './ui/SpyLogbookUI';
import { SurvivalSystem } from './training/survival/SurvivalSystem';
import { SurvivalStations } from './training/survival/SurvivalStations';
import { SurvivalHUD } from './ui/SurvivalHUD';
import { SurvivalModalUI } from './ui/SurvivalModalUI';
import { HealthBarUI } from './ui/HealthBarUI';
import { ButtonLayoutStore } from './ui/ButtonLayoutStore';
import { LayoutCustomizerUI } from './ui/LayoutCustomizerUI';
import { MiniMapUI } from './ui/MiniMapUI';
import { TownDistrict } from './world/TownDistrict';
import { LivingWorldWiring } from './core/LivingWorldWiring';

function bootstrap(): void {
  const container = document.getElementById('app');
  if (!container) {
    throw new Error('Missing #app mount container.');
  }

  const engine = new Engine({ container });
  const testGround = new TestGround(engine.scene);
  const debugHud = new DebugHUD(container);

  // Build stations & town colliders BEFORE PlayerController so BoxGeometry props become colliders
  const survivalStations = new SurvivalStations(engine.scene, testGround.group);
  const townDistrict = new TownDistrict(engine.scene, testGround.group, testGround.textures);

  const playerModel = new PlayerModel();
  engine.scene.add(playerModel.group);

  const playerController = new PlayerController(
    testGround.group,
    townDistrict.circleColliders,
    townDistrict.enterables.dynamicColliders,
  );
  const thirdPersonCamera = new ThirdPersonCamera(
    engine.camera,
    playerController.obstacles,
    townDistrict.enterables.dynamicColliders,
  );
  const touchControls = new TouchControls(container);

  const memoryStore = new MemoryStore();
  const movementHook = new MovementMemoryHook(memoryStore);
  const survivalSystem = new SurvivalSystem(memoryStore);
  const healthSystem = new HealthSystem(memoryStore, () => survivalSystem.getIllnessSeconds());
  const layoutStore = new ButtonLayoutStore(memoryStore);
  const survivalModal = new SurvivalModalUI(container, survivalSystem);
  const layoutCustomizer = new LayoutCustomizerUI(container, layoutStore, {
    getQuality: () => engine.getGraphicsQuality(),
    setQuality: (q) => {
      memoryStore.data.graphicsQuality = q;
      memoryStore.markDirty(false);
      return engine.setGraphicsQuality(q);
    },
  });
  const livingWorld = new LivingWorldWiring(container, engine.renderer, engine.scene, testGround.group, townDistrict, memoryStore);

  const isOverlayOpen = (): boolean =>
    spyLogbook.isOpen() ||
    survivalModal.isOpen() ||
    layoutCustomizer.isOpen() ||
    miniMap.isFullMapOpen() ||
    livingWorld.isOverlayOpen();

  const triggerStationInteract = (): void => {
    if (isOverlayOpen()) return;
    if (livingWorld.tryInteractDoor(playerController.state.position)) {
      survivalHud.setDoorFeedback(livingWorld.getDoorFeedback());
      return;
    }
    if (livingWorld.tryInspectNpc()) return;
    const prompt = survivalStations.getActivePrompt();
    if (!prompt) return;
    if (prompt.id === 'oddjob_pickup') survivalSystem.pickupCrate();
    else if (prompt.id === 'oddjob_drop') survivalSystem.dropCrateDelivery();
    else survivalModal.open(prompt.id);
  };

  const survivalHud = new SurvivalHUD(container, triggerStationInteract);
  const healthBar = new HealthBarUI(container, () => {
    healthSystem.respawn();
    survivalSystem.resetTransientState();
  });
  const unsubscribeSurvivalHud = survivalSystem.subscribe((snap) => survivalHud.updateSnapshot(snap));
  const unsubscribeHealthHud = healthSystem.subscribe((snap) => healthBar.update(snap));
  const unsubscribeLayouts = layoutStore.subscribe((orientation, layouts) => {
    const onFoot = layouts[orientation].onFoot;
    touchControls.applyLayout(onFoot);
    survivalHud.applyUseButtonLayout(onFoot.use);
  });

  const spyLogbook = new SpyLogbookUI(container, memoryStore, {
    externalToggle: true,
    onOpenControls: () => { layoutCustomizer.open('onFoot'); },
    onReset: () => {
      survivalModal.close();
      survivalSystem.resetTransientState();
      healthSystem.reset();
      livingWorld.clock.syncRealTime();
      movementHook.syncBaseline(playerController.state);
    },
  });

  const miniMap = new MiniMapUI(
    container,
    playerController.obstacles,
    () => {
      spyLogbook.close();
      survivalModal.close();
      miniMap.closeFullMap();
      layoutCustomizer.open('onFoot');
    },
    {
      getNpcBlips: () => livingWorld.getNpcBlips(),
      getOfficeOpen: () => livingWorld.isOfficeOpen(),
    },
  );
  livingWorld.attachTopBarActions(spyLogbook.getToggleButton(), miniMap.getSettingsButton());
  livingWorld.bindJumpRedraw(() => {
    livingWorld.syncStatic(playerController.state);
    survivalHud.updatePrompt(livingWorld.pickPrompt(survivalStations.getActivePrompt(), playerController.state.position));
    miniMap.forceRedraw(playerController.state.position.x, playerController.state.position.z, thirdPersonCamera.yaw, survivalSystem.isCarryingCrate());
  });

  const handleInteractKey = (e: KeyboardEvent): void => {
    if (e.code === 'KeyE' && !e.repeat && !isOverlayOpen()) triggerStationInteract();
  };
  window.addEventListener('keydown', handleInteractKey);

  // Pre-allocated flags so restored stance applies cleanly without modifying PlayerController
  let pendingCrouchRestore = false;
  let pendingProneRestore = false;
  let disposed = false;

  const syncVisuals = (): void => {
    playerModel.update(0.016, playerController.state);
    survivalStations.update(0.016, playerController.state, survivalSystem.isCarryingCrate());
    livingWorld.syncStatic(playerController.state);
    survivalHud.updatePrompt(livingWorld.pickPrompt(survivalStations.getActivePrompt(), playerController.state.position));
    thirdPersonCamera.snap(playerController.state);
    survivalStations.updateLabels(engine.camera);
    touchControls.updateHUD(playerController.state);
    miniMap.forceRedraw(playerController.state.position.x, playerController.state.position.z, thirdPersonCamera.yaw, survivalSystem.isCarryingCrate());
  };

  syncVisuals();

  void memoryStore.load().then((memory) => {
    if (disposed) return;
    if (memory.graphicsQuality) engine.setGraphicsQuality(memory.graphicsQuality);
    livingWorld.applySavedMemory(memory, playerController.state);
    if (!movementHook.hasUserActed) {
      const flags = movementHook.restoreSavedPose(playerController.state, memory.lastPose, (yaw) => {
        thirdPersonCamera.yaw = yaw;
      });
      pendingCrouchRestore = flags.crouchPressed;
      pendingProneRestore = flags.pronePressed;
    }
    syncVisuals();
  });

  engine.onUpdate((deltaSeconds) => {
    const input = touchControls.consumeInput();
    if (isOverlayOpen()) {
      debugHud.update(deltaSeconds);
      return;
    }

    if (pendingCrouchRestore || pendingProneRestore) {
      input.crouchPressed = input.crouchPressed || pendingCrouchRestore;
      input.pronePressed = input.pronePressed || pendingProneRestore;
      pendingCrouchRestore = false;
      pendingProneRestore = false;
    }

    if (input.lookDeltaX !== 0 || input.lookDeltaY !== 0) {
      thirdPersonCamera.addLookDelta(input.lookDeltaX, input.lookDeltaY);
    }
    thirdPersonCamera.setAiming(input.aiming);

    if (survivalSystem.isCarryingCrate() || !survivalSystem.canSprint()) {
      input.sprint = false;
    }
    if (!survivalSystem.canJump()) {
      input.jumpPressed = false;
    }

    const speedScale = survivalSystem.getSpeedMultiplier();
    const rawMag = Math.hypot(input.moveX, input.moveY);
    if (rawMag > 0.08 && speedScale < 0.999) {
      const clampedMag = Math.min(rawMag, 1);
      const scaledMag = Math.max(0.09, clampedMag * speedScale);
      const factor = scaledMag / rawMag;
      input.moveX *= factor;
      input.moveY *= factor;
    }

    playerController.update(deltaSeconds, input, thirdPersonCamera.yaw);
    survivalSystem.update(deltaSeconds, playerController.state);
    healthSystem.update(deltaSeconds, survivalSystem.getIllnessSeconds());
    survivalStations.update(deltaSeconds, playerController.state, survivalSystem.isCarryingCrate());
    movementHook.update(deltaSeconds, playerController.state);
    playerModel.update(deltaSeconds, playerController.state);
    thirdPersonCamera.update(deltaSeconds, playerController.state);
    livingWorld.update(deltaSeconds, playerController.state, engine.camera);
    survivalHud.updatePrompt(livingWorld.pickPrompt(survivalStations.getActivePrompt(), playerController.state.position));
    survivalHud.setDoorFeedback(livingWorld.getDoorFeedback());
    survivalStations.updateLabels(engine.camera);
    touchControls.updateHUD(playerController.state);
    miniMap.update(deltaSeconds, playerController.state.position.x, playerController.state.position.z, thirdPersonCamera.yaw, survivalSystem.isCarryingCrate());
    debugHud.update(deltaSeconds);
  });

  const handleVisibilityChange = (): void => { if (document.hidden) void memoryStore.flush(true); };
  document.addEventListener('visibilitychange', handleVisibilityChange);
  engine.start();

  window.addEventListener('beforeunload', () => {
    disposed = true;
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('keydown', handleInteractKey);
    unsubscribeSurvivalHud(); unsubscribeHealthHud(); unsubscribeLayouts();
    void memoryStore.flush(true);
    const disposables = [
      livingWorld, layoutCustomizer, miniMap, healthBar, healthSystem, layoutStore,
      survivalModal, survivalHud, survivalSystem, survivalStations, spyLogbook, memoryStore,
      touchControls, thirdPersonCamera, playerController, playerModel, debugHud, testGround, engine,
    ];
    for (let i = 0; i < disposables.length; i += 1) disposables[i].dispose();
  });
}

bootstrap();
