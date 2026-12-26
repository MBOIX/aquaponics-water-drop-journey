import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { surfaceTone } from '../src/surfaces.js';

const BOUNCES = 4, SUN_SPREAD = 0.012, LEAF_TRANSMISSION = 0.3;
/** Semis de très petits objets (billes, gravier, brins d'herbe) : leur support, de même teinte, suffit à la lumière. */
const isScatter = (o) => o.isInstancedMesh && o.count > 800;
const castsLight = (o) => o.isMesh && o.material.isMeshStandardMaterial && !(o.material.transparent && o.material.opacity < 0.7) && !isScatter(o);

/** Teinte moyenne d'un matériau, en valeurs linéaires. */
export function albedo(material) {
  const c = material.color.clone(), tone = material.map && surfaceTone(material.map), second = material.defines?.F_COLOR2 && material.userData.uniforms.uCol2.value;
  if (tone) { c.multiply(new THREE.Color(tone)); if (second) c.multiply(second.clone().lerp(new THREE.Color('#ffffff'), 0.5)); } else if (second) c.lerp(second, 0.5);
  return c;
}

/** Réunit le décor en un seul nuage de triangles, chacun avec sa teinte et son caractère translucide. */
export function gather(scene) {
  scene.updateMatrixWorld(true);
  const positions = [], tints = [], leaves = [], matrix = new THREE.Matrix4(), v = new THREE.Vector3(), c = new THREE.Color(), corner = [0, 0, 0];
  scene.traverse((o) => {
    if (!castsLight(o)) return;
    const p = o.geometry.attributes.position, index = o.geometry.index, corners = index ? index.count : p.count, base = albedo(o.material), leaf = o.material.side === THREE.DoubleSide && o.isInstancedMesh ? 1 : 0;
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      matrix.copy(o.matrixWorld); if (o.isInstancedMesh) { const own = new THREE.Matrix4(); o.getMatrixAt(k, own); matrix.multiply(own); }
      c.copy(base); if (o.instanceColor) { const own = new THREE.Color(); o.getColorAt(k, own); c.multiply(own); }
      for (let i = 0; i < corners; i++) { corner[i % 3] = index ? index.getX(i) : i; v.fromBufferAttribute(p, corner[i % 3]).applyMatrix4(matrix); positions.push(v.x, v.y, v.z); if (i % 3 === 2) { tints.push(c.r, c.g, c.b); leaves.push(leaf); } }
    }
  });
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  return { geometry, tints: new Float32Array(tints), leaves: new Uint8Array(leaves) };
}

/** Lance des rayons dans un décor : soleil direct, ciel et rebonds successifs. */
export class Tracer {
  constructor(scene, random) {
    const { geometry, tints, leaves } = gather(scene), { top, mid, bottom, key } = scene.userData.envSpec, color = (c) => new THREE.Color(c).toArray();
    this.triangles = tints.length / 3; this.order = new Uint32Array(Array.from({ length: this.triangles * 3 }, (_, i) => i)); geometry.setIndex(new THREE.BufferAttribute(this.order, 1));
    this.bvh = new MeshBVH(geometry, { maxLeafTris: 6, maxDepth: 64 }); this.tints = tints; this.leaves = leaves; this.random = random;
    this.top = color(top); this.mid = color(mid); this.bottom = color(bottom);
    this.sun = new THREE.Color(key).multiplyScalar(scene.userData.key.intensity).toArray(); this.toSun = scene.userData.keyPos.clone().normalize();
    this.ray = new THREE.Ray(); this.shadow = new THREE.Ray(); this.normal = new THREE.Vector3(); this.sky = scene.environmentIntensity || 0.55;
  }

  hit(ray) { return this.bvh.raycastFirst(ray, THREE.DoubleSide, 0.0005); }

