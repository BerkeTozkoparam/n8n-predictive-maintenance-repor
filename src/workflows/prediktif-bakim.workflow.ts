import {
  workflow,
  node,
  trigger,
  newCredential,
  ifElse,
  expr,
} from '@n8n/workflow-sdk';

// ── 1. TRIGGER ──────────────────────────────────────────────────────────────
const weeklySchedule = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {
    name: 'Weekly Schedule',
    parameters: {
      rule: {
        interval: [{ field: 'weeks', weeksInterval: 1, triggerAtDay: [1], triggerAtHour: 8, triggerAtMinute: 0 }],
      },
    },
  },
});

// ── 2. EKIPMAN VERİSİ ────────────────────────────────────────────────────────
const generateEquipmentData = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Generate Equipment Data',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const facilityName = 'Merkez Fabrika';
const todayStr = new Date().toISOString().split('T')[0];

const equipment = [
  { id: 'EQ-001', name: 'HVAC Unit A',            type: 'Cooling System',     location: 'Bina 1 - Çatı',           lastMaintenance: '2025-01-15', maintenanceIntervalDays: 90,  status: 'Operational' },
  { id: 'EQ-002', name: 'Yedek Jeneratör',         type: 'Power Supply',       location: 'Bina 2 - Bodrum',          lastMaintenance: '2025-03-20', maintenanceIntervalDays: 180, status: 'Operational' },
  { id: 'EQ-003', name: 'Yolcu Asansörü',          type: 'Vertical Transport', location: 'Ana Bina - Şaft 1',        lastMaintenance: '2024-12-01', maintenanceIntervalDays: 30,  status: 'Operational' },
  { id: 'EQ-004', name: 'Yangın Söndürme Sistemi', type: 'Safety & Fire',      location: 'Tüm Binalar',              lastMaintenance: '2025-02-10', maintenanceIntervalDays: 365, status: 'Operational' },
  { id: 'EQ-005', name: 'Endüstriyel Kazan',       type: 'Heating System',     location: 'Bina 3 - Tesisat Odası',   lastMaintenance: '2025-04-05', maintenanceIntervalDays: 120, status: 'Needs Attention' },
  { id: 'EQ-006', name: 'Hava Kompresörü',         type: 'Pneumatic System',   location: 'Üretim Katı A',            lastMaintenance: '2025-05-22', maintenanceIntervalDays: 60,  status: 'Operational' },
  { id: 'EQ-007', name: 'CNC Torna Tezgahı',       type: 'Manufacturing',      location: 'Üretim Katı B',            lastMaintenance: '2025-06-10', maintenanceIntervalDays: 45,  status: 'Operational' },
  { id: 'EQ-008', name: 'Soğuk Hava Deposu',       type: 'Refrigeration',      location: 'Depo Binası',              lastMaintenance: '2025-07-01', maintenanceIntervalDays: 60,  status: 'Operational' },
];

const prompt =
  'Sen bir prediktif bakım uzmanısın. Aşağıdaki ekipman verilerini analiz et ve her cihaz için bir sonraki bakım tarihini tahmin et.\\n\\n' +
  'Bugünün tarihi: ' + todayStr + '\\n\\n' +
  'Ekipman Verileri (JSON):\\n' + JSON.stringify(equipment, null, 2) + '\\n\\n' +
  'Her ekipman için şunları hesapla:\\n' +
  '- nextMaintenancePredicted: lastMaintenance + maintenanceIntervalDays (YYYY-MM-DD)\\n' +
  '- daysUntilMaintenance: bugünden nextMaintenancePredicted kadar gün (negatif = gecikmiş)\\n' +
  '- riskLevel: "High" gecikmiş veya 7 gün içinde, "Medium" 8-30 gün, "Low" diğer\\n' +
  '- recommendation: bakım ekibi için tek cümlelik somut öneri\\n\\n' +
  'SADECE geçerli bir JSON dizisi döndür. Markdown, kod bloğu veya ekstra metin ekleme.' +
  ' Her obje şu anahtarları içermeli: id, name, type, location, lastMaintenance, maintenanceIntervalDays, nextMaintenancePredicted, daysUntilMaintenance, riskLevel, recommendation';

