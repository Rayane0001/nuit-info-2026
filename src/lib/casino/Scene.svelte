<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { NoToneMapping } from 'three';
	import Acteurs, { type SceneProps } from './Acteurs.svelte';

	let props: SceneProps = $props();
</script>

<!-- No tone mapping: the palette must reach the screen exactly as the corridor defines it. -->
<Canvas renderMode="always" toneMapping={NoToneMapping} dpr={[1, 2]} shadows={false}>
	<Acteurs {...props} />
</Canvas>
