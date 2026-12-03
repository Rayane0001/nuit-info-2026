<script lang="ts">
	import Corridor from './Corridor.svelte';

	let { remaining, erased, onstart, onreplay }: { remaining: number; erased: number; onstart: () => void; onreplay: () => void } = $props();

	let typed = $state('');
	let answered = $state(false);

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (answered) return;
		answered = true;
		// Let the answer be read before the corridor opens.
		setTimeout(onstart, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1600);
	}
</script>

<header class="entree">
	<p class="mono kicker">Nuit de l'Info · 20ᵉ édition · Musée des réussites de l'Humanité · 2006 — 2046</p>
	<div class="grid">
		<div class="drawing"><Corridor {erased} /></div>
		<div class="aside">
			<h1>Inventaire avant oubli</h1>
			<p class="story">Un soir, vous avez tapé n'importe quoi dans une IA obscure. Elle vous a montré 2046. Vous en êtes revenu avec sept souvenirs du futur… et <em>ils s'effacent déjà</em>.</p>

			<form class="terminal" onsubmit={submit}>
				<label for="prompt" class="mono">Faites comme vous : tapez n'importe quoi, puis Entrée</label>
				<div class="line">
					<span class="mono chevron" aria-hidden="true">›</span>
					<!-- svelte-ignore a11y_autofocus -->
					<input id="prompt" bind:value={typed} autocomplete="off" spellcheck="false" maxlength="80" disabled={answered} autofocus />
					<button class="label-btn accent" disabled={answered}>Entrée</button>
				</div>
				{#if answered}
					<p class="mono answer" role="status">IA › 2046. Souvenirs restants : {remaining}. Le temps presse.</p>
				{/if}
			</form>

			<ol class="rules">
				<li><strong>Visitez</strong> six réussites réelles, 2006 — 2026 : chacune fut un pari, et il a été tenu.</li>
				<li><strong>Passez la ligne</strong> du 3 décembre 2026 : sept souvenirs de 2046 commencent à s'effacer.</li>
				<li><strong>Posez vos trois jetons</strong> sur ceux que vous voulez voir arriver. Le reste s'efface.</li>
			</ol>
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
	.terminal {
		border: 2px solid var(--ink);
		padding: 0.8rem 1rem 1rem;
		background: color-mix(in srgb, var(--ink) 4%, var(--paper));
	}
	.terminal label {
		display: block;
		font-size: 0.78rem;
		color: var(--ink-soft);
		margin-bottom: 0.5rem;
	}
	.line {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.chevron {
		color: var(--vermilion);
		font-size: 1.4rem;
	}
	input {
		flex: 1;
		min-width: 0;
		min-height: 44px;
		font: 1.15rem var(--mono);
		color: var(--ink);
		background: transparent;
		border: none;
		border-bottom: 2px solid var(--ink);
		border-radius: 0;
		caret-color: var(--vermilion);
	}
	input:focus-visible {
		outline: none;
		border-bottom-color: var(--vermilion);
	}
	.answer {
		margin-top: 0.7rem;
		color: var(--vermilion);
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
