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
    float streaks(vec2 uv, float columns, float speed) {
      float column = floor(uv.x * columns);
      float y = uv.y * 3.0 + time * speed * (0.8 + hash(vec2(column, 1.0)) * 0.4) + hash(vec2(column, 2.0)) * 10.0;
      float thin = smoothstep(0.12, 0.0, abs(fract(uv.x * columns) - 0.5));
      float tail = fract(y);
      return thin * smoothstep(0.65, 1.0, 1.0 - tail) * step(0.45, hash(vec2(column, floor(y))));
    }
    void main() {
      vec2 uv = vUv + vec2(vUv.y * -0.04, 0.0);
      float falling = streaks(uv, 90.0, 2.6) * 0.45 + streaks(uv, 160.0, 1.8) * 0.25;
      // Drops resting on the glass.
      vec2 cell = vUv * vec2(70.0, 38.0);
      vec2 id = floor(cell);
      float drop = smoothstep(0.22, 0.08, length(fract(cell) - 0.5)) * step(0.93, hash(id));
      gl_FragColor = vec4(0.65, 0.8, 1.0, falling + drop * 0.35);
    }
  `, false);
