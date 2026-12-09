export function createGenreFilter(container, genres, onChange, initialSelection = []) {
  const selected = new Set(initialSelection);
  const chips = new Map();
  container.replaceChildren();
  container.hidden = genres.length === 0;

  function render() {
    for (const [id, chip] of chips) {
      chip.setAttribute('aria-pressed', String(id === null ? selected.size === 0 : selected.has(id)));
    }
  }

  function addChip(id, label, action) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = label;
    chip.addEventListener('click', action);
    chips.set(id, chip);
    container.append(chip);
  }

  function reset() {
    if (!selected.size) return;
    selected.clear();
    render();
    return onChange([]);
  }

  if (genres.length) {
    addChip(null, '전체', reset);
    for (const { id, label } of genres) {
      addChip(id, label, () => {
        if (!selected.delete(id)) selected.add(id);
        render();
        return onChange([...selected]);
      });
    }
  }
  render();

  return {
    reset,
    select(id) {
      if (selected.has(id)) return;
      selected.add(id);
      render();
      return onChange([...selected]);
    },
  };
}