  /** Luminance du ciel : le dégradé du plateau, blanchi par la couverture nuageuse moyenne. */
  skylight(y, out) {
    const t = Math.min(1, Math.abs(y) / 0.75), k = t * t * (3 - 2 * t), end = y > 0 ? this.top : this.bottom, cloud = y > 0 ? 0.3 * Math.min(1, y / 0.14) : 0;
    for (let i = 0; i < 3; i++) out[i] = ((this.mid[i] + (end[i] - this.mid[i]) * k) * (1 - cloud) + 1.5 * cloud) * this.sky;
    return out;
  }

  /** Luminance reçue le long d'un rayon. `out.back` signale un départ depuis l'intérieur d'un solide. */
  follow(origin, direction, out) {
    const { ray, shadow, normal, random } = this, light = [0, 0, 0], weight = [1, 1, 1]; ray.origin.copy(origin); ray.direction.copy(direction); out.back = false; out.distance = Infinity;
    for (let bounce = 0; bounce <= BOUNCES; bounce++) {
      const hit = this.hit(ray);
      if (!hit) { this.skylight(ray.direction.y, out.sky ??= [0, 0, 0]); for (let i = 0; i < 3; i++) light[i] += weight[i] * out.sky[i]; break; }
      const face = this.order[hit.faceIndex * 3] / 3 | 0, leaf = this.leaves[face], inward = hit.face.normal.dot(ray.direction) > 0;
      if (bounce === 0) { out.distance = hit.distance; out.back = inward && !leaf; }
      if (bounce === BOUNCES) break;
      normal.copy(hit.face.normal); if (inward) normal.negate();
      for (let i = 0; i < 3; i++) weight[i] *= this.tints[face * 3 + i];
      shadow.direction.set(this.toSun.x + (random() - 0.5) * SUN_SPREAD, this.toSun.y + (random() - 0.5) * SUN_SPREAD, this.toSun.z + (random() - 0.5) * SUN_SPREAD).normalize();
      const facing = normal.dot(shadow.direction), received = facing > 0 ? facing * (leaf ? 1 - LEAF_TRANSMISSION : 1) : leaf ? -facing * LEAF_TRANSMISSION : 0;
      if (received > 0) { shadow.origin.copy(hit.point).addScaledVector(normal, facing > 0 ? 0.002 : -0.002); if (!this.hit(shadow)) for (let i = 0; i < 3; i++) light[i] += weight[i] * this.sun[i] * received / Math.PI; }
      if (leaf && random() < LEAF_TRANSMISSION) normal.negate();
      ray.origin.copy(hit.point).addScaledVector(normal, 0.002);
      const z = random() * 2 - 1, a = random() * 2 * Math.PI, q = Math.sqrt(1 - z * z); ray.direction.set(Math.cos(a) * q, Math.sin(a) * q, z).add(normal).normalize();
    }
    [out.r, out.g, out.b] = light; return out;
  }

  /** Éclairage d'un point : luminance moyenne, direction dominante (d'autant plus longue que la lumière est dirigée), part de rayons partis d'un solide. */
  probe(point, rays) {
    const direction = new THREE.Vector3(), out = {}, mean = [0, 0, 0], aim = [0, 0, 0], turn = this.random() * 2 * Math.PI; let total = 0, buried = 0;
    for (let i = 0; i < rays; i++) {
      const y = 1 - 2 * (i + this.random()) / rays, a = turn + i * 2.399963, q = Math.sqrt(Math.max(0, 1 - y * y)); direction.set(Math.cos(a) * q, y, Math.sin(a) * q); this.follow(point, direction, out);
      if (out.back) buried++;
      const l = 0.2126 * out.r + 0.7152 * out.g + 0.0722 * out.b; mean[0] += out.r; mean[1] += out.g; mean[2] += out.b; aim[0] += l * direction.x; aim[1] += l * direction.y; aim[2] += l * direction.z; total += l;
    }
    return { mean: mean.map((v) => v / rays), aim: aim.map((v) => (total ? v / total : 0)), buried: buried / rays };
  }
}
