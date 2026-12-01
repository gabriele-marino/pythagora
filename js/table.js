/* Pythagora — table of partials (frequencies, notated pitches, deviations). */
'use strict';

const PartialTable = (() => {
  let el = null;
  let cb = {};

  function init(container, callbacks) {
    el = container;
    cb = callbacks;
    el.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-id]');
      if (!row) return;
      const id = row.getAttribute('data-id');
      if (e.target.closest('.toggle')) cb.onToggleMute(id);
      else cb.onSelect(id, { toggle: true });
    });
    el.addEventListener('mouseover', (e) => {
      const row = e.target.closest('tr[data-id]');
      cb.onHover(row ? row.getAttribute('data-id') : null);
    });
    el.addEventListener('mouseleave', () => cb.onHover(null));
  }

  function devBar(c) {
    const v = Math.max(-50, Math.min(50, c));
    const w = Math.abs(v);
    const left = v < 0 ? 50 - w : 50;
    return `<span class="devbar"><i style="left:${left}%;width:${w}%"></i></span>`;
  }

  function render(state, chord, ui) {
    if (!el) return;
    const p = state.params;
    const ctx = Theory.spellingContext(p);
    const sub = p.series === 'subharmonic';
    const maxGain = Math.max(1e-6, ...chord.notes.map((n) => n.gain));
    const rows = [];
    const ordered = [...chord.notes].sort((a, b) => (a.n ?? 1e9) - (b.n ?? 1e9));
    for (const n of ordered) {
      const et = Theory.spell(Math.round(n.exactMidi), ctx);
      const ratio = n.kind === 'extra' ? '—' : sub ? `1/${Theory.trimNum(n.mult, 3)}` : Theory.trimNum(n.mult, 3);
      const db = 20 * Math.log10(Math.max(1e-9, n.gain) / maxGain);
      const cls = [n.muted ? 'muted' : '', ui.selected === n.id ? 'selected' : '', ui.hover === n.id ? 'hover' : '', n.edited ? 'edited' : ''].join(' ');
      const hz = n.exactFreq.toFixed(2);
      const sounding = n.edited && n.kind !== 'extra' ? `<small>→ ${n.freqNotated.toFixed(2)}</small>` : '';
      const written = chord.centsMode && Math.round(n.writtenCents) !== 0 ? ` <em>${Theory.formatCents(n.writtenCents)}</em>` : '';
      rows.push(`<tr data-id="${n.id}" class="${cls}" style="--h:${state.view.colorFamilies ? n.hue : 220}">
        <td><button class="toggle" title="${n.muted ? 'Unmute' : 'Mute'}" aria-pressed="${!n.muted}"></button></td>
        <td class="num"><span class="dot"></span>${n.kind === 'extra' ? '+' : n.n}</td>
        <td class="ratio">${ratio}</td>
        <td class="hz">${hz}${sounding}</td>
        <td class="note">${UI.noteHTML(n.spelled)}${written}</td>
        <td class="dev">${devBar(n.pureDev)}<span>${n.kind === 'extra' ? '' : Theory.formatCents(n.pureDev)}</span></td>
        <td class="et">${n.kind === 'extra' ? '' : UI.noteHTML(et, true) + ' <span>' + Theory.formatCents(n.etCents) + '</span>'}</td>
        <td class="lvl"><span class="lvlbar"><i style="width:${Math.max(2, 100 + db * (100 / 42))}%"></i></span><span>${db > -0.5 ? '0' : '−' + Math.abs(db).toFixed(0)} dB</span></td>
      </tr>`);
    }
    for (const s of chord.outOfRange) {
      rows.push(`<tr class="oor-row"><td></td><td class="num">${s.n}</td><td class="ratio">${sub ? '1/' : ''}${Theory.trimNum(s.mult, 3)}</td><td class="hz">${s.freq > 0 ? s.freq.toFixed(2) : '—'}</td><td colspan="4" class="oor-note">outside the notated range (C0–C9)</td></tr>`);
    }
    el.innerHTML = `<table class="partials">
      <thead><tr>
        <th></th><th>#</th><th>Ratio</th><th>Hz</th><th>Notated</th>
        <th title="How far the pure partial lies from the written pitch">Pure vs written</th>
        <th title="Nearest equal-tempered semitone and deviation in cents">12-TET · ¢ dev.</th>
        <th>Level</th>
      </tr></thead>
      <tbody>${rows.join('')}</tbody></table>`;
  }

  return { init, render };
})();
