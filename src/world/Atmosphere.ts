import * as THREE from 'three';
import { DAYLIGHT_PALETTES, type DaylightPhase } from './DaylightPalettes';

const SKY_VERT = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunGlow;
uniform vec3 uSunDir;
uniform float uNightFactor;
varying vec3 vWorldDir;

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = clamp(dir.y, 0.0, 1.0);
  float grad = pow(h, 0.58);
  vec3 col = mix(uHorizon, uZenith, grad);

  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  float haloPower = mix(10.0, 28.0, uNightFactor);
  float halo = pow(sunDot, haloPower) * mix(0.45, 0.25, uNightFactor);
  float disc = smoothstep(0.9965, 0.9992, sunDot) * mix(1.0, 0.72, uNightFactor);
  col += uSunGlow * (halo + disc * 0.95);

  if (dir.y < 0.0) {
    col = mix(uHorizon, uHorizon * 0.72, clamp(-dir.y * 4.0, 0.0, 1.0));
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Owns renderer tone-mapping/shadows, procedural sky gradient dome, fog, and sun/hemisphere lighting. */
export class Atmosphere {
  public readonly group = new THREE.Group();
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly sunLight: THREE.DirectionalLight;
  public nightGlow = 0;

  private readonly scene: THREE.Scene;
  private readonly skyGeo: THREE.SphereGeometry;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly skyMesh: THREE.Mesh;
  private readonly fog: THREE.Fog;
  private readonly bgColor: THREE.Color;
  private readonly targetSunDir = new THREE.Vector3(24, 36, 20).normalize();
  private readonly currentSunDir = new THREE.Vector3(24, 36, 20).normalize();
  private readonly sunOffset = new THREE.Vector3(24, 36, 20);
  private readonly focusPos = new THREE.Vector3(0, 0, 0);
  private indoorDimFactor = 1;
  private targetIndoorDim = 1;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, initialPhase: DaylightPhase = 'Day') {
    this.scene = scene;
    this.group.name = 'WorldAtmosphere';

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;

    const pal = DAYLIGHT_PALETTES[initialPhase];
    this.bgColor = pal.horizon.clone();
    this.fog = new THREE.Fog(pal.horizon.getHex(), 52, 165);
    scene.background = this.bgColor;
    scene.fog = this.fog;

    this.skyGeo = new THREE.SphereGeometry(680, 20, 14);
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: pal.zenith.clone() },
        uHorizon: { value: pal.horizon.clone() },
        uSunGlow: { value: pal.sunGlow.clone() },
        uSunDir: { value: this.currentSunDir.clone() },
        uNightFactor: { value: pal.nightGlow },
      },
    });
    this.skyMesh = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyMesh.name = 'SkyGradientDome';
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -10;
    this.group.add(this.skyMesh);

    this.hemiLight = new THREE.HemisphereLight(pal.hemiSky.getHex(), pal.hemiGround.getHex(), pal.hemiIntensity);
    this.hemiLight.position.set(0, 48, 0);
    this.group.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(pal.sunColor.getHex(), pal.sunIntensity);
    this.sunLight.position.set(pal.sunX, pal.sunY, pal.sunZ);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(512, 512);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 88;
    const frustumHalf = 20;
    this.sunLight.shadow.camera.left = -frustumHalf;
    this.sunLight.shadow.camera.right = frustumHalf;
    this.sunLight.shadow.camera.top = frustumHalf;
    this.sunLight.shadow.camera.bottom = -frustumHalf;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.018;
    this.group.add(this.sunLight, this.sunLight.target);

    this.applyPhase(initialPhase, 1);
    scene.add(this.group);
  }

  public setIndoorDimFactor(factor: number): void {
    this.targetIndoorDim = Math.min(Math.max(factor, 0.2), 1);
  }

  public applyPhase(phase: DaylightPhase, alpha: number): void {
    const pal = DAYLIGHT_PALETTES[phase];
    const t = Math.min(Math.max(alpha, 0), 1);

    this.bgColor.lerp(pal.horizon, t);
    this.fog.color.lerp(pal.horizon, t);
    this.skyMat.uniforms.uZenith.value.lerp(pal.zenith, t);
    this.skyMat.uniforms.uHorizon.value.lerp(pal.horizon, t);
    this.skyMat.uniforms.uSunGlow.value.lerp(pal.sunGlow, t);

    this.indoorDimFactor += (this.targetIndoorDim - this.indoorDimFactor) * Math.min(1, t * 2.5 + 0.12);
    this.hemiLight.color.lerp(pal.hemiSky, t);
    this.hemiLight.groundColor.lerp(pal.hemiGround, t);
    const targetHemi = pal.hemiIntensity * this.indoorDimFactor;
    this.hemiLight.intensity += (targetHemi - this.hemiLight.intensity) * Math.min(1, t * 2 + 0.15);

    this.sunLight.color.lerp(pal.sunColor, t);
    const targetSun = pal.sunIntensity * (this.indoorDimFactor < 0.9 ? 0.52 + this.indoorDimFactor * 0.48 : 1);
    this.sunLight.intensity += (targetSun - this.sunLight.intensity) * Math.min(1, t * 2 + 0.15);
    this.sunOffset.x += (pal.sunX - this.sunOffset.x) * t;
    this.sunOffset.y += (pal.sunY - this.sunOffset.y) * t;
    this.sunOffset.z += (pal.sunZ - this.sunOffset.z) * t;
    this.sunLight.position.set(
      this.focusPos.x + this.sunOffset.x,
      this.sunOffset.y,
      this.focusPos.z + this.sunOffset.z,
    );

    this.targetSunDir.set(pal.sunX, pal.sunY, pal.sunZ).normalize();
    this.currentSunDir.lerp(this.targetSunDir, t).normalize();
    this.skyMat.uniforms.uSunDir.value.copy(this.currentSunDir);

    this.nightGlow += (pal.nightGlow - this.nightGlow) * t;
    this.skyMat.uniforms.uNightFactor.value = this.nightGlow;
  }

  /** Keeps the 512x512 shadow map tightly centered on the player (snapped to 0.5m to reduce shimmer). */
  public followPlayer(playerPos: THREE.Vector3): void {
    const sx = Math.round(playerPos.x * 2) * 0.5;
    const sz = Math.round(playerPos.z * 2) * 0.5;
    if (sx !== this.focusPos.x || sz !== this.focusPos.z) {
      this.focusPos.set(sx, 0, sz);
      this.sunLight.target.position.set(sx, 0, sz);
      this.sunLight.target.updateMatrixWorld();
      this.sunLight.position.set(sx + this.sunOffset.x, this.sunOffset.y, sz + this.sunOffset.z);
    }
  }

  public followCamera(camera: THREE.Camera): void {
    this.skyMesh.position.copy(camera.position);
  }

  public setAirborneView(airborne: boolean, altitudeM: number): void {
    const t = airborne ? Math.min(1, Math.max(0.3, altitudeM / 42)) : 0;
    this.fog.near = 52 + t * 115;
    this.fog.far = 165 + t * 380;
  }

  public dispose(): void {
    this.group.removeFromParent();
    this.skyGeo.dispose();
    this.skyMat.dispose();
    if (this.scene.fog === this.fog) this.scene.fog = null;
  }
}
