import { AdditiveBlending, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial } from 'three';

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const common = /* glsl */ `
  uniform float time;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
`;

function plane(width: number, height: number, fragment: string, additive: boolean) {
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader,
    fragmentShader: common + fragment,
    transparent: true,
    depthWrite: false,
    blending: additive ? AdditiveBlending : NormalBlending,
  });
  return new Mesh(new PlaneGeometry(width, height), material);
}

export const flame = (width: number, height: number) =>
  plane(width, height, /* glsl */ `
    void main() {
      vec2 p = vec2(vUv.x * 7.0, vUv.y * 3.0 - time * 2.2);
      float n = noise(p) * 0.65 + noise(p * 2.3 - vec2(0.0, time)) * 0.35;
      float sides = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
      float heat = sides * (1.0 - vUv.y) * 1.6 + (n - 0.55) * 1.3;
      float body = smoothstep(0.2, 0.75, heat) * sides;
      vec3 color = mix(vec3(0.02, 0.08, 0.6), vec3(0.05, 0.55, 1.0), smoothstep(0.35, 0.9, heat));
      color = mix(color, vec3(0.8, 0.95, 1.0), smoothstep(0.95, 1.35, heat));
      gl_FragColor = vec4(color, body * 0.7);
    }
  `, true);

export const rain = (width: number, height: number) =>
  plane(width, height, /* glsl */ `
    // Rain in the air: short soft streaks, each in its own place, falling on a slant.
    float falling(vec2 uv, float columns, float rows, float speed, float length) {
      uv.x += uv.y * -0.07;
      float column = floor(uv.x * columns);
      float y = uv.y * rows + time * speed * (0.85 + hash(vec2(column, 1.0)) * 0.3) + hash(vec2(column, 2.0)) * 17.0;
      vec2 id = vec2(column, floor(y));
      float x = fract(uv.x * columns) - 0.2 - hash(id + 3.0) * 0.6;
      float along = fract(y) / length;
      float streak = smoothstep(0.09, 0.0, abs(x)) * smoothstep(0.0, 0.2, along) * smoothstep(1.0, 0.35, along);
      return streak * step(0.55, hash(id)) * (0.5 + hash(id + 7.0) * 0.5);
    }
    // A bead of water resting on the pane, lit along its lower edge.
    vec2 beads(vec2 uv, vec2 count, float amount) {
      vec2 cell = uv * count;
      vec2 id = floor(cell);
      vec2 p = fract(cell) - 0.5 - (vec2(hash(id + 1.0), hash(id + 2.0)) - 0.5) * 0.5;
      float r = 0.08 + hash(id + 4.0) * 0.14;
      float body = smoothstep(r, r * 0.6, length(p)) * step(amount, hash(id));
      return vec2(body, body * smoothstep(-r, r, -p.y + p.x * 0.4));
    }
    // Now and then a heavy drop runs down the glass, wandering, and leaves a wet trail.
    float runs(vec2 uv) {
      float columns = 16.0;
      float column = floor(uv.x * columns);
      float cycle = time * (0.05 + hash(vec2(column, 5.0)) * 0.05) + hash(vec2(column, 6.0));
      float head = 1.25 - fract(cycle) * 1.6;
      float wander = sin(uv.y * 23.0 + column) * 0.09 + sin(uv.y * 51.0) * 0.04;
      float x = fract(uv.x * columns) - 0.5 - wander;
      float drop = smoothstep(0.11, 0.03, length(vec2(x, (uv.y - head) * columns * 0.45)));
      float above = uv.y - head;
      float trail = smoothstep(0.035, 0.005, abs(x)) * step(0.0, above) * smoothstep(0.45, 0.0, above);
      return (drop + trail * 0.45) * step(0.5, hash(vec2(column, floor(cycle))));
    }
    void main() {
      float air = falling(vUv, 70.0, 5.0, 2.4, 0.5) * 0.2
                + falling(vUv + 0.37, 120.0, 8.0, 2.8, 0.45) * 0.14
                + falling(vUv + 0.71, 200.0, 13.0, 3.4, 0.45) * 0.09;
      vec2 small = beads(vUv, vec2(120.0, 63.0), 0.86);
      vec2 big = beads(vUv + 0.13, vec2(46.0, 24.0), 0.9);
      float shine = small.y * 0.35 + big.y * 0.55;
      float alpha = air + (small.x + big.x) * 0.1 + shine + runs(vUv) * 0.28;
      gl_FragColor = vec4(mix(vec3(0.6, 0.74, 0.98), vec3(0.88, 0.95, 1.0), shine), alpha);
    }
  `, false);
