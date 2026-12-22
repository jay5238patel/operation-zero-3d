import './style.css';
import { Engine } from './core/Engine';
import { TestGround } from './world/TestGround';
import { DebugHUD } from './ui/DebugHUD';
import { PlayerModel } from './player/PlayerModel';
import { PlayerController } from './player/PlayerController';
import { ThirdPersonCamera } from './camera/ThirdPersonCamera';
import { TouchControls } from './ui/TouchControls';
import { MemoryStore } from './memory/MemoryStore';
import { MovementMemoryHook } from './memory/MovementMemoryHook';
import { SpyLogbookUI } from './ui/SpyLogbookUI';

function bootstrap(): void {
  const container = document.getElementById('app');
  if (!container) {
    throw new Error('Missing #app mount container.');
  }

  const engine = new Engine({ container });
  const testGround = new TestGround(engine.scene);
  const debugHud = new DebugHUD(container);

  const playerModel = new PlayerModel();
  engine.scene.add(playerModel.group);

  const playerController = new PlayerController(testGround.group);
  const thirdPersonCamera = new ThirdPersonCamera(engine.camera, playerController.obstacles);
  const touchControls = new TouchControls(container);

  const memoryStore = new MemoryStore();
  const movementHook = new MovementMemoryHook(memoryStore);
  const spyLogbook = new SpyLogbookUI(container, memoryStore, {
    onReset: () => movementHook.syncBaseline(playerController.state),
  });

  // Pre-allocated flags so restored stance applies cleanly without modifying PlayerController
  let pendingCrouchRestore = false;
  let pendingProneRestore = false;
  let disposed = false;

  playerModel.update(0.016, playerController.state);
  thirdPersonCamera.snap(playerController.state);
  touchControls.updateHUD(playerController.state);

  void memoryStore.load().then((memory) => {
    if (disposed || movementHook.hasUserActed) return;
    const flags = movementHook.restoreSavedPose(
      playerController.state,
      memory.lastPose,
      (yaw) => {
        thirdPersonCamera.yaw = yaw;
      },
    );
    pendingCrouchRestore = flags.crouchPressed;
    pendingProneRestore = flags.pronePressed;
    playerModel.update(0.016, playerController.state);
    thirdPersonCamera.snap(playerController.state);
    touchControls.updateHUD(playerController.state);
  });

  engine.onUpdate((deltaSeconds) => {
    const input = touchControls.consumeInput();

    if (spyLogbook.isOpen()) {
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

    playerController.update(deltaSeconds, input, thirdPersonCamera.yaw);
    movementHook.update(deltaSeconds, playerController.state);
    playerModel.update(deltaSeconds, playerController.state);
    thirdPersonCamera.update(deltaSeconds, playerController.state);
    touchControls.updateHUD(playerController.state);
    debugHud.update(deltaSeconds);
  });

  const handleVisibilityChange = (): void => {
    if (document.hidden) {
      void memoryStore.flush(true);
    }
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  engine.start();

  window.addEventListener('beforeunload', () => {
    disposed = true;
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    void memoryStore.flush(true);
    spyLogbook.dispose();
    memoryStore.dispose();
    touchControls.dispose();
    thirdPersonCamera.dispose();
    playerController.dispose();
    playerModel.dispose();
    debugHud.dispose();
    testGround.dispose();
    engine.dispose();
  });
}

bootstrap();

