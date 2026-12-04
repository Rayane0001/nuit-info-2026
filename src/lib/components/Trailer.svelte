<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { exhibits, memories } from '#lib/collection.ts';

	/** `live`: the real hall is drawn behind and plays each line's shot, so the paper and its drawn corridor step aside. */
	let { onend, onbeat, live }: { onend: () => void; onbeat: (beat: number) => void; live: boolean } = $props();

	const INTRO = "Un soir, vous avez tapé n'importe quoi dans une IA obscure.";
	/** The first cut ran 15.5 s and visitors found it long: every time below is that cut, scaled by K. */
	const K = 0.78;
	const TOTAL_MS = 15_500 * K;
	const BEATS = [
		{ at: 0 * K, caption: INTRO },
		{ at: 3000 * K, caption: 'Les réussites de l’Humanité ont perdu leur date.' },
		{ at: 8000 * K, caption: '3 décembre 2026' },
		{ at: 10000 * K, caption: 'Sept souvenirs du futur. Chaque erreur en efface un.' },
		// The last line stays a beat longer than the corridor: it has to be read.
		{ at: 14000 * K, caption: 'Inventaire avant oubli. Remettez chaque objet à sa date.' }
	] as const;

	const ARCHES = Array.from({ length: 11 }, (_, i) => 550 + i * 700);
	const LINE_Z = 4300;

	/** Time (ms) when the camera reaches corridor depth d (matches @keyframes fly). */
	const passMs = (d: number) => Math.round(fullPassMs(d) * K);
	function fullPassMs(d: number): number {
		if (d <= 3750) return Math.round(2945 + (d / 3750) * 5053);
		if (d <= 4400) return Math.round(7998 + ((d - 3750) / 650) * 1503);
		if (d <= 4750) return Math.round(9501 + ((d - 4400) / 350) * 497);
		return Math.round(9998 + ((d - 4750) / 2950) * 3022);
	}

	const reduced = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	// On WebGL2 devices, start directly in cinema black so 3D fades in cleanly instead of snapping mid-sentence from the CSS fallback on 4G.
	const cinema = typeof document !== 'undefined' && !reduced && Boolean(document.createElement('canvas').getContext('webgl2'));
	let beat = $state(reduced ? 4 : 0);
	let typed = $state(reduced ? INTRO.length : 0);
	let announced = $state('');
	let skipBtn = $state<HTMLButtonElement | null>(null);
	let enterBtn = $state<HTMLButtonElement | null>(null);
	let done = false;
	$effect(() => onbeat(beat));

	function finish() {
		if (done) return;
		done = true;
		onend();
	}

	onMount(() => {
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		skipBtn?.focus();
		announced = BEATS[beat].caption;

		const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish();
		addEventListener('keydown', onKey);

		const timers: ReturnType<typeof setTimeout>[] = [];
		let typer: ReturnType<typeof setInterval> | undefined;
		if (!reduced) {
			typer = setInterval(() => ++typed >= INTRO.length && clearInterval(typer), 18);
			for (let i = 1; i < BEATS.length; i++) {
				timers.push(setTimeout(() => {
					beat = i;
					announced = BEATS[i].caption;
					if (i === 4) tick().then(() => enterBtn?.focus());
				}, BEATS[i].at));
			}
		}

		return () => {
			document.body.style.overflow = prevOverflow;
			removeEventListener('keydown', onKey);
			clearInterval(typer);
			timers.forEach(clearTimeout);
		};
	});
</script>

