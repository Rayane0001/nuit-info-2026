<script lang="ts" module>
	import { ANIMAUX } from './course.ts';
	import { DEFIS } from './partie.svelte.ts';
	import { BANDE, DEUX_CERISES, GAINS, SYMBOLES, rend, type Symbole } from './rouleaux.ts';

	export type Jeu = 'roulette' | 'machine' | 'course' | 'blackjack' | 'coffre';
	const cote = (c: number) => `×${String(c).replace('.', ',')}`;
	/** What the house keeps out of 100 jetons staked, worked out from the rules themselves: a real casino does not post it. */
	const rendu = Math.round((BANDE.reduce((sum, a) => sum + BANDE.reduce((s2, b) => s2 + BANDE.reduce((s3, c) => s3 + rend([a, b, c]), 0), 0), 0) / BANDE.length ** 3) * 100);
	const gardes = ANIMAUX.map((a) => Math.round((1 - a.chance * a.cote) * 100));
	/** One sentence for the goal, three lines at most for the rules, and one coup played out: an example teaches faster than a rule. */
	const REGLES: Record<Jeu, { titre: string; but: string; lignes: string[]; exemple: string; maison?: string }> = {
		roulette: {
			titre: 'La roulette',
			but: "Devinez où la bille va s'arrêter, de 0 à 36.",
			lignes: ["Prenez un jeton, cliquez une case du tapis : il s'y pose. Misez sur autant de cases que vous voulez.", 'Le 0 est vert : il fait perdre toutes les mises à ×2.'],
			exemple: "Vous posez 10 jetons sur Rouge. La bille s'arrête sur le 14, qui est rouge : vous récupérez 20 jetons, soit 10 de gagnés.",
			maison: "Sur 100 jetons misés, la maison en garde 2,7 : c'est le rôle du zéro."
		},
		machine: {
			titre: 'La machine à sous',
			but: 'Alignez trois symboles identiques sur la ligne du milieu.',
			lignes: ['Vous tirez le levier, les trois rouleaux tournent puis se bloquent un par un.', 'Seule la ligne du milieu compte.'],
			exemple: 'Vous misez 10 jetons. Trois cloches sur la ligne du milieu : ×15, vous récupérez 150 jetons.',
			maison: `Sur 100 jetons joués, la machine en rend ${rendu} : à la longue, c'est elle qui gagne.`
		},
		course: {
			titre: 'La course',
			but: "Pariez sur l'animal qui arrivera premier.",
			lignes: ["Plus un animal gagne rarement, plus il paie : le Cheval est le favori, la Tortue l'outsider."],
			exemple: 'Vous misez 10 jetons sur la Tortue. Elle passe la ligne en tête : ×8, vous récupérez 80 jetons.',
			maison: `Sur 100 jetons misés, la maison en garde ${Math.min(...gardes)} à ${Math.max(...gardes)}, selon l'animal.`
		},
		blackjack: {
			titre: 'Le blackjack',
			but: 'Approchez-vous de 21 sans le dépasser, et faites mieux que la banque.',
			lignes: ["Les figures valent 10. L'as vaut 11, ou 1 si cela vous évite de dépasser 21.", 'Tirer : une carte de plus. Rester : vous gardez votre main. Doubler : mise doublée, une seule carte.', "La banque tire jusqu'à 17. Un as et un 10 d'entrée, c'est un blackjack : ×2,5.", "Conseil de l'IA : elle vous dit le coup qui gagne le plus souvent, et pourquoi."],
			exemple: 'Vous avez 10 et 6, soit 16. La banque montre un 6 : restez. Elle doit tirer, et dépasse souvent 21.',
			maison: "En suivant le conseil, la banque ne garde qu'environ 1 jeton sur 100 : c'est la table la moins chère."
		},
		coffre: {
			titre: 'Le Gardien',
			but: `Le Gardien du musée garde ${DEFIS.length} souvenirs. Battez-le au blackjack pour racheter chacun.`,
			lignes: ["Il voit vos cartes : il tire tant qu'il a moins que vous, quitte à sauter.", 'Vous gagnez le duel : le souvenir est racheté, vous gardez tous vos jetons.', 'Vous perdez : il prend son péage, et vous revenez quand vous avez de nouveau le prix.'],
			exemple: 'Vous restez à 19. Le Gardien a 17 : il doit tirer. Il reçoit un 8, cela fait 25 : il saute, la manche est pour vous.'
		}
	};
