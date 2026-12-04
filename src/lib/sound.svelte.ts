/** Opt-in synthesized sounds: no audio file, nothing plays until the visitor turns it on. */
const TONES = {
	jeton: [[1800, 0, 0.05], [2400, 0.03, 0.05]],
	efface: [[196, 0, 0.7]],
	fin: [[660, 0, 0.9], [880, 0.15, 0.9], [1320, 0.3, 1.4]],
	tic: [[1500, 0, 0.03]],
	arret: [[420, 0, 0.07]],
	carte: [[900, 0, 0.04]],
	gagne: [[660, 0, 0.25], [880, 0.1, 0.25], [1100, 0.2, 0.45]],
	gros: [[523, 0, 0.3], [659, 0.12, 0.3], [784, 0.24, 0.3], [1047, 0.36, 0.8], [1319, 0.5, 1.1]],
	perdu: [[196, 0, 0.3], [147, 0.12, 0.45]]
} as const;

class Sound {
	on = $state(false);
	#ctx: AudioContext | null = null;

	toggle() {
		this.on = !this.on;
		this.play('jeton');
	}

	/** [frequency Hz, start s, length s] per note, each a short decaying sine. */
	play(kind: keyof typeof TONES) {
		if (!this.on) return;
		const ctx = (this.#ctx ??= new AudioContext());
		for (const [freq, at, len] of TONES[kind]) {
			const t = ctx.currentTime + at;
			const osc = new OscillatorNode(ctx, { frequency: freq });
			const gain = new GainNode(ctx, { gain: 0.12 });
			gain.gain.exponentialRampToValueAtTime(0.001, t + len);
			osc.connect(gain).connect(ctx.destination);
			osc.start(t);
			osc.stop(t + len);
		}
	}
}

export const sound = new Sound();