return [{ json: { facilityName, prompt, todayStr, equipmentCount: equipment.length } }];`,
    },
  },
});

// ── 3. AI TAHMİN ─────────────────────────────────────────────────────────────
const aiPredictMaintenance = node({
  type: '@n8n/n8n-nodes-langchain.openAi',
  version: 2.3,
  config: {
    name: 'AI Predict Maintenance',
    parameters: {
      resource: 'text',
      operation: 'response',
      modelId: { __rl: true, mode: 'id', value: 'gpt-4o-mini' },
      responses: {
        values: [{ type: 'text', role: 'user', content: expr('{{ $json.prompt }}') }],
      },
      simplify: true,
      options: { maxTokens: 2500, temperature: 0.1 },
    },
  },
  output: [{
    output: [{
      content: [{
        text: '[{"id":"EQ-001","name":"HVAC Unit A","type":"Cooling System","location":"Bina 1 - Çatı","lastMaintenance":"2025-01-15","maintenanceIntervalDays":90,"nextMaintenancePredicted":"2025-04-15","daysUntilMaintenance":-464,"riskLevel":"High","recommendation":"Derhal bakım planlanmalıdır, klima sistemi kritik."},{"id":"EQ-005","name":"Endüstriyel Kazan","type":"Heating System","location":"Bina 3 - Tesisat Odası","lastMaintenance":"2025-04-05","maintenanceIntervalDays":120,"nextMaintenancePredicted":"2025-08-03","daysUntilMaintenance":-354,"riskLevel":"High","recommendation":"Kazan bakımı acilen yapılmalıdır."},{"id":"EQ-004","name":"Yangın Söndürme Sistemi","type":"Safety & Fire","location":"Tüm Binalar","lastMaintenance":"2025-02-10","maintenanceIntervalDays":365,"nextMaintenancePredicted":"2026-09-10","daysUntilMaintenance":20,"riskLevel":"Medium","recommendation":"Bir ay içinde periyodik kontrol yapılmalıdır."},{"id":"EQ-008","name":"Soğuk Hava Deposu","type":"Refrigeration","location":"Depo Binası","lastMaintenance":"2025-07-01","maintenanceIntervalDays":60,"nextMaintenancePredicted":"2026-09-30","daysUntilMaintenance":69,"riskLevel":"Low","recommendation":"Rutin kontrol planına göre ilerleyin."}]',
      }],
    }],
  }],
});

// ── 4. RAPOR OLUŞTURMA (sıralama + predictions dahil) ────────────────────────
const buildReport = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Build Report',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const aiItem = $input.first().json;
const rawText = (aiItem && aiItem.output && aiItem.output[0] && aiItem.output[0].content && aiItem.output[0].content[0])
  ? (aiItem.output[0].content[0].text || '')
  : '';
let predictions = [];
try {
  predictions = JSON.parse(rawText);
} catch (e) {
  const m = rawText.match(/\\[([\\s\\S]*)\\]/);
  if (m) { try { predictions = JSON.parse('[' + m[1] + ']'); } catch(e2) {} }
}

// Risk sıralaması: High → Medium → Low
const riskOrder = { 'High': 0, 'Medium': 1, 'Low': 2 };
predictions.sort(function(a, b) {
  const ra = riskOrder[a.riskLevel] !== undefined ? riskOrder[a.riskLevel] : 3;
  const rb = riskOrder[b.riskLevel] !== undefined ? riskOrder[b.riskLevel] : 3;
  return ra - rb;
});

const facilityName = $('Generate Equipment Data').first().json.facilityName;
const todayStr = new Date().toISOString().split('T')[0];

// ── CSS ──
const cssLines = [
  '/* Prediktif Bakım Raporu - ' + todayStr + ' */',
  '* { box-sizing: border-box; margin: 0; padding: 0; }',
  'body { font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif; background: #f0f4f8; color: #2d3748; padding: 24px; line-height: 1.5; }',
  '.report-container { max-width: 980px; margin: 0 auto; background: #fff; border-radius: 12px; box-shadow: 0 4px 24px rgba(0,0,0,.08); overflow: hidden; }',
  '.report-header { background: linear-gradient(135deg,#1565c0,#0d47a1); color: #fff; padding: 32px 40px; text-align: center; }',
  '.report-header h1 { font-size: 26px; font-weight: 700; margin-bottom: 8px; }',
  '.report-header .subtitle { font-size: 14px; opacity: .8; }',
  '.report-body { padding: 32px 40px; }',
  '.summary-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(140px,1fr)); gap: 16px; margin-bottom: 32px; }',
  '.summary-card { background: #f8fafc; border-radius: 10px; padding: 20px 16px; text-align: center; border-top: 4px solid #1565c0; }',
  '.summary-card.danger { border-top-color: #c62828; }',
  '.summary-card.warning { border-top-color: #e65100; }',
  '.summary-card.success { border-top-color: #2e7d32; }',
  '.count { font-size: 36px; font-weight: 800; color: #1565c0; line-height: 1; }',
  '.summary-card.danger .count { color: #c62828; }',
  '.summary-card.warning .count { color: #e65100; }',
  '.summary-card.success .count { color: #2e7d32; }',
  '.card-label { font-size: 11px; font-weight: 600; color: #718096; text-transform: uppercase; letter-spacing: .8px; margin-top: 6px; }',
  'h2.section-heading { font-size: 17px; font-weight: 700; color: #1565c0; margin-bottom: 16px; padding-bottom: 10px; border-bottom: 2px solid #e2e8f0; }',
  '.maintenance-table { width: 100%; border-collapse: collapse; font-size: 13px; }',
  '.maintenance-table thead tr { background: #1565c0; color: #fff; }',
  '.maintenance-table thead th { padding: 13px 14px; text-align: left; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: .5px; }',
  '.maintenance-table tbody tr { border-bottom: 1px solid #edf2f7; }',
  '.maintenance-table tbody tr:hover { background: #f0f7ff; }',
  '.maintenance-table tbody td { padding: 11px 14px; vertical-align: middle; }',
  '.eq-name { font-weight: 600; color: #2d3748; }',
  '.eq-id { font-size: 11px; color: #a0aec0; }',
  '.risk-badge { display: inline-block; padding: 4px 11px; border-radius: 20px; font-size: 11px; font-weight: 700; text-transform: uppercase; }',
  '.risk-low { background: #e8f5e9; color: #1b5e20; }',
  '.risk-medium { background: #fff8e1; color: #e65100; }',
  '.risk-high { background: #fce4ec; color: #b71c1c; }',
  '.days-overdue { color: #c62828; font-weight: 700; }',
  '.days-soon { color: #e65100; font-weight: 600; }',
  '.days-ok { color: #2e7d32; }',
  '.report-footer { background: #f8fafc; padding: 18px 40px; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; font-size: 12px; color: #a0aec0; }'
];
const cssContent = cssLines.join('\\n');
const cssBase64 = Buffer.from(cssContent, 'utf-8').toString('base64');

const tableRows = predictions.map(function(p) {
  const riskClass = p.riskLevel === 'High' ? 'risk-high' : (p.riskLevel === 'Medium' ? 'risk-medium' : 'risk-low');
  const daysClass = p.daysUntilMaintenance < 0 ? 'days-overdue' : (p.daysUntilMaintenance <= 30 ? 'days-soon' : 'days-ok');
  const daysText = p.daysUntilMaintenance < 0
    ? (Math.abs(p.daysUntilMaintenance) + ' gün gecikti')
    : (p.daysUntilMaintenance + ' gün kaldı');
  return '<tr>' +
    '<td><div class="eq-name">' + p.name + '</div><div class="eq-id">' + p.id + '</div></td>' +
    '<td>' + p.type + '</td><td>' + p.location + '</td><td>' + p.lastMaintenance + '</td>' +
    '<td><strong>' + p.nextMaintenancePredicted + '</strong></td>' +
    '<td class="' + daysClass + '">' + daysText + '</td>' +
    '<td><span class="risk-badge ' + riskClass + '">' + p.riskLevel + '</span></td>' +
    '<td style="font-size:12px;color:#555">' + p.recommendation + '</td></tr>';
}).join('');

const highRisk   = predictions.filter(function(p){ return p.riskLevel === 'High'; }).length;
const medRisk    = predictions.filter(function(p){ return p.riskLevel === 'Medium'; }).length;
const overdue    = predictions.filter(function(p){ return p.daysUntilMaintenance < 0; }).length;
const onSchedule = Math.max(0, predictions.length - highRisk - medRisk);

const htmlEmail =
  '<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8">' +
  '<title>Bakım Raporu - ' + facilityName + '</title>' +
  '<style>' + cssContent + '</style></head><body>' +
  '<div class="report-container">' +
    '<div class="report-header"><h1>Prediktif Bakım Raporu</h1>' +
      '<div class="subtitle">Tesis: ' + facilityName + ' &bull; ' + todayStr + '</div></div>' +
    '<div class="report-body">' +
      '<div class="summary-grid">' +
        '<div class="summary-card"><div class="count">' + predictions.length + '</div><div class="card-label">Toplam Ekipman</div></div>' +
        '<div class="summary-card danger"><div class="count">' + overdue + '</div><div class="card-label">Gecikmiş</div></div>' +
        '<div class="summary-card danger"><div class="count">' + highRisk + '</div><div class="card-label">Yüksek Risk</div></div>' +
        '<div class="summary-card warning"><div class="count">' + medRisk + '</div><div class="card-label">Orta Risk</div></div>' +
        '<div class="summary-card success"><div class="count">' + onSchedule + '</div><div class="card-label">Zamanında</div></div>' +
      '</div>' +
      '<h2 class="section-heading">Ekipman Bakım Takvimi (Risk Sıralamasına Göre)</h2>' +
      '<table class="maintenance-table"><thead><tr>' +
        '<th>Ekipman</th><th>Tür</th><th>Konum</th><th>Son Bakım</th>' +
        '<th>Tahmini Sonraki</th><th>Süre</th><th>Risk</th><th>Öneri</th>' +
      '</tr></thead><tbody>' + tableRows + '</tbody></table></div>' +
    '<div class="report-footer"><span>Bakım Ekibi — Otomatik Rapor Sistemi</span><span>Oluşturulma: ' + todayStr + '</span></div>' +
  '</div></body></html>';

return [{ json: { facilityName, htmlEmail, cssContent, cssBase64, todayStr,
  summary: { total: predictions.length, overdue, highRisk, medRisk, onSchedule },
  predictions
} }];`,
    },
  },
});

