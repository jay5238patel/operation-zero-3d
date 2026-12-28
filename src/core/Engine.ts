import * as THREE from 'three';

import {
  loadGraphicsQuality,
  resolveAntialias,
  resolvePixelRatio,
  resolveShadowMapType,
  saveGraphicsQuality,
  type GraphicsQuality,
} from './GraphicsSettings';

export type UpdateCallback = (deltaSeconds: number, elapsedSeconds: number) => void;

export interface EngineOptions {
  container: HTMLElement;
  maxPixelRatio?: number;
  maxDeltaSeconds?: number;
  fov?: number;
  near?: number;
  far?: number;
}

const DEFAULT_MAX_PIXEL_RATIO = 1.5;
const DEFAULT_MAX_DELTA_SECONDS = 0.05;

export class Engine {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly initialAntialias: boolean;

  private readonly container: HTMLElement;
  private readonly maxPixelRatio: number;
  private readonly maxDeltaSeconds: number;
  private readonly updateCallbacks = new Set<UpdateCallback>();

  private graphicsQuality: GraphicsQuality;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedSeconds = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private orientationTimer: number | null = null;

  constructor(options: EngineOptions) {
    this.container = options.container;
    this.maxPixelRatio = options.maxPixelRatio ?? DEFAULT_MAX_PIXEL_RATIO;
    this.maxDeltaSeconds = options.maxDeltaSeconds ?? DEFAULT_MAX_DELTA_SECONDS;
    this.graphicsQuality = loadGraphicsQuality();

    const { width, height } = this.measureContainer();

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      options.fov ?? 60,
      width / Math.max(height, 1),
      options.near ?? 0.35,
      options.far ?? 320,
    );
    this.camera.position.set(14, 9.5, 18);
    this.camera.lookAt(0, 1.2, 0);

    this.initialAntialias = resolveAntialias(this.graphicsQuality);
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.initialAntialias,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(resolvePixelRatio(this.graphicsQuality), this.maxPixelRatio));
    this.renderer.setSize(width, height, true);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = resolveShadowMapType(this.graphicsQuality);

    this.container.appendChild(this.renderer.domElement);

    window.addEventListener('resize', this.handleResize, { passive: true });
    window.addEventListener('orientationchange', this.handleOrientationChange, { passive: true });
    window.visualViewport?.addEventListener('resize', this.handleResize, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  public getGraphicsQuality(): GraphicsQuality {
    return this.graphicsQuality;
  }

  public setGraphicsQuality(quality: GraphicsQuality): { antialiasPendingReload: boolean } {
    this.graphicsQuality = quality;
    saveGraphicsQuality(quality);
    this.renderer.shadowMap.type = resolveShadowMapType(quality);
    this.renderer.shadowMap.needsUpdate = true;
    this.handleResize();
    const desiredAA = resolveAntialias(quality);
    return { antialiasPendingReload: desiredAA !== this.initialAntialias };
  }

  public onUpdate(callback: UpdateCallback): () => void {
    this.updateCallbacks.add(callback);
    return () => {
      this.updateCallbacks.delete(callback);
    };
  }

  public start(): void {
    if (this.rafId !== null || this.disposed) {
      return;
    }
    this.lastTimestamp = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(): void {
    this.handleResize();
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.stop();
    if (this.orientationTimer !== null) {
      window.clearTimeout(this.orientationTimer);
      this.orientationTimer = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.updateCallbacks.clear();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private measureContainer(): { width: number; height: number } {
    const rawWidth =
      this.container.clientWidth || window.visualViewport?.width || window.innerWidth;
    const rawHeight =
      this.container.clientHeight || window.visualViewport?.height || window.innerHeight;
    return {
      width: Math.max(Math.round(rawWidth), 1),
      height: Math.max(Math.round(rawHeight), 1),
    };
  }

  private readonly handleOrientationChange = (): void => {
    this.handleResize();
    if (this.orientationTimer !== null) {
      window.clearTimeout(this.orientationTimer);
    }
    this.orientationTimer = window.setTimeout(() => {
      this.orientationTimer = null;
      this.handleResize();
    }, 150);
  };

  private readonly handleResize = (): void => {
    if (this.disposed) {
      return;
    }
    const { width, height } = this.measureContainer();
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(resolvePixelRatio(this.graphicsQuality), this.maxPixelRatio));
    this.renderer.setSize(width, height, true);
  };

  private readonly tick = (timestamp: number): void => {
    if (this.disposed) {
      return;
    }

    const rawDelta = (timestamp - this.lastTimestamp) * 0.001;
    this.lastTimestamp = timestamp;
    const deltaSeconds = Math.min(Math.max(rawDelta, 0), this.maxDeltaSeconds);
    this.elapsedSeconds += deltaSeconds;

    for (const callback of this.updateCallbacks) {
      callback(deltaSeconds, this.elapsedSeconds);
    }

    this.renderer.render(this.scene, this.camera);
    this.rafId = window.requestAnimationFrame(this.tick);
  };
}
