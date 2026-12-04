'use strict';

// ---- Conversion ----
// Temperature: °F = °C × 9/5 + 32    Delta: Δ°F = Δ°C × 9/5 (no +32)
const toF = (c, mode) => (mode === 'abs' ? c * 9 / 5 + 32 : c * 9 / 5);
const toC = (f, mode) => (mode === 'abs' ? (f - 32) * 5 / 9 : f * 5 / 9);

// Round to 2 decimals, drop trailing zeros, never show -0
function fmt(n) {
  if (!Number.isFinite(n)) return '';
  let r = Math.round(n * 100) / 100;
  if (Object.is(r, -0)) r = 0;
  return String(r);
}

// Accept complete numbers only; partial input such as "-", "." or "" returns NaN
function parse(text) {
  const s = text.trim().replace(',', '.');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}

// ---- Quick reference values (typical) ----
const REFS = {
  abs: [
    { f: 55, label: 'Supply Air SP' }, { f: 160, label: 'HTG Supply SP' },
    { f: 140, label: 'DHW Supply SP' }, { c: 22, label: 'Room Typical' },
    { c: -20, label: 'GTA Winter Design' }, { c: 15, label: 'Heating Trigger Temp' },
  ],
  delta: [
    { c: 1, label: '1 K difference' }, { c: 5, label: '5 K difference' },
    { f: 1, label: 'Deadband 1°F' }, { f: 2, label: 'Setpoint offset' },
    { f: 10, label: 'CHW ΔT' }, { f: 20, label: 'HW ΔT' },
    { f: 20, label: 'Air-side ΔT' }, { c: 10, label: '10 K difference' },
  ],
};

// ---- State and elements ----
const $ = (id) => document.getElementById(id);
const el = {
  inC: $('inC'), inF: $('inF'), cardC: $('cardC'), cardF: $('cardF'),
  labelC: $('labelC'), labelF: $('labelF'), formula: $('formula'),
  kelvin: $('kelvin'), deltaNote: $('deltaNote'), refs: $('refs'),
  modeAbs: $('modeAbs'), modeDelta: $('modeDelta'), statusText: $('statusText'),
};
const state = { mode: 'abs', last: 'c' };

function clean(text) {
  return text.replace(/[^\d.,-]/g, '');
}

function setActive(which) {
  state.last = which;
  el.cardC.classList.toggle('active', which === 'c');
  el.cardF.classList.toggle('active', which === 'f');
}

// Kelvin is computed from the unrounded °C value
function updateKelvin(cExact) {
  el.kelvin.textContent = 'K = ' + (Number.isNaN(cExact) ? '—' : fmt(cExact + 273.15));
}

// Recalculate the other side from one side (never rewrites the field being edited)
function recalc(from) {
  let c;
  if (from === 'c') {
    c = parse(el.inC.value);
    el.inF.value = Number.isNaN(c) ? '' : fmt(toF(c, state.mode));
  } else {
    const f = parse(el.inF.value);
    c = Number.isNaN(f) ? NaN : toC(f, state.mode);
    el.inC.value = fmt(c);
  }
  updateKelvin(c);
}

function onInput(which) {
  const input = which === 'c' ? el.inC : el.inF;
  const cleaned = clean(input.value);
  if (cleaned !== input.value) input.value = cleaned;
  setActive(which);
  recalc(which);
}

function toggleSign(which) {
  const input = which === 'c' ? el.inC : el.inF;
  const v = input.value;
  input.value = v.startsWith('-') ? v.slice(1) : '-' + v;
  setActive(which);
  recalc(which);
}

function renderRefs() {
  const isAbs = state.mode === 'abs';
  el.refs.replaceChildren(...REFS[state.mode].map((r) => {
    const isC = r.c !== undefined;
    const unit = isAbs ? (isC ? '°C' : '°F') : (isC ? 'Δ°C' : 'Δ°F');
    const btn = document.createElement('button');
    btn.type = 'button';
    const val = document.createElement('span');
    val.className = 'val';
    val.textContent = (isC ? r.c : r.f) + ' ' + unit;
    const lbl = document.createElement('span');
    lbl.className = 'lbl';
    lbl.textContent = r.label;
    btn.append(val, lbl);
    btn.addEventListener('click', () => {
      const which = isC ? 'c' : 'f';
      (isC ? el.inC : el.inF).value = String(isC ? r.c : r.f);
      setActive(which);
      recalc(which);
    });
    return btn;
  }));
}

function setMode(mode) {
  state.mode = mode;
  const isAbs = mode === 'abs';
  el.modeAbs.setAttribute('aria-pressed', String(isAbs));
  el.modeDelta.setAttribute('aria-pressed', String(!isAbs));
  el.labelC.textContent = isAbs ? 'Celsius °C' : 'Delta Δ°C';
  el.labelF.textContent = isAbs ? 'Fahrenheit °F' : 'Delta Δ°F';
  el.formula.textContent = isAbs ? '°F = °C × 9/5 + 32' : 'Δ°F = Δ°C × 1.8';
  el.kelvin.hidden = !isAbs;
  el.deltaNote.hidden = isAbs;
  renderRefs();
  recalc(state.last); // Recalculate from the last edited side
}

// ---- Event bindings ----
el.inC.addEventListener('input', () => onInput('c'));
el.inF.addEventListener('input', () => onInput('f'));
el.inC.addEventListener('focus', () => setActive('c'));
el.inF.addEventListener('focus', () => setActive('f'));
$('negC').addEventListener('click', () => toggleSign('c'));
$('negF').addEventListener('click', () => toggleSign('f'));
el.modeAbs.addEventListener('click', () => setMode('abs'));
el.modeDelta.addEventListener('click', () => setMode('delta'));

setMode('abs');

// ---- Offline: register the service worker ----
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => { el.statusText.textContent = 'Available offline'; })
    .catch(() => { el.statusText.textContent = 'Offline cache unavailable'; });
} else {
  el.statusText.textContent = 'Offline not supported in this browser';
}