// ── 5a. IF: HIGH RISK VAR MI? ─────────────────────────────────────────────────
const hasHighRisk = ifElse({
  version: 2.2,
  config: {
    name: 'Has High Risk?',
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
        conditions: [
          {
            id: 'highRiskCheck',
            leftValue: expr('{{ $json.summary.highRisk }}'),
            rightValue: 0,
            operator: { type: 'number', operation: 'gt' },
          },
        ],
        combinator: 'and',
      },
    },
  },
});

// ── 5b. ACİL EMAIL HTML ────────────────────────────────────────────────────────
const buildAlertHtml = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Build Alert Email',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const data = $input.first().json;
const highRiskItems = data.predictions.filter(function(p) { return p.riskLevel === 'High'; });
const todayStr = data.todayStr;
const facilityName = data.facilityName;

const rows = highRiskItems.map(function(p) {
  const daysText = p.daysUntilMaintenance < 0
    ? (Math.abs(p.daysUntilMaintenance) + ' gün GECİKMİŞ')
    : (p.daysUntilMaintenance + ' gün kaldı');
  return '<tr>' +
    '<td style="padding:10px 12px;border-bottom:1px solid #eee;font-weight:600;">' + p.name +
    ' <span style="color:#a0aec0;font-size:11px;">(' + p.id + ')</span></td>' +
    '<td style="padding:10px 12px;border-bottom:1px solid #eee;">' + p.location + '</td>' +
    '<td style="padding:10px 12px;border-bottom:1px solid #eee;color:#c62828;font-weight:700;">' + daysText + '</td>' +
    '<td style="padding:10px 12px;border-bottom:1px solid #eee;font-size:12px;color:#555;">' + p.recommendation + '</td>' +
    '</tr>';
}).join('');

