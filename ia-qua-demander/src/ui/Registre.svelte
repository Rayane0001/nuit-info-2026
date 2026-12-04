<script lang="ts">
	import { memories } from '#lib/collection.ts';
	import { formatShare, type Tally } from '#lib/ledger.ts';

	let { registre, mine }: { registre: Tally; mine: string[] } = $props();

	const ia = $derived(Object.values(registre.lines).reduce((n, l) => n + l.ia, 0));
</script>

<section class="block" aria-labelledby="reg-title">
	<h2 id="reg-title">L'effet sur le registre partagé</h2>
	<p class="lead">Une mise approuvée entre au même registre que celles des visiteurs, marquée « IA ».</p>
	<p class="mono totals">
		{registre.total} mise{registre.total > 1 ? 's' : ''} au registre · visiteurs {registre.total - ia} · IA {ia}
	</p>
	<ul>
		{#each memories as m (m.id)}
			{@const l = registre.lines[m.id]}
			{#if l}
				<li class:mine={mine.includes(m.id)}>
					<p class="row">
						<span>{m.title}{#if mine.includes(m.id)}<span class="mono tag"> · misé par votre IA</span>{/if}</span>
						<span class="mono">{l.count - l.ia} visiteur{l.count - l.ia > 1 ? 's' : ''} · {l.ia} IA · {formatShare(l.share)}</span>
					</p>
					<span class="bar" aria-hidden="true">
						<span class="h" style="--w: {registre.total ? ((l.count - l.ia) / registre.total) * 100 : 0}%"></span><span
							class="i"
							style="--w: {registre.total ? (l.ia / registre.total) * 100 : 0}%"
						></span>
					</span>
				</li>
			{/if}
		{/each}
	</ul>
	<p class="mono muted legend"><span class="key h"></span> visiteurs (voie publique du musée) <span class="key i"></span> IA (approuvées dans un Cabinet)</p>
	<a href="/recolement">D'où vient ce chiffre ?</a>
</section>

<style>
	.block { border-top: var(--rule); padding-top: 1rem; display: flex; flex-direction: column; gap: 0.8rem; min-width: 0; }
	h2 { font-size: clamp(1.4rem, 3.5vw, 2rem); }
	.lead { font-style: italic; }
	.muted, .totals { color: var(--ink-soft); }
	ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.7rem; }
	.row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.2rem 1rem; }
	.row .mono { white-space: nowrap; }
	.tag { color: var(--vermilion); }
	.bar { display: flex; height: 6px; background: color-mix(in srgb, var(--brass) 25%, transparent); margin-top: 0.2rem; }
	.bar span { width: var(--w); transition: width 0.4s ease; }
	.h { background: var(--ink); }
	.i { background: var(--vermilion); }
	.legend { display: flex; align-items: center; gap: 0.4rem; }
	.key { display: inline-block; width: 0.9rem; height: 6px; }
</style>
