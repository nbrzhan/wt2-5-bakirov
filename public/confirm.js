document.querySelector('[data-confirm]')?.addEventListener('submit', event => {
  if (!window.confirm('Delete this event? This cannot be undone.')) event.preventDefault();
});
