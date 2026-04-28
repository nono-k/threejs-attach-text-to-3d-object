import * as THREE from 'three';
import { PerspectiveCamera, Controls, OrthographicCamera } from './core/Camera';
import { Three } from './core/Three';
import { Gui } from './Gui';

import vertex from './shaders/vertex.glsl?raw';
import fragment from './shaders/fragment.glsl?raw';

export class App extends Three {
  private readonly camera: PerspectiveCamera;
  // private readonly camera: OrthographicCamera;
  private cube!: THREE.Mesh;

  private readonly Size = 1.25;
  private readonly half = this.Size / 2;
  private readonly divisions = 5;

  private sprites: THREE.Sprite[] = [];
  private posCube: THREE.Vector3[] = [];
  private posSphere: THREE.Vector3[] = [];
  private posPyramid: THREE.Vector3[] = [];

  private progress = 0;
  private targetProgress = 0;
  private state = 0;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);

    this.camera = new PerspectiveCamera();
    // this.camera = new OrthographicCamera();
    new Controls(this.renderer, this.camera);

    this.init();
    this.createGeometry();

    this.setGui();

    window.addEventListener('resize', this.resize.bind(this));
    this.renderer.setAnimationLoop(this.animate.bind(this));

    window.addEventListener('click', () => {
      this.state = (this.state + 1) % 3;

      if (this.state === 0) this.targetProgress = 0;     // cube
      if (this.state === 1) this.targetProgress = 0.5;   // sphere
      if (this.state === 2) this.targetProgress = 1.0;   // pyramid
    });
  }

  private init() {
  }

  private createGeometry() {
    const geometry = new THREE.BoxGeometry(this.Size, this.Size, this.Size);
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      wireframe: true,
      uniforms: {
        uTime: { value: 0 },
      }
    });

    this.cube = new THREE.Mesh(geometry, material);
    this.scene.add(this.cube);

    const createTextSprite = (text: string) => {
    const canvas = document.createElement('canvas');
    const s = 256;
    canvas.width = s;
    canvas.height = s;

    const ctx = canvas.getContext('2d')!;

    // 背景透明
    ctx.clearRect(0, 0, s, s);

    // ===== 発光色 =====
    const color = '#143731';

    // ===== グロー（外側） =====
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 40;

    ctx.fillText(text, s / 2, s / 2);

    // ===== コア（中心を少し強く） =====
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2a7a6b'; // 少し明るく（重要）
    ctx.fillText(text, s / 2, s / 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;

    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,

      // 🔥 発光のキモ
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const sprite = new THREE.Sprite(material);
    sprite.scale.set(0.15, 0.15, 1);

    return sprite;
  };

    const innerDiv = 5;

    for (let z = 0; z < innerDiv; z++) {
      for (let y = 0; y < innerDiv; y++) {
        for (let x = 0; x < innerDiv; x++) {

          const sprite = createTextSprite(`Cube`);

          const px = (x / (innerDiv - 1) - 0.5) * this.Size;
          const py = (y / (innerDiv - 1) - 0.5) * this.Size;
          const pz = (z / (innerDiv - 1) - 0.5) * this.Size;

          const cubePos = new THREE.Vector3(px, py, pz);

          this.posCube.push(cubePos);
          this.sprites.push(sprite);

          // --- sphere ---
          const r = this.Size * 0.8;
          const dir = cubePos.clone();

          if (dir.length() < 0.0001) {
            dir.set(Math.random(), Math.random(), Math.random());
          }

          dir.normalize();
          this.posSphere.push(dir.multiplyScalar(r));

          // --- pyramid（正しい版） ---
          const size = this.Size * 0.8;

          const verts = [
            new THREE.Vector3(0, size, 0),
            new THREE.Vector3(-size, -size, size),
            new THREE.Vector3(size, -size, size),
            new THREE.Vector3(0, -size, -size),
          ];

          // 面を選ぶ（均等にしたいなら i % 4）
          const face = Math.floor(Math.random() * 4);

          const a = verts[face];
          const b = verts[(face + 1) % 4];
          const c = verts[(face + 2) % 4];

          // バリセントリック座標
          let u = Math.random();
          let v = Math.random();

          if (u + v > 1) {
            u = 1 - u;
            v = 1 - v;
          }

          const p = new THREE.Vector3()
            .addScaledVector(a, 1 - u - v)
            .addScaledVector(b, u)
            .addScaledVector(c, v);

          this.posPyramid.push(p);

          sprite.position.copy(cubePos);

          this.scene.add(sprite);
        }
      }
    }
    // this.cube.rotation.set(0.5, 0.5, -0.25);
    this.cube.rotation.set(0.0, Math.PI * 0.5, 0.25);
  }

  private setGui() {
    const PARAMS = {
      zPos: this.camera.position.z,
    };

    const pane = new Gui();
    pane.addBinding(PARAMS, 'zPos', { min: 0, max: 10 });

    pane.on('change', () => {
      this.camera.position.z = PARAMS.zPos;
    });
  }

  private animate() {
    const delta = this.clock.getDelta();

    // this.cube.rotation.x += delta * 0.5;
    this.cube.rotation.y += delta * 0.12;
    this.cube.rotation.z += delta * 0.15;

    this.progress += (this.targetProgress - this.progress) * 0.08;

    for (let i = 0; i < this.sprites.length; i++) {
      const sprite = this.sprites[i];

      let pos = new THREE.Vector3();

      if (this.progress < 0.5) {
        const t = this.progress * 2;
        pos.lerpVectors(this.posCube[i], this.posSphere[i], t);
      } else {
        const t = (this.progress - 0.5) * 2;
        pos.lerpVectors(this.posSphere[i], this.posPyramid[i], t);
      }

      sprite.position.copy(pos);
      // sprite.lookAt(0, 0, 0);
      sprite.rotation.y += delta * 0.12;
      sprite.rotation.z += delta * 0.15;
    }

    this.renderer.render(this.scene, this.camera);
  }

  private resize() {
    this.camera.update();
  }
}

const app = new App(document.getElementById('webgl') as HTMLCanvasElement);

window.addEventListener('beforeunload', () => {
  app.dispose();
});