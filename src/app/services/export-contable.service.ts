import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';

export interface FilaComparativaContable {
  concepto: string;
  actual: number | string;
  anterior?: number | string;
  variacionPct?: number | string;
  participacionPct?: number | string;
  observacion?: string;
}

export interface CuadroAdicionalContable {
  titulo: string;
  headers: string[];
  rows: (string | number)[][];
  totales?: (string | number)[];
}

export interface ConfigExportacionContable {
  titulo: string;
  subtitulo?: string;
  modulo: string;
  archivoBase: string;
  formato: 'EXCEL' | 'PDF';
  sede?: string;
  periodo?: string;
  usuario?: string;
  resumenComparativo: FilaComparativaContable[];
  cuadrosAdicionales?: CuadroAdicionalContable[];
  detalleHeaders: string[];
  detalleRows: (string | number)[][];
  detalleTotales?: (string | number)[];
}

@Injectable({
  providedIn: 'root'
})
export class ExportContableService {
  private readonly EMPRESA = 'AI PETS CENTRO VETERINARIO S.A.C.';
  private readonly RUC = '20555572507';

  exportar(cfg: ConfigExportacionContable): void {
    if (cfg.formato === 'EXCEL') {
      this.exportarExcelCuadros(cfg);
    } else {
      this.exportarPdfCuadros(cfg);
    }
  }

