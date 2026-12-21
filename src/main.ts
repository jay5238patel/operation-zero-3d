import './style.css';
import { Engine } from './core/Engine';
import { TestGround } from './world/TestGround';
import { DebugHUD } from './ui/DebugHUD';

function bootstrap(): void {
  const container = document.getElementById('app');
  if (!container) {
    throw new Error('Missing #app mount container.');
  }

  const engine = new Engine({ container });
  const testGround = new TestGround(engine.scene);
  const debugHud = new DebugHUD(container);

  engine.onUpdate((deltaSeconds) => {
    debugHud.update(deltaSeconds);
  });

  engine.start();

  window.addEventListener('beforeunload', () => {
    debugHud.dispose();
    testGround.dispose();
    engine.dispose();
  });
}

bootstrap();
