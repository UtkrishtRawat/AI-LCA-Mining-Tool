// LCA Mining Calculator - student prototype (SIH 2025 idea)
// All emission/energy/water factors below are ILLUSTRATIVE sample values
// chosen to demonstrate the calculation flow. They are not measured plant
// data and must not be used for real reporting.

// Per ton of ORE processed (front end of the chain)
const ORE_PROCESSES = {
  extraction: { name: 'Ore extraction', energyKwh: 15, waterM3: 2.5, co2Kg: 12, wasteT: 0.9 },
  crushing:   { name: 'Crushing',       energyKwh: 8,  waterM3: 0.5, co2Kg: 6,  wasteT: 0.02 },
  grinding:   { name: 'Grinding',       energyKwh: 25, waterM3: 1.2, co2Kg: 18, wasteT: 0.01 },
  flotation:  { name: 'Flotation',      energyKwh: 12, waterM3: 3.5, co2Kg: 8,  wasteT: 0.05 }
};

// Per ton of METAL produced (back end of the chain)
const METAL_PROCESSES = {
  smelting: { name: 'Smelting', energyKwh: 180, waterM3: 5.0, co2Kg: 150, wasteT: 0.2 },
  refining: { name: 'Refining', energyKwh: 45,  waterM3: 2.0, co2Kg: 35,  wasteT: 0.1 }
};

// Typical ore grade / recovery defaults per metal (editable in the UI).
// recycled = illustrative impact per ton of metal from scrap.
const METALS = {
  copper:   { name: 'Copper',     oreGrade: 0.8, recovery: 85, recycled: { co2Kg: 90,  waterM3: 3, energyKwh: 120, wasteT: 0.15 } },
  aluminum: { name: 'Aluminum',   oreGrade: 25,  recovery: 90, recycled: { co2Kg: 60,  waterM3: 2, energyKwh: 90,  wasteT: 0.10 } },
  steel:    { name: 'Steel/Iron', oreGrade: 60,  recovery: 88, recycled: { co2Kg: 110, waterM3: 3, energyKwh: 150, wasteT: 0.20 } },
  zinc:     { name: 'Zinc',       oreGrade: 8,   recovery: 82, recycled: { co2Kg: 100, waterM3: 3, energyKwh: 140, wasteT: 0.15 } },
  lead:     { name: 'Lead',       oreGrade: 4,   recovery: 80, recycled: { co2Kg: 70,  waterM3: 2, energyKwh: 100, wasteT: 0.10 } }
};

