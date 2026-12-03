<script lang="ts">
	import type { Exhibit } from '#lib/collection.ts';

	let { exhibit }: { exhibit: Exhibit } = $props();
</script>

<article class="cartel" class:right={exhibit.wall === 'derniere'} aria-labelledby="c-{exhibit.id}">
	<p class="mono inv">{exhibit.inv} · {exhibit.wall === 'premiere' ? 'Première fois' : 'Dernière fois'}</p>
	<h3 id="c-{exhibit.id}">{exhibit.title}</h3>
	<p class="place">{exhibit.place}</p>
	<dl class="bet">
		<div><dt class="mono">Défi lancé</dt><dd>{exhibit.betPlaced}</dd></div>
		<div><dt class="mono">Réussi</dt><dd>{exhibit.betWon}</dd></div>
	</dl>
	<p class="text">{exhibit.text}</p>
	{#if exhibit.source.startsWith('https://')}
		<a class="mono src" href={exhibit.source} target="_blank" rel="noopener">Source ↗</a>
	{:else}
		<p class="mono src todo">Source en cours de vérification</p>
	{/if}
</article>

<style>
	.cartel {
		border-top: 2px solid var(--ink);
		padding-top: 0.6rem;
		max-width: var(--measure);
	}
	.inv {
		color: var(--ink-soft);
	}
	h3 {
		font-size: 1.35rem;
		margin: 0.35rem 0 0.15rem;
	}
	.place {
		font-style: italic;
		color: var(--ink-soft);
	}
	.bet {
		display: flex;
		gap: 1.5rem;
		margin: 0.7rem 0;
		padding: 0.4rem 0;
		border-block: 1px solid var(--brass);
	}
	.bet dt {
		color: var(--ink-soft);
	}
	.bet dd {
		margin: 0;
		font-size: 1.05rem;
	}
	.bet div + div dd {
		color: var(--vermilion);
	}
	.text {
		font-size: 0.98rem;
	}
	.src {
		display: inline-block;
		margin-top: 0.5rem;
	}
	.todo {
		color: var(--vermilion);
	}
	@media (min-width: 1024px) and (prefers-reduced-motion: no-preference) {
		@supports (animation-timeline: view()) {
			/* Turn cartels into the wall at viewport edges; keep 35%–65% flat for crisp reading. */
			.cartel {
				--turn: 40deg;
				transform-origin: left center;
				will-change: transform;
				animation: cartel-walk linear both;
				animation-timeline: view();
				animation-range: entry 0% exit 100%;
			}
			.cartel.right {
				--turn: -40deg;
				transform-origin: right center;
			}
			.cartel:focus-within {
				animation: none;
				will-change: auto;
			}
			@keyframes cartel-walk {
				0% {
					transform: perspective(var(--persp, 1100px)) translateZ(-100px) rotateY(var(--turn));
					opacity: 0.22;
					animation-timing-function: ease-out;
				}
				35%,
				65% {
					transform: none;
					opacity: 1;
					animation-timing-function: ease-in;
				}
				100% {
					transform: perspective(var(--persp, 1100px)) translateZ(-100px) rotateY(var(--turn));
					opacity: 0.22;
				}
			}
		}
	}
</style>