</script>

<script lang="ts">
	import { dessiner } from './symboles.ts';

	let { jeu, onclose }: { jeu: Jeu | null; onclose: () => void } = $props();
	let dialog: HTMLDialogElement;
	// The last game shown stays written while the window closes.
	let shown = $state<Jeu>('roulette');
	$effect(() => {
		if (jeu) shown = jeu;
		if (jeu && !dialog.open) dialog.showModal();
		if (!jeu && dialog.open) dialog.close();
	});
	const regle = $derived(REGLES[shown]);
	const icone = (canvas: HTMLCanvasElement, symbole: Symbole) => dessiner(canvas.getContext('2d')!, symbole, canvas.width);
</script>

<!-- The window says it is closed the moment it is asked to: its own « close » event comes a beat later, and a key pressed in between must already reach the table. -->
<dialog bind:this={dialog} onclose={onclose} oncancel={onclose} aria-labelledby="regles-titre">
	<p class="mono kicker">Règles</p>
	<h2 id="regles-titre">{regle.titre}</h2>
	<p class="but">{regle.but}</p>
	<ul>
		{#each regle.lignes as ligne (ligne)}<li>{ligne}</li>{/each}
	</ul>
	{#if shown === 'coffre'}
		<table class="registre">
			<caption class="sr-only">Les trois duels du Gardien</caption>
			<thead>
				<tr><th scope="col">Souvenir</th><th scope="col">Prix en jetons</th><th scope="col">Manches à gagner</th><th scope="col">Péage si perdu</th></tr>
			</thead>
			<tbody>
				{#each DEFIS as d, i (d.prix)}
					<tr><th scope="row">{i + 1}</th><td>{d.prix}</td><td>{d.manches}</td><td>{d.prix * 0.4}</td></tr>
				{/each}
			</tbody>
		</table>
	{:else if shown === 'course'}
		<table class="registre">
			<caption class="sr-only">Ce que paie chaque animal</caption>
			<thead>
				<tr><th scope="col">Dossard</th><th scope="col">Animal</th><th scope="col">Paie</th><th scope="col">10 misés rendent</th></tr>
			</thead>
			<tbody>
				{#each ANIMAUX as a, i (a.id)}
					<tr><th scope="row">{i + 1}</th><td>{a.nom}</td><td>{cote(a.cote)}</td><td>{10 * a.cote}</td></tr>
				{/each}
			</tbody>
		</table>
	{:else if shown === 'roulette'}
		<table class="registre">
			<caption class="sr-only">Ce que paie chaque mise</caption>
			<thead>
				<tr><th scope="col">Vous misez sur</th><th scope="col">Paie</th><th scope="col">10 misés rendent</th></tr>
			</thead>
			<tbody>
				<tr><th scope="row">Rouge, Noir, Pair, Impair, 1 à 18, 19 à 36</th><td>×2</td><td>20</td></tr>
				<tr><th scope="row">Un numéro, de 0 à 36</th><td>×36</td><td>360</td></tr>
			</tbody>
		</table>
	{/if}
	{#if shown === 'machine'}
		<table class="gains">
			<caption class="sr-only">Ce que paie chaque ligne</caption>
			<tbody>
				{#each SYMBOLES as s (s)}
					<tr>
						<th scope="row"><span>{#each [0, 1, 2] as i (i)}<canvas width="56" height="56" use:icone={s} aria-hidden="true"></canvas>{/each}</span><span class="sr-only">Trois {s === 'sept' ? 'sept' : s === 'bar' ? 'BAR' : `${s}s`}</span></th>
						<td class="mono">×{GAINS[s]}</td>
					</tr>
				{/each}
				<tr>
					<th scope="row"><span><canvas width="56" height="56" use:icone={'cerise'} aria-hidden="true"></canvas><canvas width="56" height="56" use:icone={'cerise'} aria-hidden="true"></canvas><span class="autre">+ un autre</span></span><span class="sr-only">Deux cerises</span></th>
					<td class="mono">×{DEUX_CERISES}</td>
				</tr>
			</tbody>
		</table>
	{/if}
	<p class="exemple"><span class="mono">Exemple</span> {regle.exemple}</p>
	{#if regle.maison}<p class="maison"><span class="mono">Ce qu'un casino n'affiche pas</span> {regle.maison}</p>{/if}
	<form method="dialog" onsubmit={onclose}><button class="label-btn accent">J'ai compris <kbd>Entrée</kbd></button></form>
</dialog>

<style>
	dialog {
		--paper: #141413;
		--ink: #f5f0e6;
		--ink-soft: #b9b4a8;
		--vermilion: #f0564a;
		width: min(34rem, calc(100vw - 1.5rem));
		max-height: calc(100svh - 1.5rem);
		padding: clamp(1rem, 4vw, 1.6rem);
		background: var(--paper);
		color: var(--ink);
		border: 1px solid var(--ink);
		overflow-y: auto;
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.65);
	}
	.kicker {
		color: var(--ink-soft);
	}
	h2 {
		font-size: 1.7rem;
		font-weight: 400;
	}
	.but {
		font-size: 1.2rem;
	}
	ul {
		margin: 0;
		padding-left: 1.1rem;
		display: grid;
		gap: 0.3rem;
	}
	.exemple {
		padding: 0.6rem 0.8rem;
		border-left: 3px solid var(--vermilion);
		background: rgb(245 240 230 / 0.07);
	}
	.maison {
		color: var(--ink-soft);
	}
	:is(.exemple, .maison) span {
		display: block;
		font-size: 0.75rem;
		color: var(--ink-soft);
	}
	/* Tables ruled like a page of the museum's ledger: mono figures, a brass rule under the headings, a hairline between entries. */
	table {
		width: 100%;
		border-collapse: collapse;
		border-top: 3px solid var(--ink);
		border-bottom: 1px solid var(--ink);
		font-family: var(--mono);
		font-size: 0.82rem;
	}
	:is(th, td) {
		padding: 0.45rem 0.6rem;
		font-weight: 400;
		text-align: left;
		vertical-align: middle;
	}
	thead th {
		font-size: 0.68rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-soft);
		border-bottom: 2px solid var(--brass);
	}
	tbody tr + tr :is(th, td) {
		border-top: 1px solid rgb(245 240 230 / 0.18);
	}
	tbody tr:nth-child(odd) {
		background: rgb(245 240 230 / 0.05);
	}
	td {
		color: var(--brass);
	}
	.registre td:last-child {
		color: var(--ink);
	}
	/* On a narrow phone the columns close up rather than run off the sheet. */
	@media (max-width: 30rem) {
		:is(th, td) {
			padding: 0.4rem 0.3rem;
		}
		thead th {
			letter-spacing: 0;
		}
	}
	.gains th > span:first-child {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	.gains td {
		width: 5rem;
		font-size: 1.15rem;
		text-align: right;
	}
	canvas {
		width: 1.9rem;
		height: 1.9rem;
		background: #efe9dc;
	}
	.autre {
		padding-left: 0.4rem;
		color: var(--ink-soft);
	}
	kbd {
		font-family: var(--mono);
		font-size: 0.85em;
		padding: 0.05rem 0.4rem;
		border: 1px solid currentColor;
	}
	form {
		display: flex;
	}
</style>