  /**
   * Genera un libro Excel (.xlsx) con:
   *  - Hoja 1: CUADRO_COMPARATIVO (Puros cuadros contables comparativos con variaciones y participación)
   *  - Hoja 2: DETALLE_CONTABLE (Tabla completa de movimientos/registros y fila de totales)
   */
  private exportarExcelCuadros(cfg: ConfigExportacionContable): void {
    const wb = XLSX.utils.book_new();
    const fechaEmision = new Date().toLocaleString('es-PE');

    // === HOJA 1: CUADRO COMPARATIVO ===
    const hoja1: (string | number)[][] = [
      [this.EMPRESA, '', '', '', '', `RUC: ${this.RUC}`],
      [`REPORTE CONTABLE COMPARATIVO — ${cfg.titulo.toUpperCase()}`, '', '', '', '', `Emitido: ${fechaEmision}`],
      [
        `Módulo: ${cfg.modulo}`,
        `Sede: ${cfg.sede || 'Todas las Sedes'}`,
        `Período: ${cfg.periodo || 'Actual'}`,
        `Responsable: ${cfg.usuario || 'Sistema Interno'}`,
        '',
        cfg.subtitulo || ''
      ],
      [],
      ['CUADRO 1: RESUMEN COMPARATIVO DE GESTIÓN Y CONTABILIDAD'],
      ['Concepto / Partida Contable', 'Período Actual', 'Período Anterior / Ref.', 'Variación (%)', 'Participación (%)', 'Observación Contable']
    ];

    for (const r of cfg.resumenComparativo) {
      hoja1.push([
        r.concepto,
        r.actual,
        r.anterior ?? '—',
        r.variacionPct ?? '—',
        r.participacionPct ?? '—',
        r.observacion ?? ''
      ]);
    }

    if (cfg.cuadrosAdicionales && cfg.cuadrosAdicionales.length > 0) {
      cfg.cuadrosAdicionales.forEach((cuadro, idx) => {
        hoja1.push([]);
        hoja1.push([`CUADRO ${idx + 2}: ${cuadro.titulo.toUpperCase()}`]);
        hoja1.push(cuadro.headers);
        cuadro.rows.forEach(row => hoja1.push(row));
        if (cuadro.totales && cuadro.totales.length > 0) {
          hoja1.push(cuadro.totales);
        }
      });
    }

    const ws1 = XLSX.utils.aoa_to_sheet(hoja1);
    ws1['!cols'] = this.calcularAnchos(hoja1, 6);
    XLSX.utils.book_append_sheet(wb, ws1, 'CUADRO_COMPARATIVO');

    // === HOJA 2: DETALLE CONTABLE ===
    const hoja2: (string | number)[][] = [
      [this.EMPRESA, `RUC: ${this.RUC}`, `Emitido: ${fechaEmision}`],
      [`DETALLE ANALÍTICO — ${cfg.titulo.toUpperCase()}`],
      [],
      cfg.detalleHeaders,
      ...cfg.detalleRows
    ];
    if (cfg.detalleTotales && cfg.detalleTotales.length > 0) {
      hoja2.push([]);
      hoja2.push(cfg.detalleTotales);
    }

    const ws2 = XLSX.utils.aoa_to_sheet(hoja2);
    ws2['!cols'] = this.calcularAnchos(hoja2, cfg.detalleHeaders.length);
    XLSX.utils.book_append_sheet(wb, ws2, 'DETALLE_CONTABLE');

    const safeName = cfg.archivoBase.toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
    const fechaSlug = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `${safeName}_${fechaSlug}.xlsx`);
  }

  /**
   * Genera una vista de impresión / PDF con puros cuadros comparativos contables.
   */
  private exportarPdfCuadros(cfg: ConfigExportacionContable): void {
    const fechaEmision = new Date().toLocaleString('es-PE');

    const renderTabla = (headers: string[], rows: (string | number)[][], totales?: (string | number)[]) => {
      const ths = headers
        .map((h, i) => `<th style="text-align:${i === 0 ? 'left' : 'right'}">${this.esc(h)}</th>`)
        .join('');
      const trs = rows
        .map(row => {
          const tds = row
            .map((cell, i) => `<td style="text-align:${i === 0 ? 'left' : (typeof cell === 'number' ? 'right' : 'left')}">${this.esc(this.fmtCell(cell))}</td>`)
            .join('');
          return `<tr>${tds}</tr>`;
        })
        .join('');
      const tfoot = totales && totales.length > 0
        ? `<tfoot><tr>${totales.map((t, i) => `<td style="text-align:${i === 0 ? 'left' : (typeof t === 'number' ? 'right' : 'left')}"><strong>${this.esc(this.fmtCell(t))}</strong></td>`).join('')}</tr></tfoot>`
        : '';
      return `<table><thead><tr>${ths}</tr></thead><tbody>${trs || `<tr><td colspan="${headers.length}" style="text-align:center;color:#64748b">Sin registros en el período</td></tr>`}</tbody>${tfoot}</table>`;
    };

    const resumenRows = cfg.resumenComparativo.map(r => [
      r.concepto,
      this.fmtCell(r.actual),
      this.fmtCell(r.anterior ?? '—'),
      this.fmtCell(r.variacionPct ?? '—'),
      this.fmtCell(r.participacionPct ?? '—'),
      r.observacion ?? ''
    ]);

    const adicionalesHtml = (cfg.cuadrosAdicionales || [])
      .map((c, idx) => `
        <div class="section">
          <h3>Cuadro ${idx + 2}: ${this.esc(c.titulo)}</h3>
          ${renderTabla(c.headers, c.rows, c.totales)}
        </div>
      `)
      .join('');

    const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${this.esc(cfg.titulo)} — Reporte Contable AI Pets</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 24px; font-size: 11px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0F9EDA; padding-bottom: 10px; margin-bottom: 14px; }
    .brand { font-size: 16px; font-weight: 800; color: #0f172a; }
    .ruc { font-size: 11px; color: #475569; margin-top: 2px; }
    .meta { text-align: right; font-size: 10px; color: #475569; line-height: 1.5; }
    .title-box { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 10px 14px; border-radius: 6px; margin-bottom: 14px; }
    .title-box h1 { margin: 0 0 4px 0; font-size: 14px; color: #0f172a; text-transform: uppercase; }
    .title-box p { margin: 0; font-size: 11px; color: #475569; }
    .section { margin-bottom: 18px; page-break-inside: avoid; }
    h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.4px; color: #0369a1; margin: 0 0 6px 0; border-left: 3px solid #0F9EDA; padding-left: 8px; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; }
    thead th { background: #0f172a; color: #ffffff; font-weight: 700; font-size: 10px; text-transform: uppercase; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    tfoot td { background: #e0f2fe; border-top: 2px solid #0284c7; font-weight: 700; color: #0f172a; }
    .footer { margin-top: 18px; padding-top: 8px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 9px; color: #64748b; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">${this.EMPRESA}</div>
      <div class="ruc">RUC: ${this.RUC} · Contabilidad y Control Interno</div>
    </div>
    <div class="meta">
      <div><strong>Módulo:</strong> ${this.esc(cfg.modulo)}</div>
      <div><strong>Sede:</strong> ${this.esc(cfg.sede || 'Todas las Sedes')} | <strong>Período:</strong> ${this.esc(cfg.periodo || 'Actual')}</div>
      <div><strong>Emitido:</strong> ${this.esc(fechaEmision)} | <strong>Usuario:</strong> ${this.esc(cfg.usuario || 'Sistema Interno')}</div>
    </div>
  </div>

  <div class="title-box">
    <h1>${this.esc(cfg.titulo)}</h1>
    <p>${this.esc(cfg.subtitulo || 'Cuadros comparativos para contabilidad, auditoría y gerencia')}</p>
  </div>

  <div class="section">
    <h3>Cuadro 1: Resumen Comparativo Contable</h3>
    ${renderTabla(
      ['Concepto / Partida', 'Período Actual', 'Período Ref.', 'Variación (%)', 'Participación (%)', 'Observación'],
      resumenRows
    )}
  </div>

  ${adicionalesHtml}

  <div class="section">
    <h3>Detalle Contable de Registros (${cfg.detalleRows.length} filas)</h3>
    ${renderTabla(cfg.detalleHeaders, cfg.detalleRows, cfg.detalleTotales)}
  </div>

  <div class="footer">
    <span>AI Pets Centro Veterinario S.A.C. — Documento contable interno</span>
    <span>Generado en tiempo real desde Supabase PostgreSQL</span>
  </div>
  <script>window.onload = () => { setTimeout(() => window.print(), 250); };</script>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=1050,height=760');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      return;
    }

    // Fallback seguro si el navegador bloqueó ventanas emergentes
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cfg.archivoBase.toLowerCase().replace(/[^a-z0-9_-]+/g, '_')}_contable.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * Emite un comprobante imprimible SUNAT (Boleta / Factura / Nota de Venta)
   */
  imprimirComprobanteSUNAT(c: {
    tipo: string;
    serie: string;
    numero: string;
    cliente: string;
    docCliente: string;
    fecha: string;
    total: number;
    metodoPago: string;
    estado: string;
  }): void {
    const total = Number(c.total) || 0;
    const opGravada = +(total / 1.18).toFixed(2);
    const igv = +(total - opGravada).toFixed(2);

    const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${this.esc(c.tipo)} ${this.esc(c.serie)}-${this.esc(c.numero)}</title>
  <style>
    body { font-family: 'Courier New', monospace; width: 320px; margin: 16px auto; color: #0f172a; font-size: 12px; }
    .center { text-align: center; }
    .line { border-top: 1px dashed #334155; margin: 8px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    td { padding: 3px 0; }
    .r { text-align: right; }
    .tot { font-size: 14px; font-weight: bold; }
  </style>
</head>
<body>
  <div class="center">
    <strong>${this.EMPRESA}</strong><br/>
    RUC: ${this.RUC}<br/>
    Av. José Gálvez 1284 - La Perla, Callao<br/>
    <div class="line"></div>
    <strong>${this.esc(c.tipo.replace('_', ' '))} ELECTRÓNICA</strong><br/>
    <strong>${this.esc(c.serie)}-${this.esc(c.numero)}</strong>
  </div>
  <div class="line"></div>
  <div>
    <strong>Fecha:</strong> ${this.esc(c.fecha)}<br/>
    <strong>Cliente:</strong> ${this.esc(c.cliente)}<br/>
    <strong>Doc:</strong> ${this.esc(c.docCliente)}<br/>
    <strong>Pago:</strong> ${this.esc(c.metodoPago)}<br/>
    <strong>Estado:</strong> ${this.esc(c.estado)}
  </div>
  <div class="line"></div>
  <table>
    <tr><td>OP. GRAVADA</td><td class="r">S/ ${opGravada.toFixed(2)}</td></tr>
    <tr><td>I.G.V. (18%)</td><td class="r">S/ ${igv.toFixed(2)}</td></tr>
    <tr class="tot"><td>TOTAL A PAGAR</td><td class="r">S/ ${total.toFixed(2)}</td></tr>
  </table>
  <div class="line"></div>
  <div class="center" style="font-size:10px">
    Gracias por confiar en AI Pets<br/>
    Representación impresa de comprobante interno
  </div>
  <script>window.onload = () => setTimeout(() => window.print(), 200);</script>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=420,height=640');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      return;
    }

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${c.serie}-${c.numero}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private calcularAnchos(rows: (string | number)[][], minCols: number): { wch: number }[] {
    const widths: number[] = Array(Math.max(1, minCols)).fill(14);
    for (const row of rows) {
      row.forEach((cell, idx) => {
        const len = String(cell ?? '').length + 3;
        if (!widths[idx] || len > widths[idx]) {
          widths[idx] = Math.min(46, Math.max(12, len));
        }
      });
    }
    return widths.map(wch => ({ wch }));
  }

  private fmtCell(val: string | number): string {
    if (typeof val === 'number') {
      return Number.isInteger(val) ? String(val) : val.toFixed(2);
    }
    return String(val ?? '');
  }

  private esc(str: string): string {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