function clamp(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

// Impact per ton of metal, plus totals for the requested volume.
// Primary route: ore needed per ton of metal = 1 / (grade * recovery),
// so lower grade or recovery means more ore moved and processed.
function calculateImpact({ metal = 'copper', method = 'primary', volume = 1000, oreGrade, recovery } = {}) {
  const m = METALS[metal] || METALS.copper;
  const grade = clamp(oreGrade === undefined ? m.oreGrade : oreGrade, 0.01, 100);
  const rec = clamp(recovery === undefined ? m.recovery : recovery, 1, 100);
  const vol = clamp(volume, 0, 1e9);

  const perTon = { co2Kg: 0, waterM3: 0, energyKwh: 0, wasteT: 0 };
  const breakdown = []; // {name, co2Kg} per ton of metal, for the chart
  let orePerTonMetal = 0;

  if (method === 'recycled') {
    Object.assign(perTon, m.recycled);
    breakdown.push({ name: 'Recycling (scrap route)', co2Kg: m.recycled.co2Kg });
  } else {
    orePerTonMetal = 1 / ((grade / 100) * (rec / 100));
    for (const p of Object.values(ORE_PROCESSES)) {
      perTon.co2Kg += p.co2Kg * orePerTonMetal;
      perTon.waterM3 += p.waterM3 * orePerTonMetal;
      perTon.energyKwh += p.energyKwh * orePerTonMetal;
      perTon.wasteT += p.wasteT * orePerTonMetal;
      breakdown.push({ name: p.name, co2Kg: p.co2Kg * orePerTonMetal });
    }
    // Tailings: almost all the ore mass ends up as waste rock/tailings.
    perTon.wasteT += Math.max(0, orePerTonMetal - 1);
    for (const p of Object.values(METAL_PROCESSES)) {
      perTon.co2Kg += p.co2Kg;
      perTon.waterM3 += p.waterM3;
      perTon.energyKwh += p.energyKwh;
      perTon.wasteT += p.wasteT;
      breakdown.push({ name: p.name, co2Kg: p.co2Kg });
    }
  }

  const totals = {
    co2Kg: perTon.co2Kg * vol,
    waterM3: perTon.waterM3 * vol,
    energyKwh: perTon.energyKwh * vol,
    wasteT: perTon.wasteT * vol
  };
  return { metal: m.name, method, volume: vol, oreGrade: grade, recovery: rec, orePerTonMetal, perTon, totals, breakdown };
}

// Blended impact when `recyclingShare`% of output comes from scrap and the
// rest from primary production. Comparing two shares shows the benefit of
// raising the recycling rate - no invented savings figures.
function blendedPerTon(metal, recyclingShare, oreGrade, recovery) {
  const share = clamp(recyclingShare, 0, 100) / 100;
  const primary = calculateImpact({ metal, method: 'primary', volume: 1, oreGrade, recovery }).perTon;
  const recycled = calculateImpact({ metal, method: 'recycled', volume: 1 }).perTon;
  const out = {};
  for (const k of Object.keys(primary)) out[k] = primary[k] * (1 - share) + recycled[k] * share;
  return out;
}

function circularBenefit({ metal = 'copper', currentRate = 50, targetRate = 75, oreGrade, recovery } = {}) {
  const now = blendedPerTon(metal, currentRate, oreGrade, recovery);
  const target = blendedPerTon(metal, targetRate, oreGrade, recovery);
  const pct = (a, b) => (a > 0 ? ((a - b) / a) * 100 : 0);
  return {
    currentRate: clamp(currentRate, 0, 100),
    targetRate: clamp(targetRate, 0, 100),
    co2ReductionPct: pct(now.co2Kg, target.co2Kg),
    energyReductionPct: pct(now.energyKwh, target.energyKwh),
    co2AvoidedKgPer1000t: (now.co2Kg - target.co2Kg) * 1000
  };
}

// ---------- Browser UI (skipped under Node, where tests import the math) ----------
if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id);
  const fmt = (n, digits = 0) =>
    n.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits });

  function readInputs() {
    return {
      metal: $('metalType').value,
      method: $('productionMethod').value,
      volume: parseFloat($('productionVolume').value),
      oreGrade: parseFloat($('oreGrade').value),
      recovery: parseFloat($('recoveryRate').value)
    };
  }

  // Simple hand-drawn bar chart so the page works fully offline
  // (the previous version pulled Chart.js from a CDN).
  function drawBars(canvas, items, unit) {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 600;
    const height = 260;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.height = height + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const max = Math.max(...items.map((i) => i.value), 1);
    const labelW = 150;
    const barH = Math.min(34, (height - 20) / items.length - 10);
    ctx.font = '13px system-ui, sans-serif';
    items.forEach((item, i) => {
      const y = 14 + i * (barH + 12);
      ctx.fillStyle = '#444';
      ctx.textAlign = 'right';
      ctx.fillText(item.label, labelW - 8, y + barH / 2 + 4);
      const barW = ((width - labelW - 110) * item.value) / max;
      ctx.fillStyle = item.color || '#2a9d8f';
      ctx.fillRect(labelW, y, Math.max(barW, 2), barH);
      ctx.fillStyle = '#222';
      ctx.textAlign = 'left';
      ctx.fillText(fmt(item.value) + ' ' + unit, labelW + barW + 8, y + barH / 2 + 4);
    });
  }

  let lastResult = null;

  window.updateCalculations = function () {
    const r = calculateImpact(readInputs());
    lastResult = r;
    $('co2Result').textContent = fmt(r.totals.co2Kg) + ' kg CO2 total (' + fmt(r.perTon.co2Kg) + ' kg/ton)';
    $('waterResult').textContent = fmt(r.totals.waterM3) + ' m3 total (' + fmt(r.perTon.waterM3, 1) + ' m3/ton)';
    $('energyResult').textContent = fmt(r.totals.energyKwh) + ' kWh total (' + fmt(r.perTon.energyKwh) + ' kWh/ton)';
    $('wasteResult').textContent = fmt(r.totals.wasteT) + ' tons total (' + fmt(r.perTon.wasteT, 1) + ' tons/ton)';
    $('oreNote').textContent = r.method === 'primary'
      ? 'At ' + r.oreGrade + '% grade and ' + r.recovery + '% recovery, about ' +
        fmt(r.orePerTonMetal, 1) + ' tons of ore are processed per ton of ' + r.metal + '.'
      : 'Recycled route: impact factors are per ton of metal from scrap; ore grade/recovery do not apply.';

    drawBars($('impactChart'),
      r.breakdown.map((b) => ({ label: b.name, value: Math.round(b.co2Kg) })), 'kg CO2/ton');

    // Dashboard cards mirror the current scenario (no made-up totals).
    $('dashMetal').textContent = r.metal + ' (' + r.method + ')';
    $('dashCo2').textContent = fmt(r.perTon.co2Kg) + ' kg/ton';
    $('dashEnergy').textContent = fmt(r.perTon.energyKwh) + ' kWh/ton';
    $('dashWater').textContent = fmt(r.perTon.waterM3, 1) + ' m3/ton';
    drawBars($('dashboardChart'),
      r.breakdown.map((b) => ({ label: b.name, value: Math.round(b.co2Kg), color: '#457b9d' })), 'kg CO2/ton');
  };

  window.onMetalChange = function () {
    const m = METALS[$('metalType').value];
    if (m) {
      $('oreGrade').value = m.oreGrade;
      $('recoveryRate').value = m.recovery;
    }
    window.updateCalculations();
    window.updateCircularEconomy();
  };

  window.updateCircularEconomy = function () {
    const inputs = readInputs();
    const b = circularBenefit({
      metal: inputs.metal,
      currentRate: parseFloat($('recyclingRate').value),
      targetRate: parseFloat($('targetRecycling').value),
      oreGrade: inputs.oreGrade,
      recovery: inputs.recovery
    });
    $('co2Reduction').textContent = fmt(b.co2ReductionPct, 1) + '%';
    $('energySavings').textContent = fmt(b.energyReductionPct, 1) + '%';
    $('co2Avoided').textContent = fmt(b.co2AvoidedKgPer1000t) + ' kg per 1,000 tons';
    drawBars($('circularChart'), [
      { label: 'Current (' + b.currentRate + '% recycled)', value: Math.round(blendedPerTon(inputs.metal, b.currentRate, inputs.oreGrade, inputs.recovery).co2Kg), color: '#e76f51' },
      { label: 'Target (' + b.targetRate + '% recycled)', value: Math.round(blendedPerTon(inputs.metal, b.targetRate, inputs.oreGrade, inputs.recovery).co2Kg), color: '#2a9d8f' }
    ], 'kg CO2/ton');
  };

  window.compareScenarios = function () {
    const inputs = readInputs();
    const primary = calculateImpact({ ...inputs, method: 'primary' });
    const recycled = calculateImpact({ ...inputs, method: 'recycled' });
    const betterGrade = calculateImpact({ ...inputs, method: 'primary', oreGrade: inputs.oreGrade * 1.5 });
    const row = (label, r) =>
      '<tr><td>' + label + '</td><td>' + fmt(r.perTon.co2Kg) + '</td><td>' +
      fmt(r.perTon.energyKwh) + '</td><td>' + fmt(r.perTon.waterM3, 1) + '</td><td>' +
      fmt(r.perTon.wasteT, 1) + '</td></tr>';
    $('scenarioResults').innerHTML =
      '<table class="scenario-table"><thead><tr><th>Scenario (per ton of ' + primary.metal +
      ')</th><th>CO2 kg</th><th>Energy kWh</th><th>Water m3</th><th>Waste t</th></tr></thead><tbody>' +
      row('Primary (current inputs)', primary) +
      row('Primary, 1.5x ore grade', betterGrade) +
      row('Recycled (scrap)', recycled) +
      '</tbody></table>' +
      '<p>Reading it: ore grade drives the front-end impact because more ore has to be moved ' +
      'and processed per ton of metal. The recycled route skips mining and beneficiation, ' +
      'which is why it comes out lower with these sample factors.</p>';
  };

  window.generateSummary = function () {
    if (!lastResult) window.updateCalculations();
    const r = lastResult;
    $('reportPreview').innerHTML =
      '<h4>Calculation summary</h4>' +
      '<p><strong>Metal:</strong> ' + r.metal + ' &middot; <strong>Route:</strong> ' + r.method +
      ' &middot; <strong>Volume:</strong> ' + fmt(r.volume) + ' tons</p>' +
      '<ul><li>CO2: ' + fmt(r.totals.co2Kg) + ' kg (' + fmt(r.perTon.co2Kg) + ' kg/ton)</li>' +
      '<li>Energy: ' + fmt(r.totals.energyKwh) + ' kWh</li>' +
      '<li>Water: ' + fmt(r.totals.waterM3) + ' m3</li>' +
      '<li>Waste: ' + fmt(r.totals.wasteT) + ' tons</li></ul>' +
      '<p><em>Method:</em> front-end process factors are per ton of ore and scaled by ore ' +
      'required per ton of metal (from grade and recovery); smelting/refining factors are per ' +
      'ton of metal. All factors are illustrative sample values for this prototype - this is ' +
      'not an ISO 14040/14044 study and the numbers are not suitable for reporting.</p>';
  };

  window.exportData = function () {
    if (!lastResult) window.updateCalculations();
    const data = {
      exportedAt: new Date().toISOString(),
      note: 'Student prototype; illustrative factors only, not for reporting.',
      inputs: readInputs(),
      result: lastResult
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lca-calculation.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  window.showTab = function (tabName, btn) {
    document.querySelectorAll('.tab-content').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.nav-tab').forEach((t) => t.classList.remove('active'));
    const tab = $(tabName);
    if (tab) tab.classList.add('active');
    if (btn) btn.classList.add('active');
    // Canvas charts need a visible width, so redraw after switching tabs.
    window.updateCalculations();
    window.updateCircularEconomy();
  };

  document.addEventListener('DOMContentLoaded', () => {
    window.updateCalculations();
    window.updateCircularEconomy();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calculateImpact, blendedPerTon, circularBenefit, clamp, METALS };
}
