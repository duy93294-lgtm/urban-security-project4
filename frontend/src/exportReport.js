import {
  AGENCY_META,
  DISPATCH_STATUS_META,
  INCIDENT_STATUS_META,
  SEVERITY_META,
  formatTime,
} from './constants';

const esc = (s) =>
  String(s ?? '—')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ==================== REAL WORD (.DOCX) EXPORT ==================== */

async function buildDocxTable(docx, headers, rows) {
  const { Table, TableRow, TableCell, Paragraph, TextRun, WidthType, ShadingType } = docx;
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(
      (h) =>
        new TableCell({
          shading: { type: ShadingType.SOLID, color: 'E2E8F0', fill: 'E2E8F0' },
          children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, size: 20 })] })],
        })
    ),
  });
  const bodyRows = rows.map(
    (cells) =>
      new TableRow({
        children: cells.map(
          (val) =>
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: String(val ?? '—'), size: 20 })] })],
            })
        ),
      })
  );
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows],
  });
}

export async function exportIncidentDoc(incident, dispatches = [], logs = []) {
  const docx = await import('docx');
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = docx;
  const sev = SEVERITY_META[incident.severity]?.label || incident.severity;
  const st = INCIDENT_STATUS_META[incident.status]?.label || incident.status;

  const metaTable = await buildDocxTable(
    docx,
    ['Trường thông tin', 'Chi tiết'],
    [
      ['Mã sự cố', incident.code],
      ['Tiêu đề', incident.title],
      ['Loại sự cố', incident.incidentTypeName],
      ['Mức độ', sev],
      ['Trạng thái', st],
      ['Địa chỉ', incident.address || '—'],
      ['Tọa độ', `${incident.lat}, ${incident.lng}`],
      ['Người báo', incident.reporterName || incident.source],
      ['Xác minh bởi', incident.verifiedByName ? `${incident.verifiedByName} (${formatTime(incident.verifiedAt)})` : 'Chưa xác minh'],
      ['Thời gian tạo', formatTime(incident.createdAt)],
    ]
  );

  const dispatchRows = dispatches.length
    ? dispatches.map((d) => [
        AGENCY_META[d.agencyType]?.label || d.agencyType,
        d.unitName || '—',
        d.assigneeName || '—',
        DISPATCH_STATUS_META[d.status]?.label || d.status,
        d.resultNote || d.instruction || '—',
      ])
    : [['Chưa điều phối', '—', '—', '—', '—']];

  const logRows = logs.length
    ? logs.map((l) => [formatTime(l.createdAt), l.action, l.actorName, l.note || '—'])
    : [['—', 'Chưa có nhật ký', '—', '—']];

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: `BIÊN BẢN HỒ SƠ SỰ CỐ — ${incident.code}`, bold: true })],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: `Hệ thống Giám sát An ninh & Điều phối Khẩn cấp Đô thị · Xuất lúc ${new Date().toLocaleString('vi-VN')}`,
                color: '475569',
                size: 18,
              }),
            ],
          }),
          metaTable,
          ...(incident.description
            ? [
                new Paragraph({
                  heading: HeadingLevel.HEADING_2,
                  spacing: { before: 240, after: 80 },
                  children: [new TextRun({ text: 'Mô tả hiện trường', bold: true })],
                }),
                new Paragraph({ children: [new TextRun({ text: incident.description, size: 20 })] }),
              ]
            : []),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240, after: 80 },
            children: [new TextRun({ text: `Lực lượng điều phối (${dispatches.length})`, bold: true })],
          }),
          await buildDocxTable(docx, ['Lực lượng', 'Đơn vị', 'Phụ trách', 'Trạng thái', 'Chỉ thị / Kết quả'], dispatchRows),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240, after: 80 },
            children: [new TextRun({ text: `Nhật ký xử lý (${logs.length})`, bold: true })],
          }),
          await buildDocxTable(docx, ['Thời gian', 'Hành động', 'Người thực hiện', 'Ghi chú'], logRows),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `bien-ban-${incident.code}.docx`);
}

