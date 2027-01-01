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
import { applyHudLayout } from './ui/HUDLayoutApplier';
import { LayoutCustomizerUI } from './ui/LayoutCustomizerUI';
import { MiniMapUI } from './ui/MiniMapUI';
import { TownDistrict } from './world/TownDistrict';
import { ExpandedTown } from './world/ExpandedTown';
import { AirstripZone } from './world/AirstripZone';
import { DrivingTrack } from './world/DrivingTrack';
import { AviationWiring } from './core/AviationWiring';
import { CombatWiring } from './core/CombatWiring';
import { LivingWorldWiring } from './core/LivingWorldWiring';
import { Piece74Wiring } from './core/Piece74Wiring';
import { Piece83Wiring } from './core/Piece83Wiring';
import { Piece84Wiring } from './core/Piece84Wiring';
import { VehiclesWiring } from './core/VehiclesWiring';

function bootstrap(): void {
  const container = document.getElementById('app');
  if (!container) throw new Error('Missing #app mount container.');

  const engine = new Engine({ container });
  const testGround = new TestGround(engine.scene);
  const debugHud = new DebugHUD(container);
  const survivalStations = new SurvivalStations(engine.scene, testGround.group);
  const townDistrict = new TownDistrict(engine.scene, testGround.group, testGround.textures);
  const expandedTown = new ExpandedTown(engine.scene);
  const drivingTrack = new DrivingTrack(engine.scene, testGround.group);
  const airstrip = new AirstripZone(engine.scene, testGround.group);

  const worldDynBoxes = [...townDistrict.enterables.dynamicColliders, ...townDistrict.dynamicColliders, ...expandedTown.dynamicColliders, ...drivingTrack.dynamicColliders, ...airstrip.dynamicColliders];
  const worldCircles = [...townDistrict.circleColliders, ...expandedTown.circleColliders, ...survivalStations.circleColliders, ...drivingTrack.circleColliders, ...airstrip.circleColliders];
  const playerCircles = [...worldCircles];
  const playerModel = new PlayerModel();
  engine.scene.add(playerModel.group);

  const memoryStore = new MemoryStore();
  const livingWorld = new LivingWorldWiring(container, engine.renderer, engine.scene, testGround.group, townDistrict, memoryStore);
  livingWorld.bindNightGlow((f) => expandedTown.setNightGlow(f));
  playerCircles.push(...livingWorld.npcs.npcColliders);

  const playerController = new PlayerController(testGround.group, playerCircles, worldDynBoxes);
  const thirdPersonCamera = new ThirdPersonCamera(engine.camera, playerController.obstacles, worldDynBoxes);
  const touchControls = new TouchControls(container);
  const movementHook = new MovementMemoryHook(memoryStore);
  const survivalSystem = new SurvivalSystem(memoryStore);
  const healthSystem = new HealthSystem(memoryStore, () => survivalSystem.getIllnessSeconds());
  const layoutStore = new ButtonLayoutStore(memoryStore);
  const survivalModal = new SurvivalModalUI(container, survivalSystem, () => livingWorld.isCafeteriaOpen());
  const layoutCustomizer = new LayoutCustomizerUI(container, layoutStore, {
    getQuality: () => engine.getGraphicsQuality(),
    setQuality: (q) => { memoryStore.data.graphicsQuality = q; memoryStore.markDirty(false); return engine.setGraphicsQuality(q); },
    getCodename: () => memoryStore.data.profile.codename,
    getRank: () => memoryStore.data.profile.clearanceRank,
    setCodename: (name) => { memoryStore.data.profile.codename = name; survivalHud.setCodename(name); memoryStore.markDirty(true); },
  });
  const vehicles = new VehiclesWiring(
    container, engine.scene, testGround.textures, playerController.obstacles, worldCircles, worldDynBoxes,
    playerModel, thirdPersonCamera, memoryStore,
    (vis) => touchControls.setOnFootVisible(vis), () => playerController.state.position, livingWorld.npcs.npcColliders,
  );
  worldCircles.push(...vehicles.yard.circleColliders); playerCircles.push(...vehicles.yard.circleColliders);
  worldDynBoxes.push(...vehicles.yard.dynamicColliders, ...vehicles.controller.dynamicColliders);
  const aviation = new AviationWiring(
    container, engine.scene, airstrip, playerController.obstacles, worldCircles, worldDynBoxes,
    playerModel, thirdPersonCamera, livingWorld.atmosphere, memoryStore,
    (vis) => touchControls.setOnFootVisible(vis), () => playerController.state.position,
  );
  const isOverlayOpen = (): boolean =>
    spyLogbook.isOpen() || survivalModal.isOpen() || layoutCustomizer.isOpen() ||
    miniMap.isFullMapOpen() || livingWorld.isOverlayOpen() || vehicles.isOverlayOpen() || aviation.isOverlayOpen() || piece83.isOverlayOpen();
  aviation.setBlockedProvider(isOverlayOpen);
  worldDynBoxes.push(...aviation.plane.dynamicColliders);
  const combatWiring = new CombatWiring(
    container, playerModel, survivalSystem, livingWorld,
    () => playerController.state, () => vehicles.isDriving || aviation.isFlying, isOverlayOpen,
  );
  const piece74 = new Piece74Wiring(container, livingWorld, playerController, survivalModal, isOverlayOpen);
  const piece84 = new Piece84Wiring(container, engine.scene, memoryStore, townDistrict, expandedTown, livingWorld, playerModel, survivalModal, isOverlayOpen, (t, w) => survivalSystem.showTransientFeedback(t, w));
  thirdPersonCamera.setInteriorBoundsProvider((pos) => piece84.getInteriorBounds(pos));
  const pickActivePrompt = () => piece83.getPrompt() ?? piece84.getOuterDoorPrompt(playerController.state.position, vehicles.isDriving || aviation.isFlying) ?? piece74.overridePrompt(
    aviation.getPrompt(playerController.state.position) ?? vehicles.getPrompt(playerController.state.position)
      ?? livingWorld.pickPrompt(survivalStations.getActivePrompt(), playerController.state.position),
  );
  const triggerStationInteract = (): void => {
    if (isOverlayOpen()) return;
    if (piece83.tryInteractCharger() || piece84.tryInteractOuterDoor(playerController.state.position, vehicles.isDriving || aviation.isFlying)) return;
    if (playerController.isSeated()) { playerController.standUp(); return; }
    if (aviation.tryInteract(playerController.state.position) || vehicles.tryInteract(playerController.state.position)) return;
    if (livingWorld.tryInteractDoor(playerController.state.position)) { survivalHud.setDoorFeedback(livingWorld.getDoorFeedback()); return; }
    if (piece74.tryInteract() || livingWorld.tryInspectNpc()) return;
    const prompt = survivalStations.getActivePrompt(); if (!prompt) return;
    if (prompt.id === 'oddjob_pickup') survivalSystem.pickupCrate();
    else if (prompt.id === 'oddjob_drop') survivalSystem.dropCrateDelivery();
    else survivalModal.open(prompt.id);
  };
  const survivalHud = new SurvivalHUD(container, triggerStationInteract);
  const healthBar = new HealthBarUI(container, () => { healthSystem.respawn(); survivalSystem.resetTransientState(); });
  const unsubscribeSurvivalHud = survivalSystem.subscribe((snap) => survivalHud.updateSnapshot(snap));
  const unsubscribeHealthHud = healthSystem.subscribe((snap) => healthBar.update(snap));
  const activeProfile = () => aviation.isFlying ? 'aeroplane' : vehicles.isDriving ? 'car' : 'onFoot';
  const spyLogbook = new SpyLogbookUI(container, memoryStore, {
    externalToggle: true,
    onOpenControls: () => { layoutCustomizer.open(activeProfile()); },
    onReset: () => {
      playerController.standUp(); combatWiring.reset(); piece84.reset(); survivalModal.close(); aviation.reset(); vehicles.reset(); survivalSystem.resetTransientState();
      healthSystem.reset(); livingWorld.clock.syncRealTime(); movementHook.syncBaseline(playerController.state);
    },
  });
  const miniMap = new MiniMapUI(
    container, playerController.obstacles,
    () => { spyLogbook.close(); survivalModal.close(); miniMap.closeFullMap(); vehicles.closeOverlay(); aviation.closeOverlay(); layoutCustomizer.open(activeProfile()); },
    {
      getNpcBlips: () => livingWorld.getNpcBlips(), getOfficeOpen: () => livingWorld.isOfficeOpen(),
      getCafeteriaOpen: () => livingWorld.isCafeteriaOpen(), getVehicleBlips: () => vehicles.getVehicleBlips(),
      getLessonBeacon: () => vehicles.getLessonBeacon(), getAirMapData: () => aviation.getAirMapData(),
    },
  );
  const piece83 = new Piece83Wiring(container, engine.scene, memoryStore, miniMap.getMiniMapElement(), piece74, livingWorld, playerController, aviation, isOverlayOpen, (t, w) => survivalSystem.showTransientFeedback(t, w));
  livingWorld.attachTopBarActions(spyLogbook.getToggleButton(), miniMap.getSettingsButton());
  const hudTargets = {
    minimapEl: miniMap.getMiniMapElement(), hpBarEl: healthBar.getElement(), survivalHudEl: survivalHud.getElement(),
    topBarEl: livingWorld.getTopBarElement(), statusCardEl: touchControls.getStatusElement(), debugHudEl: debugHud.getElement(), useBtnEl: survivalHud.getUseButton(),
  };
  const unsubscribeLayouts = layoutStore.subscribe((orientation, layouts) => {
    const ori = layouts[orientation];
    touchControls.applyLayout(ori.onFoot); combatWiring.applyLayout(ori.onFoot.punch); survivalHud.applyUseButtonLayout(ori.onFoot.use);
    vehicles.applyCarLayout(ori.car); aviation.applyAeroplaneLayout(ori.aeroplane); piece83.applyLayout(ori); piece84.applyLayout(ori);
    applyHudLayout(hudTargets, ori.hud, ori.onFoot.use, layoutStore.getShowFps());
  });
  livingWorld.bindJumpRedraw(() => {
    livingWorld.syncStatic(playerController.state);
    vehicles.setNightGlow(livingWorld.atmosphere.nightGlow); aviation.setNightGlow(livingWorld.atmosphere.nightGlow);
    survivalHud.updatePrompt(pickActivePrompt());
    miniMap.forceRedraw(playerController.state.position.x, playerController.state.position.z, thirdPersonCamera.yaw, survivalSystem.isCarryingCrate());
  });
  const handleInteractKey = (e: KeyboardEvent): void => {
    if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat && !isOverlayOpen()) {
      if (aviation.isFlying) { if (e.code === 'KeyF') aviation.exit(playerController.state.position); }
      else if (vehicles.isDriving) vehicles.exit(playerController.state.position);
      else if (e.code === 'KeyE' && !piece74.tryHandleInteractKeyE()) triggerStationInteract();
    }
  };
  window.addEventListener('keydown', handleInteractKey);
  let pendingCrouchRestore = false; let pendingProneRestore = false; let disposed = false;
  const syncVisuals = (): void => {
    survivalHud.setCodename(memoryStore.data.profile.codename);
    playerModel.update(0.016, playerController.state);
    survivalStations.update(0.016, playerController.state, survivalSystem.isCarryingCrate());
    livingWorld.syncStatic(playerController.state);
    vehicles.setNightGlow(livingWorld.atmosphere.nightGlow); aviation.setNightGlow(livingWorld.atmosphere.nightGlow);
    piece74.update(vehicles.isDriving || aviation.isFlying); piece84.update(0.016, playerController.state.position, vehicles.isDriving || aviation.isFlying);
    survivalHud.updatePrompt(pickActivePrompt()); thirdPersonCamera.snap(playerController.state);
    drivingTrack.update(engine.camera); survivalStations.updateLabels(engine.camera);
    touchControls.updateHUD(playerController.state, aviation.getActiveKind() ?? vehicles.getActiveKind());
    miniMap.forceRedraw(playerController.state.position.x, playerController.state.position.z, thirdPersonCamera.yaw, survivalSystem.isCarryingCrate());
  };
  syncVisuals();
  void memoryStore.load().then((memory) => {
    if (disposed) return;
    if (memory.graphicsQuality) engine.setGraphicsQuality(memory.graphicsQuality);
    livingWorld.applySavedMemory(memory, playerController.state); piece83.onMemoryLoaded();
    if (!movementHook.hasUserActed) {
      const flags = movementHook.restoreSavedPose(playerController.state, memory.lastPose, (yaw) => { thirdPersonCamera.yaw = yaw; });
      pendingCrouchRestore = flags.crouchPressed; pendingProneRestore = flags.pronePressed;
    }
    syncVisuals();
  });
  engine.onUpdate((deltaSeconds) => {
    const input = touchControls.consumeInput();
    if (isOverlayOpen()) { piece74.update(true); piece83.update(deltaSeconds, vehicles.isDriving || aviation.isFlying); debugHud.update(deltaSeconds); return; }
    if (pendingCrouchRestore || pendingProneRestore) {
      input.crouchPressed = input.crouchPressed || pendingCrouchRestore; input.pronePressed = input.pronePressed || pendingProneRestore;
      pendingCrouchRestore = false; pendingProneRestore = false;
    }
    if (input.lookDeltaX !== 0 || input.lookDeltaY !== 0) thirdPersonCamera.addLookDelta(input.lookDeltaX, input.lookDeltaY);
    thirdPersonCamera.setLookHeld(touchControls.isLookDragging);
    const inCraft = vehicles.isDriving || aviation.isFlying;
    thirdPersonCamera.setAiming(!inCraft && input.aiming);
    if (!inCraft) {
      if (survivalSystem.isCarryingCrate() || !survivalSystem.canSprint()) input.sprint = false;
      if (!survivalSystem.canJump()) input.jumpPressed = false;
      const speedScale = survivalSystem.getSpeedMultiplier();
      const rawMag = Math.hypot(input.moveX, input.moveY);
      if (rawMag > 0.08 && speedScale < 0.999) {
        const factor = Math.max(0.09, Math.min(rawMag, 1) * speedScale) / rawMag;
        input.moveX *= factor; input.moveY *= factor;
      }
      playerController.update(deltaSeconds, input, thirdPersonCamera.yaw);
    }
    combatWiring.update(deltaSeconds, inCraft);
    if (!inCraft) playerModel.update(deltaSeconds, playerController.state);
    vehicles.setNightGlow(livingWorld.atmosphere.nightGlow); aviation.setNightGlow(livingWorld.atmosphere.nightGlow);
    if (!aviation.isFlying) vehicles.update(deltaSeconds, playerController.state, engine.camera);
    aviation.update(deltaSeconds, playerController.state, engine.camera);
    survivalSystem.update(deltaSeconds, playerController.state);
    healthSystem.update(deltaSeconds, survivalSystem.getIllnessSeconds());
    survivalStations.update(deltaSeconds, playerController.state, survivalSystem.isCarryingCrate());
    if (!aviation.isFlying) movementHook.update(deltaSeconds, playerController.state);
    thirdPersonCamera.update(deltaSeconds, playerController.state);
    livingWorld.update(deltaSeconds, playerController.state, engine.camera);
    drivingTrack.update(engine.camera); piece74.update(inCraft); piece83.update(deltaSeconds, inCraft); piece84.update(deltaSeconds, playerController.state.position, inCraft);
    survivalHud.updatePrompt(pickActivePrompt());
    survivalHud.setDoorFeedback(aviation.getNoticeText() || vehicles.getNoticeText() || livingWorld.getDoorFeedback());
    survivalStations.updateLabels(engine.camera);
    touchControls.updateHUD(playerController.state, aviation.getActiveKind() ?? vehicles.getActiveKind());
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
      piece84, piece83, combatWiring, piece74, aviation, vehicles, drivingTrack, expandedTown, livingWorld, layoutCustomizer, miniMap, healthBar, healthSystem, layoutStore,
      survivalModal, survivalHud, survivalSystem, survivalStations, spyLogbook, memoryStore,
      touchControls, thirdPersonCamera, playerController, playerModel, debugHud, testGround, engine,
    ];
    for (let i = 0; i < disposables.length; i += 1) disposables[i].dispose();
  });
}
bootstrap();
