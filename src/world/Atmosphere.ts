import * as THREE from 'three';
import { CelestialSky, type CelestialState } from './CelestialSky';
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
  float grad = pow(h, 0.56);
  vec3 col = mix(uHorizon, uZenith, grad);

  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  float haloPower = mix(8.0, 22.0, uNightFactor);
  float halo = pow(sunDot, haloPower) * mix(0.42, 0.2, uNightFactor);
  col += uSunGlow * halo;

  if (dir.y < 0.0) {
    float below = smoothstep(0.0, -0.35, dir.y);
    col = mix(uHorizon, uHorizon * mix(0.88, 0.78, uNightFactor), below);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Owns renderer tone-mapping/shadows, procedural sky dome, animated Sun/Moon/Stars, FogExp2 horizon fade, and lighting. */
export class Atmosphere {
  public readonly group = new THREE.Group();
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly celestial: CelestialSky;
  public nightGlow = 0;

  private readonly scene: THREE.Scene;
  private readonly skyGeo: THREE.SphereGeometry;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly skyMesh: THREE.Mesh;
  private readonly fog: THREE.FogExp2;
  private readonly bgColor: THREE.Color;
  private readonly currentSunDir = new THREE.Vector3(24, 36, 20).normalize();
  private readonly sunOffset = new THREE.Vector3(24, 36, 20);
  private readonly focusPos = new THREE.Vector3(0, 0, 0);
  private indoorDimFactor = 1;
  private targetIndoorDim = 1;
  private hasClockSync = false;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, initialPhase: DaylightPhase = 'Day') {
    this.scene = scene;
    this.group.name = 'WorldAtmosphere';

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;

    const pal = DAYLIGHT_PALETTES[initialPhase];
    this.bgColor = pal.horizon.clone();
    this.fog = new THREE.FogExp2(pal.horizon.getHex(), 0.0056);
    scene.background = this.bgColor;
    scene.fog = this.fog;

    this.skyGeo = new THREE.SphereGeometry(760, 20, 14);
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

    this.celestial = new CelestialSky(this.group);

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

  public getCelestialState(): Readonly<CelestialState> {
    return this.celestial.state;
  }

  public setIndoorDimFactor(factor: number): void {
    this.targetIndoorDim = Math.min(Math.max(factor, 0.35), 1);
  }

  public syncClockTime(hour: number, minute: number, second: number): void {
    this.hasClockSync = true;
    this.celestial.syncTime(hour, minute, second, this.bgColor);
    const cs = this.celestial.state;
    const dist = 42;
    this.sunOffset.set(cs.lightDir.x * dist, Math.max(8, cs.lightDir.y * dist), cs.lightDir.z * dist);
    this.sunLight.position.set(this.focusPos.x + this.sunOffset.x, this.sunOffset.y, this.focusPos.z + this.sunOffset.z);
    this.currentSunDir.copy(cs.lightDir);
    this.skyMat.uniforms.uSunDir.value.copy(cs.sunDir);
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
    const targetSun = pal.sunIntensity * (this.indoorDimFactor < 0.9 ? 0.56 + this.indoorDimFactor * 0.44 : 1);
    this.sunLight.intensity += (targetSun - this.sunLight.intensity) * Math.min(1, t * 2 + 0.15);

    if (!this.hasClockSync) {
      this.sunOffset.x += (pal.sunX - this.sunOffset.x) * t;
      this.sunOffset.y += (pal.sunY - this.sunOffset.y) * t;
      this.sunOffset.z += (pal.sunZ - this.sunOffset.z) * t;
      this.currentSunDir.set(this.sunOffset.x, this.sunOffset.y, this.sunOffset.z).normalize();
      this.skyMat.uniforms.uSunDir.value.copy(this.currentSunDir);
    }
    this.sunLight.position.set(this.focusPos.x + this.sunOffset.x, this.sunOffset.y, this.focusPos.z + this.sunOffset.z);

    this.nightGlow += (pal.nightGlow - this.nightGlow) * t;
    this.skyMat.uniforms.uNightFactor.value = this.nightGlow;
  }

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
    this.celestial.followCamera(camera.position);
  }

  public setAirborneView(airborne: boolean, altitudeM: number): void {
    const t = airborne ? Math.min(1, Math.max(0.2, altitudeM / 55)) : 0;
    this.fog.density = 0.0056 - t * 0.0033;
  }

  public dispose(): void {
    this.celestial.dispose();
    this.group.removeFromParent();
    this.skyGeo.dispose();
    this.skyMat.dispose();
    if (this.scene.fog === this.fog) this.scene.fog = null;
  }
}