export async function exportIncidentsListDoc(incidents) {
  const docx = await import('docx');
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, PageOrientation } = docx;
  const date = new Date().toISOString().slice(0, 10);

  const rows = incidents.map((i) => [
    i.code,
    i.title,
    i.incidentTypeName,
    SEVERITY_META[i.severity]?.label || i.severity,
    INCIDENT_STATUS_META[i.status]?.label || i.status,
    i.address || '—',
    formatTime(i.createdAt),
  ]);

  const doc = new Document({
    sections: [
      {
        properties: { page: { size: { orientation: PageOrientation.LANDSCAPE } } },
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: `BÁO CÁO DANH SÁCH SỰ CỐ AN NINH ĐÔ THỊ (${incidents.length})`, bold: true })],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: `Xuất lúc ${new Date().toLocaleString('vi-VN')}`,
                color: '475569',
                size: 18,
              }),
            ],
          }),
          await buildDocxTable(docx, ['Mã', 'Tiêu đề', 'Loại', 'Mức độ', 'Trạng thái', 'Địa chỉ', 'Thời gian'], rows),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `danh-sach-su-co-${date}.docx`);
}

/* ==================== PDF EXPORT ==================== */

function buildIncidentHtml(incident, dispatches = [], logs = []) {
  const sev = SEVERITY_META[incident.severity]?.label || incident.severity;
  const st = INCIDENT_STATUS_META[incident.status]?.label || incident.status;

  const dispatchRows = dispatches
    .map(
      (d) =>
        `<tr>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(AGENCY_META[d.agencyType]?.label || d.agencyType)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(d.unitName)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(d.assigneeName)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(DISPATCH_STATUS_META[d.status]?.label || d.status)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(d.resultNote || d.instruction)}</td>
        </tr>`
    )
    .join('');

  const logRows = logs
    .map(
      (l) =>
        `<tr>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(formatTime(l.createdAt))}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(l.action)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(l.actorName)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(l.note)}</td>
        </tr>`
    )
    .join('');

  return `
    <div style="font-family:Arial,sans-serif;color:#0f172a;background:#ffffff;padding:20px;line-height:1.45">
      <h1 style="font-size:18px;margin:0 0 4px;color:#0f172a">BIÊN BẢN HỒ SƠ SỰ CỐ — ${esc(incident.code)}</h1>
      <p style="margin:0 0 14px;color:#475569;font-size:12px">Hệ thống Giám sát An ninh & Điều phối Khẩn cấp Đô thị · Xuất lúc ${esc(new Date().toLocaleString('vi-VN'))}</p>
      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:14px">
        <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc;width:24%"><strong>Tiêu đề</strong></td><td style="border:1px solid #cbd5e1;padding:6px 8px" colspan="3">${esc(incident.title)}</td></tr>
        <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc"><strong>Loại sự cố</strong></td><td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(incident.incidentTypeName)}</td><td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc;width:20%"><strong>Mức độ</strong></td><td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(sev)}</td></tr>
        <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc"><strong>Trạng thái</strong></td><td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(st)}</td><td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc"><strong>Người báo</strong></td><td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(incident.reporterName || incident.source)}</td></tr>
        <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc"><strong>Địa chỉ</strong></td><td style="border:1px solid #cbd5e1;padding:6px 8px" colspan="3">${esc(incident.address)}</td></tr>
        <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc"><strong>Tọa độ</strong></td><td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(incident.lat)}, ${esc(incident.lng)}</td><td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc"><strong>Thời gian tạo</strong></td><td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(formatTime(incident.createdAt))}</td></tr>
        <tr><td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc"><strong>Xác minh bởi</strong></td><td style="border:1px solid #cbd5e1;padding:6px 8px" colspan="3">${esc(incident.verifiedByName ? `${incident.verifiedByName} (${formatTime(incident.verifiedAt)})` : 'Chưa xác minh')}</td></tr>
      </table>
      ${incident.description ? `<h2 style="font-size:13px;margin:14px 0 6px;border-bottom:1px solid #cbd5e1;padding-bottom:3px">Mô tả hiện trường</h2><p style="font-size:12px;margin:0 0 12px">${esc(incident.description)}</p>` : ''}
      <h2 style="font-size:13px;margin:14px 0 6px;border-bottom:1px solid #cbd5e1;padding-bottom:3px">Lực lượng điều phối (${dispatches.length})</h2>
      <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:14px">
        <thead><tr style="background:#f1f5f9"><th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Lực lượng</th><th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Đơn vị</th><th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Phụ trách</th><th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Trạng thái</th><th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Chỉ thị / Kết quả</th></tr></thead>
        <tbody>${dispatchRows || '<tr><td colspan="5" style="border:1px solid #cbd5e1;padding:6px 8px">Chưa điều phối</td></tr>'}</tbody>
      </table>
      <h2 style="font-size:13px;margin:14px 0 6px;border-bottom:1px solid #cbd5e1;padding-bottom:3px">Nhật ký xử lý (${logs.length})</h2>
      <table style="width:100%;border-collapse:collapse;font-size:11px">
        <thead><tr style="background:#f1f5f9"><th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Thời gian</th><th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Hành động</th><th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Người thực hiện</th><th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Ghi chú</th></tr></thead>
        <tbody>${logRows || '<tr><td colspan="4" style="border:1px solid #cbd5e1;padding:6px 8px">Chưa có nhật ký</td></tr>'}</tbody>
      </table>
    </div>`;
}

