<script lang="ts">
	import { page } from '$app/state';
	import Cabinet from '#mcp/ui/Cabinet.svelte';
</script>


<Cabinet origin={page.url.origin} />
