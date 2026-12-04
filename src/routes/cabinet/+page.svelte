<script lang="ts">
	import { page } from '$app/state';
	import Cabinet from '#mcp/ui/Cabinet.svelte';
</script>

<svelte:head>
	<title>Cabinet du Conservateur — Inventaire avant oubli</title>
</svelte:head>

<Cabinet origin={page.url.origin} />