<div class="trailer" class:seuil={beat === 4} class:cinema class:live role="dialog" aria-modal="true" aria-label="Bande-annonce" style:--total="{TOTAL_MS}ms" style:--k={K}>
	{#if !reduced}<div class="progress" aria-hidden="true"></div>{/if}
	<button type="button" class="label-btn skip" bind:this={skipBtn} onclick={finish}>Passer</button>
	<p class="sr-only" aria-live="polite" aria-atomic="true">{announced}</p>

	{#if !reduced}
		<div class="intro" aria-hidden={beat > 0}>
			<p class="typewriter">
				<span class="mono chevron" aria-hidden="true">›</span>
				<span>{INTRO.slice(0, typed)}</span><span class="cursor" aria-hidden="true"></span>
			</p>
		</div>

		<div class="stage">
			<div class="corridor">
				<div class="floor" aria-hidden="true">
					<div class="spine"></div>
					<div class="floor-line" style:top="{LINE_Z}px"></div>
				</div>
				<div class="ceiling" aria-hidden="true"></div>

				{#each ARCHES as d (d)}
					<div class="arch" style:--z="-{d}px" style:--delay="{passMs(d) - 3400 * K}ms" aria-hidden="true"></div>
				{/each}

				{#each exhibits as e, i (e.id)}
					{@const d = 900 + i * 520}
					<article class="frame past" style:--s={i % 2 ? 1 : -1} style:--z="-{d}px" style:--delay="{passMs(d) - 2100 * K}ms">
						<p class="mono meta"><span>Date : ?</span><span>{e.inv}</span></p>
						<h3>{e.title}</h3>
						<p class="mono tag">Date perdue</p>
					</article>
				{/each}

				<div class="threshold" style:--z="-{LINE_Z}px" style:--delay="{passMs(LINE_Z) - 2900 * K}ms">
					<span class="mono lintel">3 décembre 2026</span>
				</div>

				{#each memories as m, i (m.id)}
					{@const d = 5150 + i * 370}
					<article class="frame future" style:--s={i % 2 ? 1 : -1} style:--z="-{d}px" style:--delay="{passMs(d) - 1750 * K}ms">
						<p class="mono meta"><span class="v">{m.year}</span><span>{m.inv}</span></p>
						<h3>{m.title}</h3>
						<p class="mono tag">Souvenir en effacement</p>
					</article>
				{/each}
			</div>
			<div class="fog" aria-hidden="true"></div>
		</div>

		{#if beat >= 1 && beat <= 3}
			{#key beat}<p class="caption" class:vermilion={beat === 2} aria-hidden="true">{BEATS[beat].caption}</p>{/key}
		{/if}
	{/if}

	{#if beat === 4}
		<div class="card">
			<p class="mono kicker">Musée des réussites de l'Humanité · 2006 — 2046</p>
			<h2>Inventaire avant oubli</h2>
			{#if reduced}
				<p class="story">{INTRO} Elle vous a montré 2046 : des réussites qui ont perdu leur date, sept souvenirs du futur qui s'effacent à chaque erreur.</p>
			{/if}
			<p class="jetons" aria-hidden="true"><span class="dot"></span><span class="dot"></span><span class="dot"></span></p>
			<p class="sub">Remettez chaque objet à sa date.</p>
			<button type="button" class="label-btn accent" bind:this={enterBtn} onclick={finish}>Entrer au musée</button>
		</div>
	{/if}
</div>

<style>
	.trailer {
		--persp: clamp(420px, 50vw, 680px);
		--hw: clamp(155px, 26vw, 360px);
		--hh: clamp(220px, 32vh, 285px);
		--fx: clamp(112px, 22vw, 305px);
		--angle: 48deg;
		position: fixed; inset: 0; z-index: 100;
		background: var(--paper); color: var(--ink);
		overflow: hidden; display: grid; place-items: center;
	}
	.progress {
		position: fixed; inset: 0 0 auto; height: 3px; z-index: 10;
		background: var(--vermilion); transform-origin: 0 50%;
		animation: progress var(--total) linear forwards;
	}
	.skip { position: fixed; top: 0.55rem; right: 0.8rem; z-index: 10; background: var(--paper); min-height: 36px; padding: 0.25em 0.85em; }
	.intro { position: fixed; inset: 0; z-index: 4; display: grid; place-items: center; padding: 2rem; animation: intro-vis var(--total) linear forwards; }
	.typewriter { max-width: 24ch; font-size: clamp(1.7rem, 4.4vw, 3.2rem); line-height: 1.2; min-height: 3.6em; }
	.chevron { color: var(--vermilion); font-size: 1.15em; margin-right: 0.35em; }
	.cursor { display: inline-block; width: 2px; height: 1em; margin-left: 0.12em; background: var(--vermilion); vertical-align: -0.1em; animation: blink 0.65s steps(2) infinite; }
	.stage { position: fixed; inset: 0; perspective: var(--persp); perspective-origin: 50% 48%; animation: scene-vis var(--total) linear forwards; }
	.corridor { position: absolute; inset: 0; transform-style: preserve-3d; animation: fly var(--total) linear forwards; }
	.floor, .ceiling, .arch, .threshold, .frame { position: absolute; left: 50%; top: 50%; }
	.floor, .ceiling {
		width: calc(var(--hw) * 2); height: 8400px; transform-origin: 50% 0%; backface-visibility: hidden;
		border-inline: 2px solid color-mix(in srgb, var(--ink) 55%, var(--paper));
	}
	.floor { transform: translate(-50%, var(--hh)) rotateX(-90deg); background: color-mix(in srgb, var(--ink) 9%, var(--paper)); }
	.ceiling { transform: translate(-50%, calc(-1 * var(--hh))) rotateX(-90deg); border-color: color-mix(in srgb, var(--brass) 55%, var(--paper)); }
	.spine { position: absolute; inset: 0 36%; border-inline: 1px solid color-mix(in srgb, var(--brass) 50%, var(--paper)); }
	.floor-line { position: absolute; inset-inline: 0; height: 22px; background: var(--vermilion); }
	.arch, .threshold {
		width: calc(var(--hw) * 2); height: calc(var(--hh) * 2);
		transform: translate(-50%, -50%) translateZ(var(--z));
		opacity: 0; animation: pass calc(var(--k) * 3700ms) linear var(--delay) forwards;
	}
	.arch { border: 2px solid color-mix(in srgb, var(--ink) 50%, var(--paper)); border-top-color: var(--brass); }
	.threshold { border: 6px solid var(--vermilion); border-bottom: 0; display: flex; justify-content: center; align-items: flex-start; animation-duration: calc(var(--k) * 3200ms); }
	.lintel { background: var(--vermilion); color: var(--paper); padding: 0.4em 1em; transform: translateY(-50%); font-size: 0.85rem; }
	.frame {
		top: 49%; width: clamp(195px, 24vw, 310px); padding: 0.9rem 1.05rem;
		background: var(--paper); border: 3px solid var(--ink); box-shadow: 0 0.5rem 1.6rem rgb(20 20 19 / 0.28);
		outline: 1px solid var(--brass); outline-offset: -6px; opacity: 0;
		transform: translate(-50%, -50%) translateX(calc(var(--s) * var(--fx))) translateZ(var(--z)) rotateY(calc(-1 * var(--s) * var(--angle)));
	}
	.frame.past { animation: pass calc(var(--k) * 2400ms) linear var(--delay) forwards; }
	.frame.future { border: 1px dashed var(--ink); outline: none; animation: future-frame calc(var(--k) * 2000ms) linear var(--delay) forwards; }
	.meta { display: flex; justify-content: space-between; gap: 0.5rem; color: var(--ink-soft); margin-bottom: 0.45rem; }
	.meta .v { color: var(--vermilion); }
	.frame h3 { font-size: clamp(0.95rem, 1.55vw, 1.25rem); line-height: 1.2; margin-bottom: 0.55rem; }
	.tag { color: var(--ink-soft); border-top: 1px solid color-mix(in srgb, var(--ink) 25%, var(--paper)); padding-top: 0.35rem; }
	.fog { position: fixed; inset: 0; pointer-events: none; background: radial-gradient(circle at 50% 48%, var(--paper) 0%, color-mix(in srgb, var(--paper) 60%, transparent) 7%, transparent 20%); }
	.caption {
		position: fixed; bottom: clamp(2rem, 11svh, 6rem); left: 50%; translate: -50% 0; z-index: 6;
		background: var(--ink); color: var(--paper); padding: 0.35em 0.7em;
		font-size: clamp(1.35rem, 4.4vw, 3.2rem); line-height: 1.15; width: max-content; max-width: calc(100vw - 2rem); text-align: center;
		animation: slam 220ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
	}
	.caption.vermilion { background: var(--vermilion); font-family: var(--mono); font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
	/* On the title card the paper thins out: the real hall, already drawn behind, is the cover picture. */
	.trailer { transition: background-color 550ms ease-out; }
	.trailer.seuil { background: rgb(245 240 230 / 0.35); }
	/* Cinema framing on WebGL devices: opens on solid ink with bars already in place, then fades cleanly into the live 3D hall. */
	.trailer.cinema { background: var(--ink); }
	.trailer.live { background: transparent; }
	.cinema .stage, .live .stage { display: none; }
	.cinema::before, .cinema::after, .live::before, .live::after { content: ''; position: fixed; inset-inline: 0; height: clamp(3.3rem, 8svh, 4.5rem); background: var(--ink); z-index: 5; }
	.cinema::before, .live::before { top: 0; border-bottom: 2px solid #c9a24b; }
	.cinema::after, .live::after { bottom: 0; border-top: 2px solid #c9a24b; }
	.cinema .intro, .live .intro { place-items: end center; padding: 0 1rem clamp(4.2rem, 11svh, 6.2rem); }
	.cinema .typewriter, .live .typewriter { width: min(32ch, calc(100vw - 2rem)); max-width: none; min-height: 2.5em; background: var(--ink); color: var(--paper); padding: 0.45em 0.75em; font-size: clamp(1.1rem, 3.2vw, 2.2rem); }
	.card { position: relative; z-index: 6; max-width: min(34rem, calc(100% - 2.2rem)); padding: 2rem clamp(1rem, 5vw, 2.2rem); background: var(--paper); border: 2px solid var(--ink); box-shadow: 10px 10px 0 rgb(20 20 19 / 0.85); outline: 2px solid #c9a24b; outline-offset: -9px; text-align: center; display: grid; justify-items: center; gap: 0.9rem; animation: card-in 450ms ease-out forwards; }
	.kicker { color: var(--ink-soft); border-bottom: 1px solid var(--brass); padding-bottom: 0.45rem; }
	.card h2 { font-size: clamp(2.4rem, 6vw, 4.2rem); font-weight: 450; letter-spacing: -0.01em; }
	.story { font-size: 1.12rem; color: var(--ink-soft); max-width: 38ch; }
	.jetons { display: flex; gap: 0.55rem; font-size: 1.15rem; }
	.sub { font-size: clamp(1.15rem, 2.5vw, 1.5rem); }

	@keyframes bars { from { height: 0; } }
	@keyframes progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
	@keyframes blink { to { opacity: 0; } }
	@keyframes intro-vis { 0%, 16% { opacity: 1; } 20%, 100% { opacity: 0; pointer-events: none; } }
	@keyframes scene-vis { 0%, 17% { opacity: 0; } 21%, 81% { opacity: 1; } 85%, 100% { opacity: 0; } }
	@keyframes fly {
		0%, 19% { transform: translateZ(0px); }
		51.6% { transform: translateZ(3750px); }
		61.3% { transform: translateZ(4400px); }
		64.5% { transform: translateZ(4750px); }
		84%, 100% { transform: translateZ(7700px); }
	}
	@keyframes pass { 0% { opacity: 0; } 22%, 86% { opacity: 1; } 100% { opacity: 0; } }
	@keyframes future-frame {
		0% { opacity: 0; filter: blur(0); }
		24% { opacity: 1; filter: blur(0); }
		58% { opacity: 0.7; filter: blur(1.2px); }
		85% { opacity: 0.14; filter: blur(4px); }
		100% { opacity: 0; filter: blur(6px); }
	}
	@keyframes slam { from { opacity: 0; scale: 1.25; } to { opacity: 1; scale: 1; } }
	@keyframes card-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
	@media (max-width: 640px) {
		.trailer { --angle: 26deg; --fx: 98px; }
		.frame { padding: 0.7rem 0.8rem; }
	}
</style>