const html =
  '<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8">' +
  '<title>Acil Bakım Uyarısı</title></head>' +
  '<body style="font-family:Segoe UI,sans-serif;background:#fff8f8;padding:24px;margin:0;">' +
  '<div style="max-width:800px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.12);">' +
    '<div style="background:#c62828;color:#fff;padding:28px 36px;">' +
      '<h1 style="margin:0;font-size:22px;font-weight:700;">&#9888;&#65039; ACİL BAKIM UYARISI</h1>' +
      '<p style="margin:8px 0 0;opacity:.85;font-size:14px;">Tesis: ' + facilityName + ' &bull; ' + todayStr + '</p>' +
    '</div>' +
    '<div style="padding:28px 36px;">' +
      '<p style="font-size:15px;color:#2d3748;margin-bottom:20px;">' +
        '<strong>' + highRiskItems.length + ' ekipman</strong> acil bakım gerektiriyor — gecikmiş veya 7 gün içinde süresi dolacak.' +
      '</p>' +
      '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
        '<thead><tr style="background:#c62828;color:#fff;">' +
          '<th style="padding:10px 12px;text-align:left;font-weight:600;">Ekipman</th>' +
          '<th style="padding:10px 12px;text-align:left;font-weight:600;">Konum</th>' +
          '<th style="padding:10px 12px;text-align:left;font-weight:600;">Durum</th>' +
          '<th style="padding:10px 12px;text-align:left;font-weight:600;">Öneri</th>' +
        '</tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>' +
      '<div style="margin-top:24px;padding:16px;background:#fff8f8;border-left:4px solid #c62828;font-size:13px;color:#555;">' +
        'Detaylı haftalık bakım raporu ayrıca gönderilecektir.' +
      '</div>' +
    '</div>' +
  '</div></body></html>';