function buildIncidentsListHtml(incidents) {
  const rows = incidents
    .map(
      (i) =>
        `<tr>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;white-space:nowrap">${esc(i.code)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(i.title)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(i.incidentTypeName)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(SEVERITY_META[i.severity]?.label || i.severity)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(INCIDENT_STATUS_META[i.status]?.label || i.status)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px">${esc(i.address)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;white-space:nowrap">${esc(formatTime(i.createdAt))}</td>
        </tr>`
    )
    .join('');

  return `
    <div style="font-family:Arial,sans-serif;color:#0f172a;background:#ffffff;padding:20px;line-height:1.4">
      <h1 style="font-size:18px;margin:0 0 4px;color:#0f172a">BÁO CÁO DANH SÁCH SỰ CỐ AN NINH ĐÔ THỊ (${incidents.length})</h1>
      <p style="margin:0 0 14px;color:#475569;font-size:12px">Xuất lúc ${esc(new Date().toLocaleString('vi-VN'))}</p>
      <table style="width:100%;border-collapse:collapse;font-size:11px">
        <thead><tr style="background:#f1f5f9">
          <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Mã</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Tiêu đề</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Loại</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Mức độ</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Trạng thái</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Địa chỉ</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Thời gian</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

async function downloadPdf(htmlBody, filename, orientation = 'portrait') {
  const { default: html2pdf } = await import('html2pdf.js');
  const container = document.createElement('div');
  container.innerHTML = htmlBody;
  await html2pdf()
    .set({
      margin: 10,
      filename,
      image: { type: 'jpeg', quality: 0.96 },
      html2canvas: { scale: 2, backgroundColor: '#ffffff', useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation },
    })
    .from(container)
    .save();
}

export async function exportIncidentPdf(incident, dispatches, logs) {
  await downloadPdf(buildIncidentHtml(incident, dispatches, logs), `bien-ban-${incident.code}.pdf`, 'portrait');
}

export async function exportIncidentsListPdf(incidents) {
  const date = new Date().toISOString().slice(0, 10);
  await downloadPdf(buildIncidentsListHtml(incidents), `danh-sach-su-co-${date}.pdf`, 'landscape');
}
