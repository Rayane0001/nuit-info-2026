<script lang="ts">
	import { ANIMAUX, courir, rend } from './course.ts';
	import Mise from './Mise.svelte';
	import type { Partie } from './partie.svelte.ts';
	import type { Part } from './plan.ts';
	import { touche } from './touches.ts';

	let { partie }: { partie: Partie } = $props();
	let choix = $state<number | null>(null);
	let etat = $state('Choisissez votre animal, puis donnez le départ.');
	const cote = (c: number) => `×${String(c).replace('.', ',')}`;

	function choisir(n: number) {
		if (partie.busy || !ANIMAUX[n]) return;
		choix = n;
		partie.salle?.lineUp();
		etat = `Vous misez sur ${ANIMAUX[n].nom} (${cote(ANIMAUX[n].cote)}).`;
	}

	async function depart() {
		if (partie.busy) return;
		if (choix === null) return void (etat = "Choisissez d'abord un animal.");
		const staked = partie.mise;
		if (staked > partie.pile) return void (etat = 'Il ne reste pas assez de jetons pour cette mise.');
		const pick = choix;
		partie.open(staked);
		partie.salle?.lineUp();
		etat = 'Ils sont partis !';
		const ordre = courir(partie.random);
		await partie.shows(partie.salle?.race(ordre), 7);
		const back = Math.round(staked * rend(pick, ordre));
		etat = `${ANIMAUX[ordre[0]].nom} gagne, devant ${ANIMAUX[ordre[1]].nom}. ${back ? `Gagné : +${back - staked} jetons.` : `Perdu : −${staked} jetons.`}`;
		partie.close(staked, back);
	}

	const onpart = (part: Part) => (part.kind === 'coureur' ? choisir(part.n) : part.kind === 'depart' && depart());
	$effect(() => {
		partie.onpart = onpart;
		return () => {
			if (partie.onpart === onpart) partie.onpart = null;
		};
	});

	function key(e: KeyboardEvent) {
		const k = touche(e, partie.pause);
		if (ANIMAUX[Number(k) - 1]) choisir(Number(k) - 1);
		else if (k === 'go') depart();
		else if (k === 'arrowleft' || k === 'arrowright') partie.changer(k === 'arrowleft' ? -1 : 1);
		else return;
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />

<p class="etat" aria-live="polite">{etat}</p>
<div class="barre">
	<Mise {partie} />
	{#each ANIMAUX as a, i (a.id)}
		<button class="label-btn" aria-pressed={choix === i} disabled={partie.busy} onclick={() => choisir(i)}><kbd>{i + 1}</kbd> <span class="robe {a.id}"></span>{a.nom} {cote(a.cote)}</button>
	{/each}
	<button class="label-btn accent" disabled={partie.busy || choix === null} onclick={depart}><kbd>Espace</kbd> Départ</button>
</div>

<style>
	/* Each animal's coat, as on its figurine; the name beside it says it without colour. */
	.robe {
		display: inline-block;
		width: 0.7em;
		height: 0.7em;
		margin-right: 0.35em;
		border: 1px solid currentColor;
	}
	.cheval {
		background: #8a4f26;
	}
	.levrier {
		background: #a3a19c;
	}
	.lievre {
		background: #c49a5e;
	}
	.tortue {
		background: #4f8a4a;
	}
</style>