return [{ json: { html, facilityName, todayStr, count: highRiskItems.length } }];`,
    },
  },
});

// ── 5c. ACİL EMAIL GÖNDER ─────────────────────────────────────────────────────
const sendAlertEmail = node({
  type: 'n8n-nodes-base.gmail',
  version: 2.2,
  config: {
    name: 'Send Alert Email',
    parameters: {
      resource: 'message',
      operation: 'send',
      sendTo: 'berkebaran00@gmail.com',
      subject: expr('⚠️ ACİL BAKIM — {{ $json.facilityName }} ({{ $json.todayStr }}) — {{ $json.count }} ekipman'),
      emailType: 'html',
      message: expr('{{ $json.html }}'),
      options: { appendAttribution: false, senderName: 'Bakım Sistemi ACİL' },
    },
    credentials: { gmailOAuth2: newCredential('Gmail account', '0c4yAHYvCKr2aArr') },
  },
});

// ── 6. TAHMİNLERİ SATIRLARA BÖLDÜR ───────────────────────────────────────────
const splitPredictions = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Split Predictions',
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: `const data = $input.first().json;
const predictions = data.predictions || [];
const facilityName = data.facilityName;
const todayStr = data.todayStr;

return predictions.map(function(p) {
  return {
    json: {
      rapor_tarihi: todayStr,
      tesis_adi: facilityName,
      ekipman_id: p.id,
      ekipman_adi: p.name,
      risk_seviyesi: p.riskLevel,
      son_bakim: p.lastMaintenance,
      sonraki_bakim: p.nextMaintenancePredicted,
      kalan_gun: p.daysUntilMaintenance,
      oneri: p.recommendation,
    }
  };
});`,
    },
  },
});

// ── 7. DATA TABLE'A KAYDET ────────────────────────────────────────────────────
const saveToDataTable = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Save to Data Table',
    parameters: {
      resource: 'row',
      operation: 'insert',
      dataTableId: { __rl: true, mode: 'name', value: 'bakim_gecmis' },
      columns: {
        mappingMode: 'defineBelow',
        value: {
          rapor_tarihi: expr('{{ $json.rapor_tarihi }}'),
          tesis_adi: expr('{{ $json.tesis_adi }}'),
          ekipman_id: expr('{{ $json.ekipman_id }}'),
          ekipman_adi: expr('{{ $json.ekipman_adi }}'),
          risk_seviyesi: expr('{{ $json.risk_seviyesi }}'),
          son_bakim: expr('{{ $json.son_bakim }}'),
          sonraki_bakim: expr('{{ $json.sonraki_bakim }}'),
          kalan_gun: expr('{{ $json.kalan_gun }}'),
          oneri: expr('{{ $json.oneri }}'),
        },
        schema: [
          { id: 'rapor_tarihi', displayName: 'rapor_tarihi', required: false, defaultMatch: false, display: true, type: 'date', canBeUsedToMatch: true },
          { id: 'tesis_adi', displayName: 'tesis_adi', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'ekipman_id', displayName: 'ekipman_id', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'ekipman_adi', displayName: 'ekipman_adi', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'risk_seviyesi', displayName: 'risk_seviyesi', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'son_bakim', displayName: 'son_bakim', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'sonraki_bakim', displayName: 'sonraki_bakim', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'kalan_gun', displayName: 'kalan_gun', required: false, defaultMatch: false, display: true, type: 'number', canBeUsedToMatch: true },
          { id: 'oneri', displayName: 'oneri', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
        ],
      },
    },
  },
});

// ── 8. CSS → BINARY ──────────────────────────────────────────────────────────
const convertCssToBinary = node({
  type: 'n8n-nodes-base.convertToFile',
  version: 1.1,
  config: {
    name: 'Convert CSS to Binary',
    parameters: {
      operation: 'toBinary',
      sourceProperty: 'cssBase64',
    },
  },
});

// ── 9. ANA RAPOR EMAİLİ ──────────────────────────────────────────────────────
const sendMainEmail = node({
  type: 'n8n-nodes-base.gmail',
  version: 2.2,
  config: {
    name: 'Send Maintenance Email',
    parameters: {
      resource: 'message',
      operation: 'send',
      sendTo: 'berkebaran00@gmail.com',
      subject: expr("Prediktif Bakım Raporu — {{ $('Build Report').first().json.facilityName }} ({{ $('Build Report').first().json.todayStr }})"),
      emailType: 'html',
      message: expr("{{ $('Build Report').first().json.htmlEmail }}"),
      options: {
        appendAttribution: false,
        senderName: 'Bakım Ekibi',
        attachmentsUi: { attachmentsBinary: [{ property: 'data' }] },
      },
    },
    credentials: { gmailOAuth2: newCredential('Gmail account', '0c4yAHYvCKr2aArr') },
  },
});

// ── WORKFLOW GRAPH ─────────────────────────────────────────────────────────────
export default workflow('tYijlEu5roEOsIPA', 'Prediktif Bakım Raporu')
  .add(weeklySchedule)
  .to(generateEquipmentData)
  .to(aiPredictMaintenance)
  .to(buildReport.to(hasHighRisk.onTrue(buildAlertHtml.to(sendAlertEmail))))
  .add(buildReport)
  .to(splitPredictions.to(saveToDataTable))
  .add(buildReport)
  .to(convertCssToBinary.to(sendMainEmail));
