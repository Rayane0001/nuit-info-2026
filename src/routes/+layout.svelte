<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Inventaire avant oubli — Musée des réussites de l'Humanité</title>
</svelte:head>

{@render children()}
