<script lang="ts">
  // Names what could not be loaded and offers a retry, in place of the content.
  let { error, onretry }: { error: Error; onretry: () => void } = $props();
</script>

<div class="load-error" role="alert">
  <p>{error.message}</p>
  <button type="button" class="plain-button" onclick={onretry}>Retry</button>
</div>

<style>
  .load-error {
    border: 1px solid #e8b4bc;
    background: #fff5f6;
    color: var(--danger);
    border-radius: 6px;
    padding: 0.6rem 0.8rem;
    margin: 0.75rem 0;
  }

  .load-error p {
    margin: 0 0 0.5rem;
  }
</style>
