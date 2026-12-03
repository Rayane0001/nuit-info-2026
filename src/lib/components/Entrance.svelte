<script lang="ts">
	import Corridor from './Corridor.svelte';
	import Entrance3D from './Entrance3D.svelte';

	let { remaining, erased, behind = false, onstart, onreplay }: { remaining: number; erased: number; behind?: boolean; onstart: () => void; onreplay: () => void } = $props();
	let live = $state(false);
</script>

<header class="entree">
	<p class="mono kicker">Nuit de l'Info · 20ᵉ édition · Musée des réussites de l'Humanité · 2006 — 2046</p>
	<div class="grid">
		<div class="drawing">
			<Entrance3D lit={remaining} paused={behind} bind:active={live} />
			<!-- The ink drawing stays as the 3D's description for screen readers, and as the picture without WebGL. -->
			<div class:sr-only={live}><Corridor {erased} /></div>
		</div>
		<div class="aside">
			<h1>Inventaire avant oubli</h1>
			<p class="story">Un soir, vous avez tapé n'importe quoi dans une IA obscure. Elle vous a montré 2046. Vous en êtes revenu avec sept souvenirs du futur… et <em>ils s'effacent déjà</em>.</p>

			<ol class="rules">
				<li><strong>Remettez chaque objet à sa date</strong> : réussites de l'Humanité, sujets des Nuits de l'Info… avant que leur encre ne s'efface.</li>
				<li><strong>Chaque erreur efface un souvenir du futur</strong> : sept souvenirs de 2046 dépendent de votre inventaire.</li>
				<li><strong>Passez la ligne</strong> du 3 décembre 2026 et gravez trois futurs avec vos jetons.</li>
			</ol>

			<!-- svelte-ignore a11y_autofocus -->
			<button id="commencer" class="label-btn accent start" onclick={onstart} autofocus>Faites l'inventaire avant l'oubli !</button>
			<p class="mono remaining">Souvenirs restants : {remaining}</p>
			<button class="mono replay" onclick={onreplay}>▶ Revoir la bande-annonce</button>
		</div>
	</div>
</header>

<style>
	.entree {
		min-height: 100svh;
		display: flex;
		flex-direction: column;
		padding: 1rem clamp(1rem, 4vw, 3rem) 1.5rem;
		gap: 1rem;
	}
	.kicker {
		color: var(--ink-soft);
		border-bottom: var(--rule);
		padding-bottom: 0.5rem;
	}
	.grid {
		flex: 1;
		display: grid;
		grid-template-columns: minmax(0, 1.3fr) minmax(18rem, 1fr);
		gap: clamp(1rem, 4vw, 3.5rem);
		align-items: center;
	}
	h1 {
		font-size: clamp(2.6rem, 5.5vw, 4.4rem);
		font-weight: 450;
		letter-spacing: -0.01em;
		line-height: 1.02;
	}
	.story {
		font-size: 1.2rem;
		margin: 0.6rem 0 1rem;
		max-width: var(--measure);
	}
	.story em {
		color: var(--vermilion);
	}
	.start {
		margin-top: 1.4rem;
		font-size: 0.95rem;
		padding: 0.9em 1.6em;
	}
	.remaining {
		margin-top: 0.6rem;
		color: var(--ink-soft);
	}
	.rules {
		margin: 1rem 0 0;
		padding-left: 1.4rem;
		display: grid;
		gap: 0.3rem;
		max-width: var(--measure);
	}
	.replay {
		margin-top: 1rem;
		min-height: 44px;
		padding: 0;
		background: none;
		border: none;
		color: var(--ink-soft);
		text-decoration: underline;
		cursor: pointer;
	}
	.rules strong {
		font-weight: 600;
	}
	@media (max-width: 760px) {
		.grid {
			grid-template-columns: minmax(0, 1fr);
		}
		.drawing {
			max-height: 28svh;
			overflow: hidden;
		}
	}
</style>
