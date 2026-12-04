<script lang="ts">
	let { billet, origin }: { billet: string; origin: string } = $props();

	const mcpUrl = $derived(`${origin}/mcp`);
	const consigne = $derived(
		`Tu visites le Musée des réussites de l'Humanité par son serveur MCP. Ton billet de visite : ${billet}. ` +
			`Commence par etat_de_la_visite avec ce billet, parcours la collection, puis propose jusqu'à 3 mises avec proposer_mise en donnant ton motif. ` +
			`Tu ne peux pas miser toi-même : je déciderai de chaque proposition dans le Cabinet du Conservateur.`
	);
	// The billet travels as a Bearer header so the AI need not repeat it; the tools still accept it as an argument.
	const claudeCode = $derived(`claude mcp add --transport http musee ${mcpUrl} --header "Authorization: Bearer ${billet}"`);
	const jsonConfig = $derived(
		JSON.stringify({ mcpServers: { musee: { type: 'http', url: mcpUrl, headers: { Authorization: `Bearer ${billet}` } } } }, null, 2)
	);

	let copied = $state('');

	async function copy(label: string, text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = `${label} copié.`;
		} catch {
			copied = `Copie impossible ici : sélectionnez le texte de « ${label} » à la main.`;
		}
	}
</script>

<article class="billet" aria-labelledby="billet-title">
	<header class="head">
		<p class="mono">Billet de visite · source IA · valable 2 h</p>
		<h2 id="billet-title" tabindex="-1">Le billet de votre IA</h2>
	</header>

	<div class="row">
		<code class="ticket" aria-label="Numéro du billet">{billet}</code>
		<button type="button" class="label-btn accent" onclick={() => copy('Billet', billet)}>Copier le billet</button>
	</div>
	<p class="note">Ce billet permet à l'IA de regarder et de proposer. Il ne permet pas d'approuver : cela reste dans ce navigateur.</p>

	<section class="step" aria-labelledby="consigne-title">
		<h3 id="consigne-title"><span class="mono num">1</span> La consigne à coller dans votre IA</h3>
		<p class="paste">{consigne}</p>
		<button type="button" class="label-btn" onclick={() => copy('Consigne', consigne)}>Copier la consigne</button>
	</section>

	<section class="step" aria-labelledby="branch-title">
		<h3 id="branch-title"><span class="mono num">2</span> Brancher l'IA sur le musée</h3>
		<p>Claude Code :</p>
		<pre><code>{claudeCode}</code></pre>
		<button type="button" class="label-btn" onclick={() => copy('Commande Claude Code', claudeCode)}>Copier la commande</button>
		<p>Autre client MCP (transport HTTP) :</p>
		<pre><code>{jsonConfig}</code></pre>
		<button type="button" class="label-btn" onclick={() => copy('Configuration JSON', jsonConfig)}>Copier la configuration</button>
	</section>

	<p class="mono copied" role="status">{copied}</p>
</article>

<style>
	.billet {
		border: 1px dashed var(--ink);
		padding: clamp(1rem, 3vw, 1.6rem);
		display: flex;
		flex-direction: column;
		gap: 1rem;
		background: color-mix(in srgb, var(--paper) 88%, var(--brass));
	}
	.head { border-bottom: 1px dashed var(--ink); padding-bottom: 0.6rem; }
	h2 { font-size: clamp(1.4rem, 3.5vw, 2rem); margin-top: 0.3rem; }
	h3 { font-size: 1.15rem; display: flex; gap: 0.6rem; align-items: baseline; }
	.num { border: var(--rule); border-radius: 50%; width: 1.7rem; height: 1.7rem; display: inline-grid; place-items: center; flex: none; }
	.row { display: flex; flex-wrap: wrap; gap: 0.7rem; align-items: center; }
	.ticket {
		font-family: var(--mono);
		font-size: clamp(0.8rem, 2.6vw, 1.05rem);
		letter-spacing: 0.04em;
		padding: 0.5rem 0.7rem;
		border: var(--rule);
		background: var(--paper);
		overflow-wrap: anywhere;
		user-select: all;
	}
	.note { font-style: italic; color: var(--ink-soft); max-width: var(--measure); }
	.step { border-top: var(--rule); padding-top: 0.9rem; display: flex; flex-direction: column; gap: 0.6rem; align-items: flex-start; }
	code { font-family: var(--mono); }
	.paste { border-left: 3px solid var(--brass); padding-left: 0.8rem; max-width: 44rem; user-select: all; }
	pre {
		margin: 0;
		max-width: 100%;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		padding: 0.6rem 0.8rem;
		background: var(--ink);
		color: var(--paper);
		font-family: var(--mono);
		font-size: 0.8rem;
		line-height: 1.5;
	}
	.copied:empty { display: none; }
</style>
