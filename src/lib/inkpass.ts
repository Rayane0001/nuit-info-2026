import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** Hash + value noise shared by the ink pass and the dissolve materials. */
export const NOISE_GLSL = /* glsl */ `
float inkHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float inkNoise(vec2 p) {
	vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(inkHash(i), inkHash(i + vec2(1, 0)), f.x), mix(inkHash(i + vec2(0, 1)), inkHash(i + 1.0), f.x), f.y);
}`;

const FRAG = /* glsl */ `
#include <packing>
uniform sampler2D tColor, tDepth;
uniform vec2 res;
uniform float near, far, dpr, wobble;
uniform vec3 ink, chalk;
varying vec2 vUv;
${NOISE_GLSL}
float invZ(vec2 uv) { return -1.0 / perspectiveDepthToViewZ(texture2D(tDepth, uv).x, near, far); }
void main() {
	vec2 fc = vUv * res, px = dpr / res;
	// Hand-drawn wobble: the line wanders a pixel or two, frozen in screen space so it never shimmers.
	vec2 uv = vUv + wobble * (vec2(inkNoise(fc / dpr * 0.035), inkNoise(fc / dpr * 0.035 + 31.0)) - 0.5) * px * 2.4;
	vec4 c = texture2D(tColor, vUv);
	// 1/z is affine across a plane in screen space, so its Laplacian only fires on creases and silhouettes.
	float z = invZ(uv), lap = -8.0 * z;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) if (x != 0 || y != 0) lap += invZ(uv + vec2(x, y) * px);
	float edge = smoothstep(0.012, 0.05, abs(lap) / z);
	float l = pow(dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)), 1.0 / 2.2);
	// Ink lines on lit paper, faint chalk lines in the dark: the room reads as an engraving either way.
	vec3 line = mix(chalk, ink, smoothstep(0.12, 0.32, l));
	c.rgb = mix(c.rgb, line, edge * mix(0.28, 0.9, smoothstep(0.12, 0.32, l)));
	// Engraver's hatching in the half-light only: never in the black, never over the paper and its text.
	vec2 p = fc / dpr;
	float band = smoothstep(0.05, 0.12, l) * (1.0 - smoothstep(0.42, 0.6, l));
	float h1 = 1.0 - smoothstep(0.35, 0.9, abs(fract((p.x + p.y) / 6.0) - 0.5) * 6.0);
	float h2 = (1.0 - smoothstep(0.35, 0.9, abs(fract((p.x - p.y) / 6.0) - 0.5) * 6.0)) * (1.0 - smoothstep(0.1, 0.26, l));
	c.rgb = mix(c.rgb, ink, band * max(h1, h2) * 0.32);
	// Static paper grain and a soft vignette, so the canvas sits on the page's paper.
	c.rgb *= 0.94 + 0.06 * inkHash(floor(fc / dpr));
	c.rgb += (inkHash(fc + 7.0) - 0.5) * 0.004;
	c.rgb *= mix(0.7, 1.0, smoothstep(0.85, 0.3, length(vUv - 0.5)));
	gl_FragColor = c;
	#include <colorspace_fragment>
}`;

/** Renders the scene into a multisampled target, then draws it back as an ink engraving. */
export function createInkPass(renderer: THREE.WebGLRenderer, coarse: boolean) {
	const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
	const ink = new THREE.Color(0x141413), chalk = new THREE.Color(0xe9dcc0);
	const material = new THREE.ShaderMaterial({
		uniforms: {
			tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture }, res: { value: new THREE.Vector2(1, 1) },
			near: { value: 0.1 }, far: { value: 50 }, dpr: { value: 1 }, wobble: { value: coarse ? 0 : 1 }, ink: { value: ink }, chalk: { value: chalk }
		},
		vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
		fragmentShader: FRAG,
		depthTest: false,
		depthWrite: false
	});
	const quad = new FullScreenQuad(material), size = new THREE.Vector2();
	return {
		setSize() {
			renderer.getDrawingBufferSize(size);
			rt.setSize(size.x, size.y);
			material.uniforms.res.value.copy(size);
			material.uniforms.dpr.value = renderer.getPixelRatio();
		},
		render(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
			renderer.setRenderTarget(rt);
			renderer.render(scene, camera);
			renderer.setRenderTarget(null);
			material.uniforms.near.value = camera.near;
			material.uniforms.far.value = camera.far;
			quad.render(renderer);
		},
		dispose() {
			rt.depthTexture?.dispose();
			rt.dispose();
			material.dispose();
			quad.dispose();
		}
	};
}
