<script lang="ts">
	import Mise from './Mise.svelte';
	import type { Partie } from './partie.svelte.ts';
	import type { Part } from './plan.ts';
	import { NOM, ligne, rend, suspense, tirer } from './rouleaux.ts';
	import { touche } from './touches.ts';

	let { partie }: { partie: Partie } = $props();
	let etat = $state('Tirez le levier : trois symboles identiques sur la ligne du milieu, et vous gagnez.');

	async function tirerLevier() {
		if (partie.busy) return;
		const staked = partie.mise;
		if (staked > partie.pile) return void (etat = 'Il ne reste pas assez de jetons pour cette mise.');
		partie.open(staked);
		etat = 'Les rouleaux tournent…';
		const arrets = tirer(partie.random);
		const line = ligne(arrets);
		await partie.shows(partie.salle?.pull(arrets, suspense(line)), 5);
		const fois = rend(line);
		etat = `${line.map((s) => NOM[s]).join(' · ')}. ${fois ? `×${fois} : +${staked * fois - staked} jetons.` : suspense(line) ? `Presque ! Perdu : −${staked} jetons.` : `Perdu : −${staked} jetons.`}`;
		partie.close(staked, staked * fois);
	}

	const onpart = (part: Part) => part.kind === 'levier' && tirerLevier();
	$effect(() => {
		partie.onpart = onpart;
		return () => {
			if (partie.onpart === onpart) partie.onpart = null;
		};
	});

	function key(e: KeyboardEvent) {
		const k = touche(e, partie.pause);
		if (k === 'go') tirerLevier();
		else if (k === 'c' && !partie.busy) partie.demander('machine');
		else if (k === 'arrowleft' || k === 'arrowright') partie.changer(k === 'arrowleft' ? -1 : 1);
		else return;
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />

<p class="etat" aria-live="polite">{etat}</p>
<div class="barre">
	<Mise {partie} />
	<button class="label-btn" disabled={partie.busy} onclick={() => partie.demander('machine')}><kbd>C</kbd> Conseil de l'IA</button>
	<button class="label-btn accent" disabled={partie.busy} onclick={tirerLevier}><kbd>Espace</kbd> Tirer le levier</button>
</div>
