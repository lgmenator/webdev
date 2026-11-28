import * as db from './db.js';
import { calculate, parseNum, validateReading, validateSettings, toCSV } from './calc.js';

const $ = (id) => document.getElementById(id);
const fmtNum = (n, d = 2) => Number(n).toLocaleString('uk-UA', { maximumFractionDigits: d });
const fmtMoney = (n) => Number(n).toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('uk-UA');
const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const state = { settings: null, readings: [] };

const last = () => state.readings[state.readings.length - 1];
const previousValue = () => (last() ? last().current : state.settings.initial);

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ---------- Налаштування ----------
function showSetup() {
  const s = state.settings;
  $('s-account').value = s?.account ?? '';
  $('s-name').value = s?.name ?? '';
  $('s-tariff').value = s ? String(s.tariff).replace('.', ',') : '4,32';
  $('s-initial').value = s ? String(s.initial).replace('.', ',') : '0';
  // Початковий показник можна змінювати, лише поки немає записів.
  $('s-initial').disabled = state.readings.length > 0;
  $('btn-setup-cancel').hidden = !s;
  $('setup-error').textContent = '';
  $('view-setup').hidden = false;
  $('view-main').hidden = true;
  $('btn-settings').hidden = true;
}

$('form-setup').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = {
    account: $('s-account').value.trim(),
    name: $('s-name').value.trim(),
    tariff: parseNum($('s-tariff').value),
    initial: state.readings.length ? state.settings.initial : parseNum($('s-initial').value),
  };
  const err = validateSettings(data);
  if (err) return ($('setup-error').textContent = err);
  await db.saveSettings(data);
  state.settings = data;
  showMain();
  toast('Параметри збережено');
});

$('btn-setup-cancel').addEventListener('click', showMain);
$('btn-settings').addEventListener('click', showSetup);

// ---------- Основний екран ----------
function showMain() {
  const s = state.settings;
  $('m-account').textContent = s.account;
  $('m-name').textContent = s.name || '';
  $('m-tariff').textContent = fmtNum(s.tariff, 4);
  $('view-setup').hidden = true;
  $('view-main').hidden = false;
  $('btn-settings').hidden = false;
  resetForm();
  renderHistory();
}

function resetForm() {
  $('r-date').value = today();
  $('r-previous').textContent = fmtNum(previousValue());
  $('r-current').value = '';
  $('reading-error').textContent = '';
  updatePreview();
}

function updatePreview() {
  const cur = parseNum($('r-current').value);
  const prev = previousValue();
  if (!Number.isFinite(cur) || cur < prev) {
    $('r-diff').textContent = '—';
    $('r-sum').textContent = '—';
    return;
  }
  const { diff, sum } = calculate(prev, cur, state.settings.tariff);
  $('r-diff').textContent = fmtNum(diff);
  $('r-sum').textContent = fmtMoney(sum);
}

$('r-current').addEventListener('input', () => {
  $('reading-error').textContent = '';
  updatePreview();
});

$('form-reading').addEventListener('submit', async (e) => {
  e.preventDefault();
  const date = $('r-date').value;
  const current = parseNum($('r-current').value);
  const previous = previousValue();
  const err = validateReading({ date, current, previous, lastDate: last()?.date });
  if (err) return ($('reading-error').textContent = err);

  const tariff = state.settings.tariff;
  const { diff, sum } = calculate(previous, current, tariff);
  await db.addReading({ date, previous, current, diff, tariff, sum });
  state.readings = await db.getReadings();
  resetForm();
  renderHistory();
  $('r-current').blur();
  toast(`Збережено: ${fmtNum(diff)} кВт·год, ${fmtMoney(sum)} грн`);
});

function renderHistory() {
  const ul = $('history');
  ul.innerHTML = '';
  $('history-empty').hidden = state.readings.length > 0;
  $('btn-export').hidden = state.readings.length === 0;
  const items = [...state.readings].reverse();
  items.forEach((r, i) => {
    const li = document.createElement('li');
    li.innerHTML = `
      <div class="h-main">
        <div class="h-date">${fmtDate(r.date)}</div>
        <div class="muted">${fmtNum(r.previous)} → ${fmtNum(r.current)}</div>
      </div>
      <div class="h-vals">
        <div>${fmtNum(r.diff)} кВт·год</div>
        <div class="accent">${fmtMoney(r.sum)} грн</div>
      </div>`;
    if (i === 0) {
      // Видаляти можна лише останній запис, щоб не розірвати ланцюжок показників.
      const del = document.createElement('button');
      del.className = 'icon-btn del';
      del.type = 'button';
      del.setAttribute('aria-label', 'Видалити останній показник');
      del.textContent = '✕';
      del.addEventListener('click', async () => {
        if (!confirm(`Видалити показник від ${fmtDate(r.date)}?`)) return;
        await db.deleteReading(r.id);
        state.readings = await db.getReadings();
        resetForm();
        renderHistory();
        toast('Показник видалено');
      });
      li.appendChild(del);
    }
    ul.appendChild(li);
  });
}

$('btn-export').addEventListener('click', () => {
  const csv = '﻿' + toCSV(state.settings, state.readings);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `pokaznyky_${state.settings.account}_${today()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

// ---------- Старт ----------
(async function init() {
  state.settings = await db.getSettings();
  state.readings = await db.getReadings();
  if (state.settings) showMain();
  else showSetup();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
