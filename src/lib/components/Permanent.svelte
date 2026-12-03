<script lang="ts">
	import { exhibits, line, plaques, plaquesSource } from '#lib/collection.ts';
	import Cartel from './Cartel.svelte';

	const fmt = new Intl.NumberFormat('fr-FR');
</script>

<section class="expo" id="exposition" tabindex="-1" aria-labelledby="expo-title">
	<header class="room">
		<p class="mono">Exposition permanente · réel et sourcé</p>
		<h2 id="expo-title">2006 — 2026</h2>
	</header>

	<div class="corridor">
		<div class="wall left">
			<p class="mono wall-name">Mur des premières fois</p>
			{#each exhibits.filter((e) => e.wall === 'premiere') as exhibit (exhibit.id)}<Cartel {exhibit} />{/each}
		</div>

		<ol class="spine" aria-label="Le sol du couloir : une plaque par Nuit de l'Info">
			{#each plaques as p (p.year)}
				<li class:tonight={p.year === 2026}>
					<span class="year">{p.year}</span>
					<span class="subject">{p.subject}</span>
					<span class="mono who">{p.participants ? `${fmt.format(p.participants)} participants` : 'gravure en cours, cette nuit'}</span>
				</li>
			{/each}
			<li class="mono credit"><a href={plaquesSource} target="_blank" rel="noopener">Sujets et chiffres : nuitdelinfo.com ↗</a></li>
		</ol>

		<div class="wall right">
			<p class="mono wall-name">Mur des dernières fois</p>
			{#each exhibits.filter((e) => e.wall === 'derniere') as exhibit (exhibit.id)}<Cartel {exhibit} />{/each}
		</div>
	</div>
</section>

<section class="line" id="ligne" tabindex="-1" aria-label="La ligne du présent">
	<p class="here">Vous êtes ici — jeudi 3 décembre 2026, 16 h 39</p>
	<p class="paris"><span class="mono">{line.title}</span> {line.text}</p>
</section>

<style>
	.expo {
		padding: 3rem clamp(1rem, 4vw, 3rem);
	}
	.room {
		border-top: var(--rule);
		padding-top: 0.5rem;
		margin-bottom: 2rem;
	}
	.room h2 {
		font-size: clamp(2rem, 5vw, 3.4rem);
		font-weight: 400;
	}
	.corridor {
		display: grid;
		grid-template-columns: 1fr minmax(14rem, 18rem) 1fr;
		gap: clamp(1rem, 3vw, 2.5rem);
	}
	.wall {
		display: flex;
		flex-direction: column;
		gap: 2.5rem;
	}
	.wall-name {
		color: var(--ink-soft);
	}
	.right {
		padding-top: 6rem;
	}
	.spine {
		list-style: none;
		margin: 0;
		padding: 0 0.75rem;
		border-inline: 1px solid var(--brass);
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}
	.spine li {
		display: grid;
		grid-template-columns: 2.6rem 1fr;
		column-gap: 0.5rem;
		padding: 0.3rem 0;
		border-bottom: 1px solid color-mix(in srgb, var(--brass) 50%, transparent);
		font-size: 0.78rem;
		line-height: 1.25;
	}
	.year {
		font-family: var(--mono);
		grid-row: span 2;
	}
	.who {
		color: var(--ink-soft);
		font-size: 0.62rem;
	}
	.tonight .year,
	.tonight .who {
		color: var(--vermilion);
	}
	.spine li.credit {
		display: block;
		border: none;
		font-size: 0.62rem;
	}
	.line {
		margin: 2rem 0 0;
		padding: 1.2rem clamp(1rem, 4vw, 3rem);
		border-block: 3px solid var(--vermilion);
		text-align: center;
	}
	.here {
		font-size: clamp(1.25rem, 3vw, 1.8rem);
	}
	.paris {
		margin-top: 0.3rem;
		font-style: italic;
		color: var(--ink-soft);
	}
	@media (max-width: 900px) {
		.corridor {
			grid-template-columns: 1fr;
		}
		.right {
			padding-top: 0;
		}
		.spine {
			order: 3;
			border-inline: none;
			border-left: 1px solid var(--brass);
		}
	}
	@media (min-width: 1024px) and (prefers-reduced-motion: no-preference) {
		@supports (animation-timeline: view()) {
			/* Local perspective per piece avoids vertical vanishing-point drift across the 1500px corridor height. */
			.corridor {
				--persp: 1100px;
			}
			.spine li:not(.credit) {
				transform-origin: center bottom;
				will-change: transform;
				animation: plaque-walk linear both;
				animation-timeline: view();
				animation-range: entry 0% exit 100%;
			}
			.spine li.tonight {
				position: relative;
			}
			.spine li.tonight::after {
				content: '';
				position: absolute;
				inset: auto 0 -1px;
				height: 2px;
				background: var(--vermilion);
				transform-origin: left center;
				will-change: transform;
				animation: draw-tonight ease-out both;
				animation-timeline: view();
				animation-range: cover 12% cover 42%;
			}
			@keyframes plaque-walk {
				0% {
					transform: perspective(700px) translateZ(-40px) rotateX(55deg);
					opacity: 0.25;
					animation-timing-function: ease-out;
				}
				35%,
				65% {
					transform: none;
					opacity: 1;
					animation-timing-function: ease-in;
				}
				100% {
					transform: perspective(700px) translateZ(-30px) rotateX(-35deg);
					opacity: 0.3;
				}
			}
			@keyframes draw-tonight {
				from {
					transform: scaleX(0);
				}
				to {
					transform: scaleX(1);
				}
			}
		}
	}
</style>
