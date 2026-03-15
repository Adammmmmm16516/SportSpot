/* ========================= src/utils/pdfGenerator.js ========================= */
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

const COLORS = ['#34C759', '#32ADE6', '#AF52DE', '#FF9F0A', '#FF375F', '#5AC8FA', '#FF2D55', '#5856D6', '#007AFF'];

export const generateGymStatsPDF = async (options) => {
  const { gymProfile, gymId, dateLabel, pdfSectionOptions, pdfTabOptions, TABS, allDataMap } = options;
  const { summary, distribution, heatmap, curve, table } = pdfSectionOptions;

  const gymName = gymProfile?.name || 'SportSpot Pro Gym';
  let reportContentHTML = '';
  let hasContent = false;

  for (const tab of TABS) {
    if (!pdfTabOptions[tab.key]) continue;

    // Utilisation des données déjà calculées par useGymDashboard !
    const fetchedTrackers = allDataMap[tab.key] || [];

    if (fetchedTrackers.length === 0) continue;
    hasContent = true;

    const isMoney = ['revenue', 'merch'].includes(tab.key);
    const total = fetchedTrackers.reduce((acc, t) => acc + (Number(t.currentValue) || 0), 0);
    const tabColor = tab.color;

    // --- VISUELS ---
    let donutSvg = '';
    let donutLegend = '';
    if (distribution) {
      const donutData = {};
      fetchedTrackers.forEach((t, index) => {
        const name = t.name || 'Autre';
        const val = Number(t.currentValue) || 0;
        const color = t.color || COLORS[index % COLORS.length];
        if (!donutData[name]) donutData[name] = { val: 0, color: color };
        donutData[name].val += val;
      });

      const sorted = Object.entries(donutData).sort((a, b) => b[1].val - a[1].val);
      let startAngle = 0;

      const paths = sorted.map(([name, data]) => {
          if (total === 0) return '';
          const pct = data.val / total;
          const angle = pct * 2 * Math.PI;
          const endAngle = startAngle + angle;
          const largeArc = angle > Math.PI ? 1 : 0;
          const x1 = 50 + 40 * Math.cos(startAngle - Math.PI / 2);
          const y1 = 50 + 40 * Math.sin(startAngle - Math.PI / 2);
          const x2 = 50 + 40 * Math.cos(endAngle - Math.PI / 2);
          const y2 = 50 + 40 * Math.sin(endAngle - Math.PI / 2);
          let d = pct >= 0.999 ? `M 50 10 A 40 40 0 1 1 50 90 A 40 40 0 1 1 50 10` : `M 50 50 L ${x1} ${y1} A 40 40 0 ${largeArc} 1 ${x2} ${y2} Z`;
          startAngle = endAngle;
          return `<path d="${d}" fill="${data.color}" stroke="#fff" stroke-width="2" />`;
      }).join('');

      donutSvg = `<svg width="100" height="100" viewBox="0 0 100 100">${paths}<circle cx="50" cy="50" r="25" fill="#fff"/></svg>`;
      donutLegend = sorted.slice(0, 5).map(([name, data]) => `
          <div class="legend-item">
              <div><span class="legend-dot" style="background:${data.color}"></span>${name.substring(0, 15)}</div>
              <div style="font-weight: 700;">${((data.val / total) * 100).toFixed(0)}%</div>
          </div>
      `).join('');
    }

    const heatmapDays = [];
    if (heatmap) {
      const today = new Date();
      const activityMap = new Map();
      let maxDaily = 0;
      fetchedTrackers.forEach((t) => {
        t.entries?.forEach((e) => {
          if (!e.date) return;
          const dKey = new Date(e.date).toDateString();
          const curr = activityMap.get(dKey) || 0;
          activityMap.set(dKey, curr + 1);
          if (curr + 1 > maxDaily) maxDaily = curr + 1;
        });
      });
      for (let i = 29; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const val = activityMap.get(d.toDateString()) || 0;
        const opacity = maxDaily > 0 ? 0.15 + (val / maxDaily) * 0.85 : 0.08;
        heatmapDays.push({ date: d.getDate(), opacity, val });
      }
    }

    let curveSvg = '';
    if (curve) {
      const today = new Date();
      const chartWidth = 600;
      const chartHeight = 150;
      const curveData = [];
      const activityMap = new Map();
      fetchedTrackers.forEach((t) => {
        t.entries?.forEach((e) => {
          if (!e.date) return;
          const dKey = new Date(e.date).toDateString();
          const curr = activityMap.get(dKey) || 0;
          activityMap.set(dKey, curr + (Number(e.value) || 1));
        });
      });
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const val = activityMap.get(d.toDateString()) || 0;
        curveData.push(val);
      }
      const maxCurve = Math.max(...curveData, 5);
      const points = curveData.map((val, i) => `${(i / (curveData.length - 1)) * chartWidth},${chartHeight - (val / maxCurve) * (chartHeight - 20) - 10}`).join(' ');
      curveSvg = `
          <svg width="100%" height="100%" viewBox="0 0 ${chartWidth} ${chartHeight}" preserveAspectRatio="none">
              <defs><linearGradient id="grad_${tab.key}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="${tabColor}" stop-opacity="0.2" /><stop offset="100%" stop-color="${tabColor}" stop-opacity="0" /></linearGradient></defs>
              <path d="M 0,${chartHeight} ${points.split(' ').map(p => `L ${p}`).join(' ')} L ${chartWidth},${chartHeight} Z" fill="url(#grad_${tab.key})" />
              <polyline points="${points}" fill="none" stroke="${tabColor}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
              ${curveData.map((val, i) => `<circle cx="${(i / (curveData.length - 1)) * chartWidth}" cy="${chartHeight - (val / maxCurve) * (chartHeight - 20) - 10}" r="5" fill="#fff" stroke="${tabColor}" stroke-width="2" />`).join('')}
          </svg>
      `;
    }

    reportContentHTML += `
      <div class="page-section">
          <div class="section-header">
              <h2 style="color: #111;">${tab.label}</h2>
              <span class="badge" style="background:${tabColor}15; color:${tabColor}; border:1px solid ${tabColor}30;">Rapport Complet</span>
          </div>
          ${summary ? `
          <div class="kpi-row">
              <div class="kpi-card"><div class="kpi-label">Volume Total</div><div class="kpi-val">${total.toLocaleString()}${isMoney ? ' €' : ''}</div></div>
              <div class="kpi-card"><div class="kpi-label">Moyenne</div><div class="kpi-val">${fetchedTrackers.length > 0 ? (total / fetchedTrackers.length).toFixed(1) : 0}${isMoney ? ' €' : ''}</div></div>
              <div class="kpi-card"><div class="kpi-label">Entrées</div><div class="kpi-val">${fetchedTrackers.length}</div></div>
          </div>` : ''}
          <div class="viz-grid">
              ${distribution && donutSvg ? `<div class="viz-card"><div class="card-title">Répartition</div><div class="donut-container">${donutSvg}<div class="legend">${donutLegend}</div></div></div>` : ''}
              ${heatmap ? `<div class="viz-card"><div class="card-title">Activité (30J)</div><div class="heatmap-grid">${heatmapDays.map((d) => `<div class="heatmap-cell" style="background:${tabColor}; opacity:${d.opacity}"></div>`).join('')}</div></div>` : ''}
          </div>
          ${curve ? `<div style="margin-bottom: 30px;"><h3 class="card-title">Tendance Hebdomadaire</h3><div class="viz-card" style="padding: 15px;"><div class="chart-container">${curveSvg}</div></div></div>` : ''}
          ${table ? `<h3 class="card-title">Données Détaillées</h3><table><thead><tr><th>Nom</th><th>Catégorie</th><th class="val-col">Valeur</th></tr></thead><tbody>${fetchedTrackers.map((t) => `<tr><td><strong>${t.name}</strong></td><td><span class="type-badge">${t.type || t.category || 'Standard'}</span></td><td class="val-col">${Number(t.currentValue).toLocaleString()}${isMoney ? ' €' : ''}</td></tr>`).join('')}</tbody></table>` : ''}
      </div><div class="page-break"></div>
    `;
  }

  if (!hasContent) {
    Alert.alert('Export', 'Aucune donnée disponible.');
    return false;
  }

  const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
          <meta charset="UTF-8">
          <style>
              @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap');
              body { font-family: 'Roboto', sans-serif; background: #fff; color: #222; padding: 40px; margin: 0; }
              .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1px solid #ccc; padding-bottom: 20px; margin-bottom: 40px; }
              .gym-name { font-size: 26px; font-weight: 800; margin: 0; text-transform: uppercase; color: #000; letter-spacing: 0.5px; }
              .report-meta { text-align: right; }
              .report-date { font-size: 14px; font-weight: 500; color: #444; }
              .page-section { margin-bottom: 40px; }
              .page-break { page-break-after: always; }
              .page-break:last-child { page-break-after: auto; }
              .section-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 25px; }
              .section-header h2 { margin: 0; font-size: 20px; font-weight: 700; text-transform: uppercase; }
              .badge { padding: 4px 8px; border-radius: 4px; font-size: 10px; font-weight: 600; text-transform: uppercase; }
              .card-title { font-size: 12px; font-weight: 600; text-transform: uppercase; margin-bottom: 15px; margin-top: 0; color: #777; letter-spacing: 0.5px; }
              .kpi-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-bottom: 30px; }
              .kpi-card { background: #fdfdfd; padding: 15px 20px; border-radius: 6px; border: 1px solid #e0e0e0; }
              .kpi-label { font-size: 10px; font-weight: 600; color: #888; text-transform: uppercase; margin-bottom: 5px; }
              .kpi-val { font-size: 24px; font-weight: 700; color: #111; }
              .viz-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px; }
              .viz-card { background: #fff; border: 1px solid #e0e0e0; border-radius: 8px; padding: 20px; }
              .donut-container { display: flex; align-items: center; gap: 20px; }
              .legend { flex: 1; display: flex; flex-direction: column; gap: 5px; }
              .legend-item { display: flex; justify-content: space-between; font-size: 11px; font-weight: 400; color: #333; }
              .legend-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 8px; }
              .heatmap-grid { display: flex; flex-wrap: wrap; gap: 4px; }
              .heatmap-cell { width: calc(10% - 4px); height: 20px; border-radius: 2px; }
              .chart-container { height: 120px; width: 100%; }
              table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 10px; border: 1px solid #eee; }
              th { text-align: left; padding: 10px; background: #f7f7f7; color: #555; font-weight: 600; text-transform: uppercase; border-bottom: 1px solid #eee; }
              td { padding: 10px; border-bottom: 1px solid #f0f0f0; color: #333; }
              .val-col { text-align: right; font-weight: 600; }
              .type-badge { padding: 2px 6px; border-radius: 3px; background: #f0f0f0; color: #666; font-size: 9px; font-weight: 500; text-transform: uppercase; border: 1px solid #eee; }
              .footer { text-align: center; margin-top: 50px; font-size: 9px; color: #aaa; border-top: 1px solid #eee; padding-top: 20px; font-family: monospace; }
          </style>
      </head>
      <body>
          <div class="header">
              <div>
                  <h1 class="gym-name">${gymName}</h1>
                  <div style="font-weight: 500; color: #666; font-size: 11px; margin-top: 4px; letter-spacing: 1px;">RAPPORT ANALYTIQUE</div>
              </div>
              <div class="report-meta">
                  <div class="report-date">${dateLabel}</div>
                  <div style="font-size: 10px; color: #999; margin-top: 4px;">SportSpot Pro</div>
              </div>
          </div>
          ${reportContentHTML}
          <div class="footer">ID: ${gymId} • CONFIDENTIEL</div>
      </body>
      </html>
  `;

  const { uri } = await Print.printToFileAsync({ html: htmlContent });
  await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
  return true;
};