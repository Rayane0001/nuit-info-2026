<script>
  let counter = $state(0);
  $effect(() => {
    counter = counter + 1;
  });
</script>
<p>{counter}</p>
