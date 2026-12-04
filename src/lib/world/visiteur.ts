import * as THREE from 'three';
import { BRASS, INK, PAPER, VERMILION } from './decor.ts';

const COAT = 0x35302c, COAT_DARK = 0x23201d, TROUSERS = 0x544e47, LEATHER = 0x6b442a;
const SKIN = 0xe4be9a, HAIR = 0x3a271b, BERET_RIM = 0x9e251e;

/** Smooth anatomical limb segment with rounded caps so joints blend seamlessly at any bend angle. */
const limb = (top: number, bottom: number, length: number, material: THREE.Material) => {
	const r0 = top, r1 = bottom, pts: [number, number][] = [];
	for (let i = 0; i <= 4; i++) {
		const a = (i / 4) * (Math.PI / 2);
		pts.push([Math.sin(a) * r1, -length - Math.cos(a) * r1 * 0.85]);
	}
	for (let i = 0; i <= 4; i++) {
		const a = (i / 4) * (Math.PI / 2);
		pts.push([Math.cos(a) * r0, Math.sin(a) * r0 * 0.85]);
	}
	return new THREE.Mesh(lathe(pts, 14), material);
};

const lathe = (pts: [number, number][], segs = 20) =>
	new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);

/** The visitor: a tailored museum guest in a charcoal overcoat, vermilion scarf and beret, 1.78 m tall, with anatomical joints and a natural walk cycle. */
export function createVisiteur() {
	const mat = (color: number, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
	const coatMat = mat(COAT, 0.9);
	const trimMat = mat(COAT_DARK, 0.88);
	const trouserMat = mat(TROUSERS, 0.88);
	const shoeMat = mat(INK, 0.42, 0.08);
	const leatherMat = mat(LEATHER, 0.5, 0.05);
	const skinMat = mat(SKIN, 0.72);
	const hairMat = mat(HAIR, 0.68);
	const scarfMat = mat(VERMILION, 0.86);
	const beretRimMat = mat(BERET_RIM, 0.88);
	const shirtMat = mat(PAPER, 0.9);
	const brassMat = mat(BRASS, 0.32, 0.75);
	const eyeMat = mat(INK, 0.3);

	const group = new THREE.Group();
	const body = new THREE.Group();
	const pelvis = new THREE.Group();
	pelvis.position.y = 0.9;
	body.add(pelvis);
	group.add(body);

	// Legs: hip -> knee -> ankle, with joint spheres so bending never splits the silhouette, and rounded oxford shoes resting flush on y = 0.
	const calfGeo = lathe([[0.044, -0.4], [0.048, -0.3], [0.059, -0.14], [0.056, 0], [0.046, 0.03], [0.024, 0.048], [0, 0.054]], 12);
	const legs = [-1, 1].map((side) => {
		const hip = new THREE.Group(), knee = new THREE.Group(), ankle = new THREE.Group();
		hip.position.set(side * 0.095, 0, 0);
		knee.position.y = -0.42;
		ankle.position.y = -0.42;

		const calf = new THREE.Mesh(calfGeo, trouserMat);
		const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.05, 0.026, 12), trouserMat);
		cuff.position.y = -0.39;
		const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 10), trimMat);
		sock.position.y = -0.415;

		// Sculpted leather shoe: flat sole on y = -0.06 (world y = 0), heel, rounded vamp and ankle collar.
		const sole = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.016, 0.255), trimMat);
		sole.position.set(0, -0.052, 0.035);
		const heel = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.022, 0.075), trimMat);
		heel.position.set(0, -0.045, -0.052);
		const upper = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10).scale(0.052, 0.037, 0.132), shoeMat);
		upper.position.set(0, -0.024, 0.038);
		const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.047, 0.042, 10), shoeMat);
		collar.position.set(0, -0.006, -0.014);
		ankle.add(sole, heel, upper, collar);

		knee.add(calf, cuff, sock, ankle);
		hip.add(limb(0.076, 0.056, 0.42, trouserMat), knee);
		pelvis.add(hip);
		return { hip, knee, ankle };
	});

	// Lower overcoat skirt: flares gently over the thighs so walking strides stay clean, with a tailored back vent seam.
	const skirtGeo = lathe([[0.222, -0.34], [0.205, -0.2], [0.186, -0.06], [0.168, 0.04]], 20).scale(1, 1, 0.72);
	const skirt = new THREE.Mesh(skirtGeo, coatMat);
	const vent = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.28, 0.012), trimMat);
	vent.position.set(0, -0.19, -0.153);
	pelvis.add(skirt, vent);

	// Upper torso pivoting at the waist for natural counter-rotation against the hips.
	const torso = new THREE.Group();
	torso.position.y = 0.02;
	pelvis.add(torso);

	const upperCoatGeo = lathe([
		[0.166, 0.0], [0.154, 0.11], [0.175, 0.24], [0.198, 0.39], [0.2, 0.46], [0.165, 0.51], [0.09, 0.55]
	], 22).scale(1, 1, 0.65);
	const upperCoat = new THREE.Mesh(upperCoatGeo, coatMat);
	// Rounded shoulder yoke bridging the chest smoothly into both deltoids.
	const yoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.245, 8, 14).rotateZ(Math.PI / 2).scale(1, 0.82, 0.92), coatMat);
	yoke.position.set(0, 0.46, -0.005);
	// Tailored back martingale half-belt + brass buttons (clearly readable from the follow camera).
	const halfBelt = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.042, 0.024), trimMat);
	halfBelt.position.set(0, 0.13, -0.104);
	torso.add(upperCoat, yoke, halfBelt);
	for (const x of [-0.075, 0.075]) {
		const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 10).rotateX(Math.PI / 2), brassMat);
		btn.position.set(x, 0.13, -0.116);
		torso.add(btn);
	}
	// Front V-opening (cream sweater), structured lapels, coat collar, and double-breasted buttons.
	const sweater = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.03, 0.2, 10).scale(1, 1, 0.55), shirtMat);
	sweater.position.set(0, 0.44, 0.095);
	torso.add(sweater);
	for (const side of [-1, 1]) {
		const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.22, 0.018), trimMat);
		lapel.position.set(side * 0.068, 0.41, 0.12);
		lapel.rotation.set(-0.08, side * 0.22, side * 0.24);
		torso.add(lapel);
		for (let k = 0; k < 3; k++) {
			const b = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.01, 10).rotateX(Math.PI / 2), brassMat);
			b.position.set(side * 0.048, 0.27 - k * 0.085, 0.118 + (k === 0 ? 0.004 : 0));
			torso.add(b);
		}
	}
	const coatCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.114, 0.075, 16, 1, false, Math.PI * 0.22, Math.PI * 1.56), trimMat);
	coatCollar.position.set(0, 0.54, -0.008);
	coatCollar.rotation.y = Math.PI;
	torso.add(coatCollar);

	// Slim leather museum satchel worn crossbody (strap hugs chest and back, pouch rests neatly behind the right hip).
	const strapCurve = new THREE.CatmullRomCurve3([
		new THREE.Vector3(-0.125, 0.51, 0.03),
		new THREE.Vector3(-0.02, 0.34, 0.142),
		new THREE.Vector3(0.11, 0.14, 0.115),
		new THREE.Vector3(0.165, 0.01, 0.01),
		new THREE.Vector3(0.15, -0.02, -0.105),
		new THREE.Vector3(0.04, 0.18, -0.126),
		new THREE.Vector3(-0.08, 0.38, -0.132),
		new THREE.Vector3(-0.125, 0.51, -0.04)
	], true);
	const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 32, 0.013, 6, true), leatherMat);
	const pouch = new THREE.Group();
	pouch.position.set(0.145, -0.05, -0.125);
	pouch.rotation.set(0.06, -0.55, -0.08);
	const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.2, 0.23), leatherMat);
	const bagFlap = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.085, 0.236), leatherMat);
	bagFlap.position.set(0.004, 0.062, 0);
	const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.026), brassMat);
	clasp.position.set(0.034, 0.024, 0);
	pouch.add(bagBody, bagFlap, clasp);
	torso.add(strap, pouch);

	// Vermilion scarf: wrapped around the neck, tucked in front, with a loose flowing tail over the left back shoulder.
	const scarfNeck = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.036, 10, 20).rotateX(Math.PI / 2).scale(1.06, 1, 0.96), scarfMat);
	scarfNeck.position.set(0, 0.555, 0.002);
	scarfNeck.rotation.z = 0.05;
	const scarfFront = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.18, 0.02), scarfMat);
	scarfFront.position.set(0.022, 0.435, 0.116);
	scarfFront.rotation.set(-0.08, 0.12, -0.06);
	const scarfTail = new THREE.Group();
	scarfTail.position.set(-0.072, 0.54, -0.098);
	const tailCurve = new THREE.CatmullRomCurve3([
		new THREE.Vector3(0, 0, 0),
		new THREE.Vector3(-0.015, -0.11, -0.052),
		new THREE.Vector3(-0.022, -0.24, -0.048),
		new THREE.Vector3(-0.012, -0.35, -0.06)
	]);
	const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.034, 8, false).scale(1.25, 1, 0.34), scarfMat);
	scarfTail.add(tailMesh);
	torso.add(scarfNeck, scarfFront, scarfTail);

	// Arms: seamless rounded upper/lower sleeves tucked naturally into the shoulders, tailored cuffs, and sculpted hands with thumbs.
	const arms = [-1, 1].map((side) => {
		const shoulder = new THREE.Group(), elbow = new THREE.Group();
		shoulder.position.set(side * 0.195, 0.455, -0.008);
		elbow.position.y = -0.29;

		const sleeveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.044, 0.036, 12), trimMat);
		sleeveCuff.position.y = -0.24;
		const shirtCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.016, 10), shirtMat);
		shirtCuff.position.y = -0.264;

		const hand = new THREE.Group();
		hand.position.y = -0.275;
		const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.022, 10), skinMat);
		const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.021, 0.044, 0.038), skinMat);
		palm.position.set(0, -0.036, 0.004);
		const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.036, 4, 8).scale(0.95, 1, 1.8), skinMat);
		fingers.position.set(-side * 0.004, -0.075, 0.008);
		fingers.rotation.z = -side * 0.08;
		const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.024, 4, 6), skinMat);
		thumb.position.set(-side * 0.01, -0.04, 0.036);
		thumb.rotation.set(0.45, 0, -side * 0.2);
		hand.add(wrist, palm, fingers, thumb);

		elbow.add(limb(0.046, 0.037, 0.255, coatMat), sleeveCuff, shirtCuff, hand);
		shoulder.add(limb(0.056, 0.046, 0.29, coatMat), elbow);
		torso.add(shoulder);
		return { shoulder, elbow, side };
	});

	// Neck and sculpted head: tapered jaw/chin profile, ears, nose, brows, layered hair, and a genuine curved Parisian beret.
	const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.054, 0.13, 12), skinMat);
	neck.position.set(0, 0.6, 0);
	const head = new THREE.Group();
	head.position.set(0, 0.7, 0.006);

	const skullGeo = lathe([
		[0.0, -0.118], [0.036, -0.112], [0.076, -0.078], [0.098, -0.02], [0.104, 0.048], [0.09, 0.102], [0.052, 0.132], [0.0, 0.14]
	], 22).scale(0.92, 1, 1.04);
	const skull = new THREE.Mesh(skullGeo, skinMat);
	const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.048, 6).scale(0.85, 1, 1.1), skinMat);
	nose.position.set(0, -0.014, 0.108);
	nose.rotation.x = 0.28;
	head.add(skull, nose);

	for (const side of [-1, 1]) {
		const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.016, 0.032, 0.024), skinMat);
		ear.position.set(side * 0.095, -0.008, -0.012);
		ear.rotation.y = -side * 0.22;
		const eye = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6).scale(1.1, 0.85, 0.6), eyeMat);
		eye.position.set(side * 0.035, 0.014, 0.096);
		const brow = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.007, 0.01), hairMat);
		brow.position.set(side * 0.036, 0.033, 0.097);
		brow.rotation.z = -side * 0.08;
		const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.052, 4, 8), hairMat);
		sideburn.position.set(side * 0.092, 0.024, 0.018);
		head.add(ear, eye, brow, sideburn);
	}

	// Layered hair: covers the upper skull cleanly outside the skin down to a natural hairline above the brows (y ≈ 0.063), wrapping into the nape.
	const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.96, 1.04, 1.08), hairMat);
	hairCrown.position.set(0, 0.044, -0.004);
	hairCrown.rotation.x = -0.22;
	const hairNape = new THREE.Mesh(new THREE.SphereGeometry(0.104, 16, 10).scale(0.95, 0.9, 0.82), hairMat);
	hairNape.position.set(0, -0.02, -0.038);
	const hairFringe = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.105, 6, 12).rotateZ(Math.PI / 2).scale(1, 0.75, 0.85), hairMat);
	hairFringe.position.set(-0.006, 0.064, 0.096);
	hairFringe.rotation.set(0.1, 0.06, 0.08);
	head.add(hairCrown, hairNape, hairFringe);

	// Parisian vermilion beret: snug rim seated over the hair crown, soft puffed woolen crown tilted slightly right, and its tiny cabillou stem.
	const beret = new THREE.Group();
	beret.position.set(0.012, 0.082, -0.008);
	beret.rotation.set(-0.04, 0, -0.16);
	const beretBand = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 22).rotateX(Math.PI / 2).scale(0.96, 1, 1.06), beretRimMat);
	const beretCrownGeo = lathe([
		[0.11, 0.0], [0.15, 0.018], [0.164, 0.046], [0.138, 0.076], [0.068, 0.088], [0.0, 0.09]
	], 24).scale(0.98, 1, 1.04);
	const beretCrown = new THREE.Mesh(beretCrownGeo, scarfMat);
	const cabillou = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.022, 8), beretRimMat);
	cabillou.position.set(0, 0.098, 0);
	cabillou.rotation.z = 0.18;
	beret.add(beretBand, beretCrown, cabillou);
	head.add(beret);

	torso.add(neck, head);

	let phase = 0, stride = 0, lift = 0;
	return {
		group,
		/** One frame of life: `moved` metres walked this frame, `carrying` whether the object is held overhead. */
		pose(moved: number, carrying: boolean, dt: number, now: number) {
			phase += moved * 3.5;
			stride += ((moved > 0 ? 1 : 0) - stride) * Math.min(1, dt * 10);
			lift += ((carrying ? 1 : 0) - lift) * Math.min(1, dt * 8);
			const swing = Math.sin(phase) * 0.56 * stride;
			legs.forEach(({ hip, knee, ankle }, i) => {
				const p = phase + (i ? Math.PI : 0);
				const s = i ? -swing : swing;
				hip.rotation.x = -s;
				// The knee bends smoothly through the recovery swing, and the ankle rolls heel-to-toe.
				const bend = Math.max(0, Math.sin(p + 0.85)) * 0.82 * stride;
				knee.rotation.x = bend;
				ankle.rotation.x = (-bend * 0.45 + Math.cos(p) * 0.14 * stride);
			});
			arms.forEach(({ shoulder, elbow, side }, i) => {
				const s = (i ? swing : -swing) * 0.65;
				const carrySway = Math.sin(phase) * 0.04 * stride * side;
				shoulder.rotation.x = -s * (1 - lift) - lift * (2.62 + carrySway);
				shoulder.rotation.z = side * (0.04 + lift * 0.22);
				// Natural arm bend: relaxed at rest, flexes on forward swing, elbows gently angle inward to cradle the cartel.
				const walkFlex = 0.14 + Math.max(0, -s) * 0.42 + stride * 0.12;
				elbow.rotation.x = -walkFlex * (1 - lift) - lift * 0.36;
				elbow.rotation.z = -side * lift * 0.24;
			});
			// Subtle human weight shift, spinal counter-twist, gentle idle breathing, and swaying scarf tail.
			const breath = Math.sin(now / 1100);
			body.position.y = Math.abs(Math.sin(phase)) * 0.032 * stride + breath * 0.005;
			body.position.x = Math.cos(phase) * 0.016 * stride;
			pelvis.rotation.y = swing * 0.14;
			pelvis.rotation.z = Math.sin(phase) * 0.028 * stride;
			torso.rotation.x = 0.065 * stride + breath * 0.008;
			torso.rotation.y = -swing * 0.24;
			torso.rotation.z = -Math.sin(phase) * 0.022 * stride;
			head.rotation.y = Math.sin(now / 2600) * 0.11 * (1 - stride) + swing * 0.08;
			head.rotation.x = -0.04 * stride + breath * 0.012;
			scarfTail.rotation.x = 0.14 * stride + Math.sin(phase * 2 - 0.6) * 0.08 * stride + Math.sin(now / 1600) * 0.02;
			scarfTail.rotation.z = Math.cos(phase - 0.5) * 0.1 * stride;
		}
	};
}
