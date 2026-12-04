// Nachbearbeitung des Bildes: Helles strahlt weich über, die Ränder dunkeln leicht ab,
// und ein feines Korn nimmt dem Bild die Glätte.

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const ABSCHLUSS = {
  name: 'Abschluss',
  uniforms: {
    tDiffuse: { value: null },
    uZeit: { value: 0 },
    uRand: { value: 0.34 },
    uKorn: { value: 0.022 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uZeit;
    uniform float uRand;
    uniform float uKorn;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 q = vUv - 0.5;
      c.rgb *= 1.0 - uRand * smoothstep(0.32, 0.86, length(q * vec2(1.0, 1.15)));
      gl_FragColor = vec4(c.rgb, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float n = fract(sin(dot(gl_FragCoord.xy + fract(uZeit) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
      gl_FragColor.rgb += (n - 0.5) * uKorn;
    }`,
};

export class Nachbild {
  private composer: EffectComposer;
  private ende: ShaderPass;
  private durchgang: RenderPass;

  /** Nicht jedes Gerät kann in hellen Zwischenbildern rechnen. Dann bleibt die Nachbearbeitung aus. */
  static moeglich(renderer: THREE.WebGLRenderer): boolean {
    return renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  }

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, kamera: THREE.Camera, glaettung: number) {
    const g = renderer.getDrawingBufferSize(new THREE.Vector2());
    const ziel = new THREE.WebGLRenderTarget(Math.max(1, g.x), Math.max(1, g.y), { type: THREE.HalfFloatType, samples: glaettung });
    this.composer = new EffectComposer(renderer, ziel);
    this.durchgang = new RenderPass(scene, kamera);
    this.composer.addPass(this.durchgang);
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(g.x, g.y), 0.42, 0.72, 0.95));
    this.ende = new ShaderPass(ABSCHLUSS);
    this.composer.addPass(this.ende);
  }

  /** Stellt die Kantenglättung ein (Zahl der Abtastpunkte je Bildpunkt, 0 = aus). */
  glaettung(punkte: number): void {
    for (const ziel of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      if (ziel.samples === punkte) continue;
      ziel.samples = punkte;
      ziel.dispose();
    }
  }

  /** Beim Wechsel der Landschaft wird eine andere Szene gezeichnet. */
  szene(s: THREE.Scene): void {
    this.durchgang.scene = s;
  }

  groesse(breite: number, hoehe: number, pixel: number): void {
    this.composer.setPixelRatio(pixel);
    this.composer.setSize(breite, hoehe);
  }

  male(zeit: number): void {
    this.ende.uniforms.uZeit.value = zeit;
    this.composer.render();
  }
}
