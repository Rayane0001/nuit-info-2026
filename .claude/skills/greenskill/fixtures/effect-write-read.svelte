<script lang="ts">
	let remaining = $state(7);

	$effect(() => {
		if (remaining > 3) {
			remaining = remaining - 1;
		}
	});
</script>

<p>Souvenirs restants : {remaining}</p>
