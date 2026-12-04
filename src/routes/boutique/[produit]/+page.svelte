<script lang="ts">
	import BoutiqueView from '#lib/components/BoutiqueView.svelte';

	let { data } = $props();
</script>

<svelte:head><title>{data.product.label} — Boutique du musée</title></svelte:head>

<main>
	<BoutiqueView product={data.product} shape={data.shape} siblings={data.siblings} />
</main>
