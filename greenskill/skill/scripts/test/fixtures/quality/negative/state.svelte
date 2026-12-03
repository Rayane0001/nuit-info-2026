<script>
  let counter = $state(0);
  let title = $state("Accueil");
  $effect(() => {
    let counter = 0;
    counter += title.length;
    localStorage.setItem("titleLength", String(counter));
  });
</script>
<button onclick={() => counter++}>{counter}</button>
