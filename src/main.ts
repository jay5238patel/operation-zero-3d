import './style.css';
import { Engine } from './core/Engine';
import { TestGround } from './world/TestGround';
import { DebugHUD } from './ui/DebugHUD';
import { PlayerModel } from './player/PlayerModel';
import { PlayerController } from './player/PlayerController';
import { ThirdPersonCamera } from './camera/ThirdPersonCamera';
import { TouchControls } from './ui/TouchControls';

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

  playerModel.update(0.016, playerController.state);
  thirdPersonCamera.snap(playerController.state);
  touchControls.updateHUD(playerController.state);

  engine.onUpdate((deltaSeconds) => {
    const input = touchControls.consumeInput();
    if (input.lookDeltaX !== 0 || input.lookDeltaY !== 0) {
      thirdPersonCamera.addLookDelta(input.lookDeltaX, input.lookDeltaY);
    }
    thirdPersonCamera.setAiming(input.aiming);

    playerController.update(deltaSeconds, input, thirdPersonCamera.yaw);
    playerModel.update(deltaSeconds, playerController.state);
    thirdPersonCamera.update(deltaSeconds, playerController.state);
    touchControls.updateHUD(playerController.state);
    debugHud.update(deltaSeconds);
  });

  engine.start();

  window.addEventListener('beforeunload', () => {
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
