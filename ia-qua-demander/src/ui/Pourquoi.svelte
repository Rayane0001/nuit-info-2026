<section class="block" aria-labelledby="pourquoi-title">
	<h2 id="pourquoi-title">Pourquoi l'IA ne peut pas approuver à votre place</h2>
	<p class="lead">Ce n'est pas une politesse demandée à l'IA : c'est le serveur du musée qui l'impose, quoi qu'elle écrive.</p>
	<ol>
		<li><strong>Deux clés différentes.</strong> Le billet donné à l'IA sert à regarder et à proposer. Approuver exige un secret rangé dans ce navigateur (cookie inaccessible au JavaScript), que l'IA ne voit jamais.</li>
		<li><strong>Aucun outil pour approuver.</strong> Le serveur MCP n'offre que des outils de lecture et <code>proposer_mise</code>. L'API publique des mises refuse tout billet d'IA.</li>
		<li><strong>Une décision liée à l'action exacte.</strong> Votre clic porte l'empreinte du billet, du jeton, du souvenir et de la proposition. Si un seul change, la décision est refusée.</li>
		<li><strong>Usage unique, trois minutes.</strong> Une proposition se décide une seule fois, avant d'expirer. Au moment d'approuver, le serveur revérifie que le souvenir est encore là et le jeton encore libre ; sinon, la proposition devient caduque.</li>
		<li><strong>Le message de l'IA reste un message.</strong> Son motif est affiché comme texte brut, jamais interprété : il peut tenter de vous convaincre, pas d'agir.</li>
	</ol>
	<p class="muted">Limite assumée : pas de compte ni d'OAuth ce soir. Le secret de ce navigateur vit deux heures ; le perdre, c'est fermer la visite.</p>
</section>

<style>
	.block { border-top: var(--rule); padding-top: 1rem; display: flex; flex-direction: column; gap: 0.8rem; }
	h2 { font-size: clamp(1.4rem, 3.5vw, 2rem); }
	.lead { font-style: italic; max-width: 44rem; }
	ol { margin: 0; padding-left: 1.4rem; display: flex; flex-direction: column; gap: 0.6rem; max-width: 46rem; }
	li::marker { font-family: var(--mono); color: var(--vermilion); }
	.muted { color: var(--ink-soft); font-size: 0.92rem; max-width: 46rem; }
	code { font-family: var(--mono); font-size: 0.85em; }
</style>
