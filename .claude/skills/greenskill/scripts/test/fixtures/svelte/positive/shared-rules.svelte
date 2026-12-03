<script>
    const { rows, catalog, settings } = $props();
    const snapshot = JSON.parse(JSON.stringify(settings));
</script>

{#each rows as row}
    {@const record = catalog.find(entry => entry.id === row.id)}
    <p>{record?.name ?? snapshot.fallback}</p>
{/each}
