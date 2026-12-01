/* Pythagora — bootstrap: wires the views to the store. */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  UI.init();
  Tour.init();

  const setHover = (id) => { if (Store.ui.hover !== id) Store.setUi({ hover: id }); };
  const common = {
    onSelect: (id, opts) => UI.select(id, opts),
    onToggleMute: (id) => UI.toggleMute(id),
    onHover: (id, x, y) => { setHover(id); UI.showTooltip(id, x, y); },
    onDragState: (v) => UI.setDragging(v),
    requestRender: () => Store.refresh(),
  };

  Notation.init(document.getElementById('score'), { ...common, onAdd: (m) => UI.addNote(m) });
  Spectrum.init(document.getElementById('spectrum'), common);
  PartialTable.init(document.getElementById('table'), { ...common, onHover: setHover });

  Store.subscribe((state, chord, ui) => {
    UI.render(state, chord, ui);
    Notation.render(state, chord, ui);
    Spectrum.render(state, chord, ui);
    PartialTable.render(state, chord, ui);
  });

  Store.clearHash();
  Store.refresh();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => Store.refresh());
});
