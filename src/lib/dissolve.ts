import type * as THREE from 'three';
import { NOISE_GLSL } from '#lib/inkpass.ts';

/** Splices GLSL right after the map is sampled; every caller's material has a map, so vMapUv exists. */
function afterMap(mat: THREE.MeshBasicMaterial, uniforms: Record<string, THREE.IUniform>, decl: string, body: string) {
	mat.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, uniforms);
		s.fragmentShader = `${decl}\n${NOISE_GLSL}\n${s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n${body}`)}`;
	};
	mat.customProgramCacheKey = () => decl;
}

/** Eats the material away along a noise front with a glowing vermilion rim. Animate the returned value 0 → 1.1. */
export function dissolve(mat: THREE.MeshBasicMaterial, edge: THREE.Color) {
	const progress = { value: 0 };
	afterMap(mat, { uDissolve: progress, uEdge: { value: edge } }, 'uniform float uDissolve; uniform vec3 uEdge;', `
	float dn = inkNoise(vMapUv * 6.0) * 0.7 + inkNoise(vMapUv * 21.0) * 0.3;
	if (dn < uDissolve) discard;
	if (uDissolve > 0.0 && dn < uDissolve + 0.09) diffuseColor.rgb = uEdge * 4.0;`);
	return progress;
}

/** Vermilion ink soaking in from the card's edges, ragged like wet paper. Animate the returned value 0 → ~0.07. */
export function inkBleed(mat: THREE.MeshBasicMaterial, ink: THREE.Color) {
	const amount = { value: 0 };
	afterMap(mat, { uBleed: amount, uBleedInk: { value: ink } }, 'uniform float uBleed; uniform vec3 uBleedInk;', `
	float be = min(min(vMapUv.x, 1.0 - vMapUv.x), min(vMapUv.y, 1.0 - vMapUv.y)) + (inkNoise(vMapUv * 40.0) - 0.5) * 0.035;
	diffuseColor.rgb = mix(diffuseColor.rgb, uBleedInk * diffuse, (1.0 - smoothstep(uBleed - 0.02, uBleed, be)) * step(0.001, uBleed) * 0.9);`);
	return amount;
}
