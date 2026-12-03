<script>
    const { rows, catalog, settings } = $props();
    const snapshot = structuredClone(settings);
    const byId = $derived(new Map(catalog.map(entry => [entry.id, entry])));
</script>

{#each rows as row}
    {@const record = byId.get(row.id)}
    <p>{record?.name ?? snapshot.fallback}</p>
{/each}
