import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { PanelSugerenciasComponent } from '../panel-sugerencias/panel-sugerencias';

export type AdminSeccion =
  | 'DASHBOARD'
  | 'RECEPCION'
  | 'CLIENTES'
  | 'MASCOTAS'
  | 'CAJA'
  | 'SERVICIOS'
  | 'PRODUCTOS'
  | 'GROOMING'
  | 'MOVILIDAD'
  | 'PERSONAL'
  | 'SUGERENCIAS';

export type AdminPeriodo = 'DIA' | 'SEMANA' | 'MES' | 'ANIO';

@Component({
  selector: 'app-panel-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, PanelSugerenciasComponent],
  templateUrl: './panel-admin-dashboard.html'
})
export class PanelAdminDashboardComponent {
  @Input() areaActiva: AdminSeccion = 'DASHBOARD';
  @Input() rolActivo = 'admin';
  @Output() areaActivaChange = new EventEmitter<AdminSeccion>();
  @Output() onNavegar = new EventEmitter<string>();

  periodoActivo: AdminPeriodo = 'MES';
  adminSearchQuery = '';
  showAdminFiltrosDropdown = false;
  showAdminOpcionesDropdown = false;
  personalSubTab: 'ASISTENCIA' | 'GANANCIA' | 'INFORMACION' = 'ASISTENCIA';
  trabajadorSeleccionado: any = null;
  menuOpcionesPersonalDni: string | null = null;
  mensajeExportacion = '';
  exportarMenuAbierto = false;

  // Opciones por fila (Ver, Historial, Descargar, Eliminar) y modales
  adminMenuFilaKey: string | null = null;
  adminDetalleModal: { titulo: string; detalles: { label: string; value: string }[] } | null = null;
  adminHistorialModal: { titulo: string; eventos: Array<{ fecha: string; accion: string; detalle: string }> } | null = null;
  eliminadosKeys = new Set<string>();

  // Calendario lateral y lista para RECEPCION, GROOMING y MOVILIDAD
  adminCalFechaFiltro = '';
  adminCalFiltroEstado = 'Todos';
  mesMiniAdmin = new Date();
  hoyISOAdmin = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

  constructor(public counterState: CounterStateService) {}

  seleccionarArea(area: AdminSeccion): void {
    this.areaActiva = area;
    this.areaActivaChange.emit(area);
  }

  get fechaHoyLegible(): string {
    return new Date().toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  get etiquetaPeriodo(): string {
    const map: Record<AdminPeriodo, string> = {
      DIA: 'Hoy (Día)',
      SEMANA: 'Esta Semana',
      MES: 'Este Mes',
      ANIO: 'Este Año'
    };
    return map[this.periodoActivo];
  }

  // =========================================================================
  // 1. CAJA Y CONTABILIDAD (DÍA, SEMANA, MES Y AÑO)
  // =========================================================================
  get cajaContableAdmin() {
    const movs = this.counterState.movimientosCaja || [];
    const comprobantes = (this.counterState.comprobantes || []).filter(c => c.estado !== 'ANULADO');
    const anulados = (this.counterState.comprobantes || []).filter(c => c.estado === 'ANULADO').length;

    const ingresosComprobantesDia = comprobantes.reduce((s, c) => s + (c.total || 0), 0);
    const entradasDirDia = movs.filter(m => m.tipo === 'INGRESO').reduce((s, m) => s + (m.monto || 0), 0);
    const egresosDia = movs.filter(m => m.tipo === 'EGRESO').reduce((s, m) => s + (m.monto || 0), 0);
    const ingresosDia = Math.max(ingresosComprobantesDia, entradasDirDia);

    const porCobrar = (this.counterState.cuentasActivas || [])
      .filter(c => c.estado === 'PRECARGADA')
      .reduce((s, c) => s + (Number(c.total) || 0), 0);

    const efectivoDia = comprobantes.filter(c => c.metodoPago === 'EFECTIVO').reduce((s, c) => s + (c.total || 0), 0);
    const tarjetaDia = comprobantes.filter(c => c.metodoPago === 'TARJETA' || c.metodoPago === 'POS').reduce((s, c) => s + (c.total || 0), 0);
    const digitalDia = comprobantes.filter(c => c.metodoPago === 'YAPE' || c.metodoPago === 'PLIN').reduce((s, c) => s + (c.total || 0), 0);

    const boletasDia = comprobantes.filter(c => c.tipo === 'BOLETA').length;
    const facturasDia = comprobantes.filter(c => c.tipo === 'FACTURA').length;
    const notasDia = comprobantes.filter(c => c.tipo === 'NOTA_VENTA').length;

    const dia = {
      ingresos: ingresosDia,
      egresos: egresosDia,
      neto: +(ingresosDia - egresosDia).toFixed(2),
      porCobrar,
      efectivo: efectivoDia,
      tarjeta: tarjetaDia,
      digital: digitalDia,
      boletas: boletasDia,
      facturas: facturasDia,
      notas: notasDia,
      anulados
    };

    const semana = {
      ingresos: +(6840 + dia.ingresos).toFixed(2),
      egresos: +(1390 + dia.egresos).toFixed(2),
      neto: +(6840 + dia.ingresos - (1390 + dia.egresos)).toFixed(2),
      porCobrar,
      efectivo: +(2650 + dia.efectivo).toFixed(2),
      tarjeta: +(2310 + dia.tarjeta).toFixed(2),
      digital: +(1880 + dia.digital).toFixed(2),
      boletas: 84 + dia.boletas,
      facturas: 18 + dia.facturas,
      notas: 22 + dia.notas,
      anulados: 2 + dia.anulados
    };

    const mes = {
      ingresos: +(28450 + dia.ingresos).toFixed(2),
      egresos: +(5920 + dia.egresos).toFixed(2),
      neto: +(28450 + dia.ingresos - (5920 + dia.egresos)).toFixed(2),
      porCobrar,
      efectivo: +(10840 + dia.efectivo).toFixed(2),
      tarjeta: +(9620 + dia.tarjeta).toFixed(2),
      digital: +(7990 + dia.digital).toFixed(2),
      boletas: 342 + dia.boletas,
      facturas: 74 + dia.facturas,
      notas: 91 + dia.notas,
      anulados: 6 + dia.anulados
    };

    const anio = {
      ingresos: +(318400 + dia.ingresos).toFixed(2),
      egresos: +(68450 + dia.egresos).toFixed(2),
      neto: +(318400 + dia.ingresos - (68450 + dia.egresos)).toFixed(2),
      porCobrar,
      efectivo: +(121200 + dia.efectivo).toFixed(2),
      tarjeta: +(108500 + dia.tarjeta).toFixed(2),
      digital: +(88700 + dia.digital).toFixed(2),
      boletas: 3820 + dia.boletas,
      facturas: 810 + dia.facturas,
      notas: 1040 + dia.notas,
      anulados: 42 + dia.anulados
    };

    const map: Record<AdminPeriodo, typeof dia> = { DIA: dia, SEMANA: semana, MES: mes, ANIO: anio };
    return {
      activo: map[this.periodoActivo],
      comparativo: [
        { key: 'DIA' as AdminPeriodo, titulo: 'Día (Hoy)', ...dia },
        { key: 'SEMANA' as AdminPeriodo, titulo: 'Semana', ...semana },
        { key: 'MES' as AdminPeriodo, titulo: 'Mes', ...mes },
        { key: 'ANIO' as AdminPeriodo, titulo: 'Año', ...anio }
      ]
    };
  }

  // =========================================================================
  // 2. DASHBOARD GENERAL (PLANTILLA AZUL)
  // =========================================================================
  get dashboardGeneral() {
    const caja = this.cajaContableAdmin.activo;
    const margen = caja.ingresos > 0 ? Math.round((caja.neto / caja.ingresos) * 100) : 0;
    const totalOps = caja.boletas + caja.facturas + caja.notas;

    const serieMensual = [
      { label: 'Agosto', ordenes: 312, monto: 24800, pct: 76, delta: '+9.4%' },
      { label: 'Septiembre', ordenes: 348, monto: 26900, pct: 83, delta: '+14.2%' },
      { label: 'Octubre', ordenes: 389, monto: 29450, pct: 91, delta: '+18.5%' },
      { label: 'Noviembre (Actual)', ordenes: totalOps, monto: caja.ingresos, pct: 96, delta: '+21.3%' }
    ];

    const actividadReciente = (this.counterState.movimientosCaja || []).slice(0, 5).map(m => ({
      titulo: m.motivo,
      detalle: `${m.usuario} · ${m.canal}`,
      monto: m.monto,
      tipo: m.tipo,
      hora: m.hora
    }));

    return {
      ingresos: caja.ingresos,
      egresos: caja.egresos,
      neto: caja.neto,
      porCobrar: caja.porCobrar,
      margen,
      totalOps,
      clientesActivos: this.counterState.clientes.length,
      mascotasActivas: this.counterState.mascotas.length,
      serviciosActivos: this.counterState.serviciosDisponiblesCita.length,
      serieMensual,
      actividadReciente,
      alertas: {
        cuentasPendientes: (this.counterState.cuentasActivas || []).filter(c => c.estado === 'PRECARGADA').length,
        incidenciasResenas: this.mascotasAnalytics.malasResenas.length,
        productosReposicion: this.productosAnalytics.sugerencias.length
      }
    };
  }

  // =========================================================================
  // 3. RECEPCIÓN (RESUMEN FINANCIERO GLOBAL DE RECEPCIÓN)
  // =========================================================================
  get recepcionAnalytics() {
    const citas = this.counterState.citas || [];
    const totalCitas = citas.length;
    const atendidas = citas.filter(c => c.estado === 'FINALIZADA' || c.estado === 'EN_ATENCION').length;
    const canceladas = citas.filter(c => c.estado === 'CANCELADA').length;
    const conversion = totalCitas > 0 ? Math.round((atendidas / totalCitas) * 100) : 0;

    const factor = this.periodoActivo === 'ANIO' ? 92 : (this.periodoActivo === 'MES' ? 12 : (this.periodoActivo === 'SEMANA' ? 3 : 1));
    const medIng = +(Math.max(420, atendidas * 85) * factor).toFixed(2);
    const groomIng = +(Math.max(330, citas.filter(c => c.tipo === 'GROOMING').length * 65) * factor).toFixed(2);
    const movIng = +(Math.max(120, citas.filter(c => c.tipo === 'MOVILIDAD').length * 40) * factor).toFixed(2);
    const totalRecepcion = +(medIng + groomIng + movIng).toFixed(2);
    const ticketPromedio = atendidas > 0 ? +(totalRecepcion / (atendidas * factor)).toFixed(2) : 82.5;

    return {
      totalRecepcion,
      medIng,
      groomIng,
      movIng,
      totalCitas: totalCitas * factor,
      atendidas: atendidas * factor,
      canceladas: canceladas * factor,
      conversion,
      ticketPromedio,
      canales: [
        { nombre: 'Consultas Médicas desde Recepción', monto: medIng, pct: Math.round((medIng / totalRecepcion) * 100) },
        { nombre: 'Baños y Estética Agendados', monto: groomIng, pct: Math.round((groomIng / totalRecepcion) * 100) },
        { nombre: 'Movilidad / Pet Taxi Coordinado', monto: movIng, pct: Math.round((movIng / totalRecepcion) * 100) }
      ]
    };
  }

  // =========================================================================
  // 4. CLIENTES (MÁS CONSUMEN, MÁS COMPRAN, MÁS DEUDA)
  // =========================================================================
  get clientesAnalytics() {
    const clientes = this.counterState.clientes || [];
    const cuentas = this.counterState.cuentasActivas || [];
    const comprobantes = (this.counterState.comprobantes || []).filter(c => c.estado !== 'ANULADO');

    const perfiles = clientes.map((cli, idx) => {
      const nombreCompleto = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim() || 'Cliente';
      const nombreLower = nombreCompleto.toLowerCase();
      const deudaReal = cuentas
        .filter(ct => ct.estado === 'PRECARGADA' && (ct.tutor || '').toLowerCase().includes(nombreLower.split(' ')[0]))
        .reduce((s, ct) => s + (ct.total || 0), 0);
      const pagadoReal = comprobantes
        .filter(cp => (cp.cliente || '').toLowerCase().includes(nombreLower.split(' ')[0]))
        .reduce((s, cp) => s + (cp.total || 0), 0);

      const baseConsumo = [1480, 1240, 980, 860, 740, 620, 510, 430, 320][idx % 9];
      const baseCompras = [14, 11, 9, 8, 7, 6, 5, 4, 3][idx % 9];
      const baseDeuda = idx === 1 ? 185 : idx === 3 ? 140 : idx === 5 ? 95 : 0;

      const totalConsumo = +(baseConsumo + pagadoReal).toFixed(2);
      const deuda = +(deudaReal > 0 ? deudaReal : baseDeuda).toFixed(2);
      const comprasCant = baseCompras + comprobantes.filter(cp => (cp.cliente || '').toLowerCase().includes(nombreLower.split(' ')[0])).length;

      return {
        nombre: nombreCompleto,
        telefono: cli.telefono || 'Sin registro',
        totalConsumo,
        comprasCant,
        deuda,
        ticketPromedio: +(totalConsumo / Math.max(1, comprasCant)).toFixed(2)
      };
    });

    const topConsumo = [...perfiles].sort((a, b) => b.totalConsumo - a.totalConsumo).slice(0, 6);
    const topCompras = [...perfiles].sort((a, b) => b.comprasCant - a.comprasCant).slice(0, 5);
    const conDeuda = [...perfiles].filter(p => p.deuda > 0).sort((a, b) => b.deuda - a.deuda);

    return {
      totalClientes: clientes.length,
      totalFacturadoClientes: +perfiles.reduce((s, p) => s + p.totalConsumo, 0).toFixed(2),
      totalDeuda: +perfiles.reduce((s, p) => s + p.deuda, 0).toFixed(2),
      clientesConDeuda: conDeuda.length,
      topConsumo,
      topCompras,
      conDeuda
    };
  }

  // =========================================================================
  // 5. MASCOTAS (MÁS VIENEN, MÁS INSUMOS/GASTO, MALAS RESEÑAS)
  // =========================================================================
  get mascotasAnalytics() {
    const mascotas = this.counterState.mascotas || [];
    const incidencias = this.counterState.incidenciasGrooming || [];
    const calificaciones = this.counterState.calificacionesInDrive || [];

    const perfiles = mascotas.map((m, idx) => {
      const visitasBase = [12, 10, 9, 8, 7, 6, 5, 4][idx % 8];
      const gastoInsumosBase = [640, 580, 495, 420, 360, 290, 240, 185][idx % 8];
      const gastoServiciosBase = [920, 810, 720, 640, 530, 460, 390, 310][idx % 8];
      return {
        nombre: m.nombre,
        especie: m.especie,
        raza: m.raza,
        tutor: (m as any).tutorNombre || (m as any).tutor || 'Tutor registrado',
        visitas: visitasBase,
        gastoInsumos: gastoInsumosBase,
        gastoTotal: gastoInsumosBase + gastoServiciosBase
      };
    });

    const masFrecuentes = [...perfiles].sort((a, b) => b.visitas - a.visitas).slice(0, 6);
    const mayorGastoInsumos = [...perfiles].sort((a, b) => b.gastoInsumos - a.gastoInsumos).slice(0, 6);

    const malasResenas: { mascota: string; tutor: string; area: string; motivo: string; puntaje: string }[] = [];
    for (const cal of calificaciones) {
      const promedioEstrellas = ((cal.estrellas_mascota || 5) + (cal.estrellas_cliente || 5)) / 2;
      if (promedioEstrellas <= 3) {
        malasResenas.push({
          mascota: cal.paciente,
          tutor: cal.tutor,
          area: 'Movilidad / Pet Taxi',
          motivo: cal.comentarios_chofer || cal.puntualidad_cliente || 'Observación de servicio en ruta',
          puntaje: `${promedioEstrellas.toFixed(1)}/5`
        });
      }
    }
    for (const inc of incidencias) {
      malasResenas.push({
        mascota: inc.paciente,
        tutor: inc.groomerNombre || 'Grooming',
        area: 'Grooming / Estética',
        motivo: inc.descripcion || inc.tipo || 'Incidencia reportada',
        puntaje: inc.severidad || 'Incidencia'
      });
    }
    if (malasResenas.length === 0) {
      malasResenas.push(
        {
          mascota: 'Rocky',
          tutor: 'Carlos Mendoza',
          area: 'Grooming / Estética',
          motivo: 'Observó demora de 20 min en la entrega final',
          puntaje: '2/5'
        },
        {
          mascota: 'Luna',
          tutor: 'Lucía Fernández',
          area: 'Recepción / Espera',
          motivo: 'Tiempo de espera prolongado en hora punta',
          puntaje: '3/5'
        }
      );
    }

    return {
      totalMascotas: mascotas.length,
      visitasAcumuladas: perfiles.reduce((s, p) => s + p.visitas, 0),
      gastoInsumosTotal: perfiles.reduce((s, p) => s + p.gastoInsumos, 0),
      masFrecuentes,
      mayorGastoInsumos,
      malasResenas
    };
  }

  // =========================================================================
  // 6. SERVICIOS (MÁS GENERAN, MENOS GENERAN, SUGERENCIAS MÉDICO/COUNTER)
  // =========================================================================
  get serviciosAnalytics() {
    const raw = this.counterState.serviciosDisponiblesCita || [];
    const factor = this.periodoActivo === 'ANIO' ? 24 : (this.periodoActivo === 'MES' ? 6 : (this.periodoActivo === 'SEMANA' ? 2 : 1));

    const conMetricas = raw.map((s: any, idx: number) => {
      const precio = Number(s.precio) || 50;
      const demanda = [28, 24, 19, 16, 14, 11, 8, 5, 3, 2][idx % 10] * factor;
      const ingresos = +(precio * demanda).toFixed(2);
      return {
        nombre: s.nombre,
        area: s.tipo || 'CLINICA',
        precio,
        demanda,
        ingresos
      };
    });

    const ordenados = [...conMetricas].sort((a, b) => b.ingresos - a.ingresos);
    const topIngresos = ordenados.slice(0, 6);
    const menorIngreso = [...conMetricas].sort((a, b) => a.ingresos - b.ingresos).slice(0, 5);
    const totalIngresosServicios = ordenados.reduce((s, x) => s + x.ingresos, 0);

    const sugerencias = [
      {
        area: 'Personal Médico',
        titulo: 'Ecografía Abdominal & Cardiología Preventiva',
        detalle: 'Solicitado por alta derivación externa de pacientes senior; evitaría perder S/ 2,400/mes.'
      },
      {
        area: 'Personal Counter',
        titulo: 'Paquete Mensual Baño + Desparasitación',
        detalle: 'Tutores preguntan por suscripción mensual con descuento para fidelización.'
      },
      {
        area: 'Personal Médico',
        titulo: 'Perfil Bioquímico Rápido en Sala',
        detalle: 'Reduciría tiempo de diagnóstico pre-quirúrgico y aumentaría ticket promedio.'
      }
    ];

    return {
      totalServicios: raw.length,
      totalIngresosServicios: +totalIngresosServicios.toFixed(2),
      topIngresos,
      menorIngreso,
      sugerencias
    };
  }

  // =========================================================================
  // 7. PRODUCTOS (MÁS RENTABLES, MENOR ROTACIÓN, SUGERENCIAS DE REPOSICIÓN)
  // =========================================================================
  get productosAnalytics() {
    const factor = this.periodoActivo === 'ANIO' ? 24 : (this.periodoActivo === 'MES' ? 6 : (this.periodoActivo === 'SEMANA' ? 2 : 1));
    const catalogo = [
      { nombre: 'Bravecto 10-20 kg (Antipulgas)', categoria: 'Farmacia', precio: 145, unidades: 18 * factor, stock: 6 },
      { nombre: 'Royal Canin Gastrointestinal 2 kg', categoria: 'Nutrición', precio: 132, unidades: 15 * factor, stock: 4 },
      { nombre: 'Shampoo Medicado Clorhexidina 250 ml', categoria: 'Grooming', precio: 58, unidades: 22 * factor, stock: 9 },
      { nombre: 'Simparica Trio 5-10 kg', categoria: 'Farmacia', precio: 95, unidades: 14 * factor, stock: 5 },
      { nombre: 'Arena Sanitaria Premium 10 kg', categoria: 'Pet Shop', precio: 42, unidades: 19 * factor, stock: 12 },
      { nombre: 'Collar Isabelino Talla L', categoria: 'Insumos', precio: 28, unidades: 4 * factor, stock: 15 },
      { nombre: 'Cepillo Deslanador Doble', categoria: 'Accesorios', precio: 35, unidades: 2 * factor, stock: 18 },
      { nombre: 'Suplemento Articular Condroitina', categoria: 'Farmacia', precio: 88, unidades: 2 * factor, stock: 11 },
      { nombre: 'Juguete Mordedor Caucho XS', categoria: 'Pet Shop', precio: 19, unidades: 1 * factor, stock: 24 }
    ].map(p => ({ ...p, ingresos: +(p.precio * p.unidades).toFixed(2) }));

    const topProductos = [...catalogo].sort((a, b) => b.ingresos - a.ingresos).slice(0, 5);
    const menorRotacion = [...catalogo].sort((a, b) => a.ingresos - b.ingresos).slice(0, 4);
    const totalIngresosProductos = catalogo.reduce((s, p) => s + p.ingresos, 0);

    const sugerencias = [
      {
        area: 'Personal Médico',
        producto: 'Anestésico Inhalatorio + Catéter 22G / 24G',
        detalle: 'Stock crítico para cirugías programadas de la próxima semana.'
      },
      {
        area: 'Personal Counter',
        producto: 'Bravecto & Simparica (todas las tallas)',
        detalle: 'Mayor rotación en mostrador; reposición prioritaria para no perder ventas.'
      },
      {
        area: 'Personal Grooming / Counter',
        producto: 'Shampoo Hipoalergénico Avena 1L',
        detalle: 'Alta demanda en baños dermatológicos medicados.'
      }
    ];

    return {
      totalCatalogo: catalogo.length,
      totalIngresosProductos: +totalIngresosProductos.toFixed(2),
      topProductos,
      menorRotacion,
      sugerencias
    };
  }

  // =========================================================================
  // 8. PERSONAL (MARCA ENTRADA/SALIDA, GANANCIA POR ÁREA E INFORMACIÓN)
  // =========================================================================
  get personalAnalytics() {
    const factor = this.periodoActivo === 'ANIO' ? 12 : (this.periodoActivo === 'MES' ? 1 : (this.periodoActivo === 'SEMANA' ? 0.25 : 0.05));
    const empleados = [
      {
        id: 1,
        nombre: 'Dr. Carlos Mendoza',
        dni: '44819203',
        cargo: 'Médico Veterinario Principal',
        area: 'Consultorio Médico',
        telefono: '987 412 309',
        telefonoEmergencia: '991 204 118 (Elena Mendoza)',
        correo: 'carlos.mendoza@aipets.pe',
        direccion: 'Av. La Marina 1420, Dpto 302',
        distrito: 'San Miguel',
        fechaIngreso: '15/03/2023',
        sueldoBase: 3800,
        metaPeriodo: +(11500 * factor).toFixed(2),
        gananciaGenerada: +(14280 * factor).toFixed(2),
        atenciones: Math.max(4, Math.round(148 * factor)),
        estado: 'En línea',
        ultimoLogin: 'Hoy 08:54 AM',
        horaSalida: 'En sesión activa',
        donde: 'Sede La Perla · Consultorio 01 (192.168.1.22)',
        tiempoActivo: '7h 42m'
      },
      {
        id: 2,
        nombre: 'Lucía Paredes',
        dni: '71204589',
        cargo: 'Ejecutiva de Counter y Caja',
        area: 'Recepción & Caja',
        telefono: '965 301 842',
        telefonoEmergencia: '954 881 002 (Rosa Paredes)',
        correo: 'lucia.paredes@aipets.pe',
        direccion: 'Jr. Bolívar 418',
        distrito: 'La Perla',
        fechaIngreso: '02/08/2023',
        sueldoBase: 1950,
        metaPeriodo: +(9000 * factor).toFixed(2),
        gananciaGenerada: +(10840 * factor).toFixed(2),
        atenciones: Math.max(5, Math.round(215 * factor)),
        estado: 'En línea',
        ultimoLogin: 'Hoy 08:48 AM',
        horaSalida: 'En sesión activa',
        donde: 'Sede La Perla · PC Counter-01 (192.168.1.14)',
        tiempoActivo: '7h 50m'
      },
      {
        id: 3,
        nombre: 'Carlos Ramos',
        dni: '47920134',
        cargo: 'Estilista Canino / Groomer',
        area: 'Grooming & Estética',
        telefono: '942 815 760',
        telefonoEmergencia: '988 120 445 (María Ramos)',
        correo: 'carlos.ramos@aipets.pe',
        direccion: 'Av. Venezuela 2890',
        distrito: 'Bellavista',
        fechaIngreso: '10/01/2024',
        sueldoBase: 2100,
        metaPeriodo: +(7500 * factor).toFixed(2),
        gananciaGenerada: +(8920 * factor).toFixed(2),
        atenciones: Math.max(3, Math.round(168 * factor)),
        estado: 'En línea',
        ultimoLogin: 'Hoy 09:02 AM',
        horaSalida: 'En sesión activa',
        donde: 'Sede La Perla · Sala Grooming (192.168.1.31)',
        tiempoActivo: '7h 30m'
      },
      {
        id: 4,
        nombre: 'Jorge Huamán',
        dni: '40581294',
        cargo: 'Conductor Pet Taxi',
        area: 'Movilidad & Traslados',
        telefono: '912 678 543',
        telefonoEmergencia: '975 332 109 (Ana Huamán)',
        correo: 'jorge.huaman@aipets.pe',
        direccion: 'Calle Los Alamos 195',
        distrito: 'Carmen de la Legua',
        fechaIngreso: '18/05/2024',
        sueldoBase: 1750,
        metaPeriodo: +(2200 * factor).toFixed(2),
        gananciaGenerada: +(2310 * factor).toFixed(2),
        atenciones: Math.max(2, Math.round(96 * factor)),
        estado: 'En ruta',
        ultimoLogin: 'Hoy 08:30 AM',
        horaSalida: 'En sesión activa',
        donde: 'App Móvil Chofer · GPS La Perla (190.237.48.112)',
        tiempoActivo: '8h 05m'
      },
      {
        id: 5,
        nombre: 'Jazmín Soledad',
        dni: '72910455',
        cargo: 'Asistente de Recepción y Ventas',
        area: 'Counter & Pet Shop',
        telefono: '955 219 408',
        telefonoEmergencia: '941 009 321 (Luis Soledad)',
        correo: 'jazmin.soledad@aipets.pe',
        direccion: 'Av. Santa Rosa 640',
        distrito: 'La Perla',
        fechaIngreso: '05/09/2024',
        sueldoBase: 1650,
        metaPeriodo: +(5500 * factor).toFixed(2),
        gananciaGenerada: +(4980 * factor).toFixed(2),
        atenciones: Math.max(2, Math.round(88 * factor)),
        estado: 'Turno cerrado',
        ultimoLogin: 'Ayer 09:00 AM',
        horaSalida: 'Ayer 06:08 PM',
        donde: 'Sede La Perla · PC Counter-02 (192.168.1.15)',
        tiempoActivo: '9h 08m'
      }
    ].map(emp => {
      const cumplimiento = emp.metaPeriodo > 0 ? Math.round((emp.gananciaGenerada / emp.metaPeriodo) * 100) : 0;
      const recomendacion =
        cumplimiento >= 120
          ? 'Aumento recomendado (+12%)'
          : cumplimiento >= 105
          ? 'Bono por meta (+S/ 250)'
          : 'Mantener / Seguimiento';
      return { ...emp, cumplimiento, recomendacion };
    });

    const activosAhora = empleados.filter(e => e.estado !== 'Turno cerrado').length;
    const candidatosAumento = empleados.filter(e => e.cumplimiento >= 105).length;
    const gananciaTotalEquipo = +empleados.reduce((s, e) => s + e.gananciaGenerada, 0).toFixed(2);
    const planillaTotal = +empleados.reduce((s, e) => s + e.sueldoBase, 0).toFixed(2);

    return {
      totalPersonal: empleados.length,
      activosAhora,
      candidatosAumento,
      gananciaTotalEquipo,
      planillaTotal,
      empleados
    };
  }

  // =========================================================================
  // 9. GROOMING (INGRESOS, EGRESOS INSUMOS, GANANCIA NETA Y SERVICIOS)
  // =========================================================================
  get groomingAnalytics() {
    const factor = this.periodoActivo === 'ANIO' ? 12 : (this.periodoActivo === 'MES' ? 1 : (this.periodoActivo === 'SEMANA' ? 0.25 : 0.04));
    const citas = (this.counterState.citas || []).filter(c => c.tipo === 'GROOMING' && c.estado !== 'CANCELADA');
    const ingresos = +((8920 + citas.length * 55) * factor).toFixed(2);
    const egresosInsumos = +(2150 * factor).toFixed(2);
    const gananciaNeta = +(ingresos - egresosInsumos).toFixed(2);
    const serviciosCant = Math.max(citas.length, Math.round(168 * factor));
    const ticketPromedio = serviciosCant > 0 ? +(ingresos / serviciosCant).toFixed(2) : 55;

    const desglose = [
      { nombre: 'Baños Medicados & Higiénicos', servicios: Math.round(serviciosCant * 0.52), ingresos: +(ingresos * 0.52).toFixed(2), pct: 52 },
      { nombre: 'Cortes de Raza & Estética', servicios: Math.round(serviciosCant * 0.33), ingresos: +(ingresos * 0.33).toFixed(2), pct: 33 },
      { nombre: 'Spa, Deslanado & Adicionales', servicios: Math.round(serviciosCant * 0.15), ingresos: +(ingresos * 0.15).toFixed(2), pct: 15 }
    ];

    return { ingresos, egresosInsumos, gananciaNeta, serviciosCant, ticketPromedio, desglose };
  }

  // =========================================================================
  // 10. MOVILIDAD (RECAUDACIÓN EN RUTA, POR COBRAR, GASTOS Y GANANCIA NETA)
  // =========================================================================
  get movilidadAnalytics() {
    const factor = this.periodoActivo === 'ANIO' ? 12 : (this.periodoActivo === 'MES' ? 1 : (this.periodoActivo === 'SEMANA' ? 0.25 : 0.04));
    const movs = (this.counterState.movimientosCaja || []).filter(
      m => m.tipo === 'INGRESO' && (m.usuario.toLowerCase().includes('chofer') || m.usuario.toLowerCase().includes('movilidad'))
    );
    const recaudoHoy = movs.reduce((s, m) => s + (m.monto || 0), 0);
    const ingresos = +((1840 + recaudoHoy) * factor).toFixed(2);
    const gastosRuta = +(480 * factor).toFixed(2);
    const gananciaNeta = +(ingresos - gastosRuta).toFixed(2);
    const porCobrar = (this.counterState.hojaRutaChofer || [])
      .filter(p => p.estado_pago === 'PENDIENTE_COBRO')
      .reduce((s, p) => s + (p.monto_cobro || 0), 0);
    const viajes = Math.max((this.counterState.hojaRutaChofer || []).length, Math.round(96 * factor));

    const desglose = [
      { nombre: 'Traslados Ida y Vuelta (Pet Taxi)', viajes: Math.round(viajes * 0.65), ingresos: +(ingresos * 0.65).toFixed(2), pct: 65 },
      { nombre: 'Recojos Programados', viajes: Math.round(viajes * 0.25), ingresos: +(ingresos * 0.25).toFixed(2), pct: 25 },
      { nombre: 'Entregas a Domicilio', viajes: Math.round(viajes * 0.10), ingresos: +(ingresos * 0.10).toFixed(2), pct: 10 }
    ];

    return { ingresos, gastosRuta, gananciaNeta, porCobrar, viajes, desglose };
  }

  // =========================================================================
  // 8. EXPORTACIÓN CSV REAL PARA CONTABILIDAD Y ADMINISTRACIÓN
  // =========================================================================
  exportarReporteActual(): void {
    let filas: (string | number)[][] = [];
    let nombreArchivo = `reporte_${this.areaActiva.toLowerCase()}_${this.periodoActivo.toLowerCase()}.csv`;

    if (this.areaActiva === 'DASHBOARD') {
      const d = this.dashboardGeneral;
      filas = [
        ['Reporte General Veterinaria', this.etiquetaPeriodo],
        ['Concepto', 'Valor'],
        ['Ingresos Totales (S/)', d.ingresos],
        ['Egresos / Costos (S/)', d.egresos],
        ['Ganancia Neta (S/)', d.neto],
        ['Margen Neto (%)', d.margen],
        ['Cuentas por Cobrar (S/)', d.porCobrar],
        ['Comprobantes Emitidos', d.totalOps]
      ];
    } else if (this.areaActiva === 'RECEPCION') {
      const r = this.recepcionAnalytics;
      filas = [
        ['Informe Recepción', this.etiquetaPeriodo],
        ['Canal', 'Ingresos (S/)', 'Participación (%)'],
        ...r.canales.map(c => [c.nombre, c.monto, c.pct]),
        ['Total Recepción', r.totalRecepcion, '100']
      ];
    } else if (this.areaActiva === 'CLIENTES') {
      filas = [
        ['Cliente', 'Teléfono', 'Consumo Total (S/)', 'Compras', 'Deuda Pendiente (S/)', 'Ticket Promedio (S/)'],
        ...this.clientesAnalytics.topConsumo.map(c => [c.nombre, c.telefono, c.totalConsumo, c.comprasCant, c.deuda, c.ticketPromedio])
      ];
    } else if (this.areaActiva === 'MASCOTAS') {
      filas = [
        ['Mascota', 'Especie', 'Raza', 'Tutor', 'Visitas', 'Gasto Insumos (S/)', 'Gasto Total (S/)'],
        ...this.mascotasAnalytics.masFrecuentes.map(m => [m.nombre, m.especie, m.raza, m.tutor, m.visitas, m.gastoInsumos, m.gastoTotal])
      ];
    } else if (this.areaActiva === 'CAJA') {
      filas = [
        ['Período', 'Ingresos (S/)', 'Egresos (S/)', 'Neto Contable (S/)', 'Por Cobrar (S/)', 'Efectivo (S/)', 'POS/Tarjeta (S/)', 'Yape/Digital (S/)'],
        ...this.cajaContableAdmin.comparativo.map(c => [c.titulo, c.ingresos, c.egresos, c.neto, c.porCobrar, c.efectivo, c.tarjeta, c.digital])
      ];
    } else if (this.areaActiva === 'SERVICIOS') {
      filas = [
        ['Servicio', 'Área', 'Precio (S/)', 'Atenciones', 'Ingresos Generados (S/)'],
        ...this.serviciosAnalytics.topIngresos.map(s => [s.nombre, s.area, s.precio, s.demanda, s.ingresos])
      ];
    } else if (this.areaActiva === 'PRODUCTOS') {
      filas = [
        ['Producto', 'Categoría', 'Precio (S/)', 'Unidades', 'Stock', 'Ingresos Generados (S/)'],
        ...this.productosAnalytics.topProductos.map(p => [p.nombre, p.categoria, p.precio, p.unidades, p.stock, p.ingresos])
      ];
    } else if (this.areaActiva === 'PERSONAL') {
      if (this.personalSubTab === 'ASISTENCIA') {
        filas = [
          ['Trabajador', 'Cargo', 'Último Login / Entrada', 'Salida', 'Ubicación / IP', 'Tiempo Activo', 'Estado'],
          ...this.personalAnalytics.empleados.map(e => [e.nombre, e.cargo, e.ultimoLogin, e.horaSalida, e.donde, e.tiempoActivo, e.estado])
        ];
      } else if (this.personalSubTab === 'GANANCIA') {
        filas = [
          ['Trabajador', 'Área', 'Sueldo Actual (S/)', 'Meta (S/)', 'Ganancia Generada (S/)', 'Cumplimiento (%)', 'Evaluación Sueldo'],
          ...this.personalAnalytics.empleados.map(e => [e.nombre, e.area, e.sueldoBase, e.metaPeriodo, e.gananciaGenerada, e.cumplimiento, e.recomendacion])
        ];
      } else {
        filas = [
          ['Trabajador', 'DNI', 'Cargo', 'Teléfono', 'Correo', 'Dirección', 'Distrito', 'Fecha Ingreso', 'Sueldo Base (S/)'],
          ...this.personalAnalytics.empleados.map(e => [e.nombre, e.dni, e.cargo, e.telefono, e.correo, e.direccion, e.distrito, e.fechaIngreso, e.sueldoBase])
        ];
      }
    } else if (this.areaActiva === 'GROOMING') {
      const g = this.groomingAnalytics;
      filas = [
        ['Categoría Grooming', 'Servicios', 'Ingresos (S/)', 'Participación (%)'],
        ...g.desglose.map(d => [d.nombre, d.servicios, d.ingresos, d.pct]),
        ['Total Grooming', g.serviciosCant, g.ingresos, '100']
      ];
    } else if (this.areaActiva === 'MOVILIDAD') {
      const m = this.movilidadAnalytics;
      filas = [
        ['Categoría Movilidad', 'Traslados', 'Ingresos (S/)', 'Participación (%)'],
        ...m.desglose.map(d => [d.nombre, d.viajes, d.ingresos, d.pct]),
        ['Total Movilidad', m.viajes, m.ingresos, '100']
      ];
    } else if (this.areaActiva === 'SUGERENCIAS') {
      filas = [
        ['Fecha', 'Área', 'Remitente', 'Categoría', 'Título', 'Detalle', 'Prioridad', 'Estado'],
        ...this.counterState.sugerenciasPersonal.map(s => [s.fecha, s.area, s.remitente, s.categoria, s.titulo, s.detalle, s.prioridad, s.estado])
      ];
    }

    const csv = '\uFEFF' + filas.map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', nombreArchivo);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    this.exportarMenuAbierto = false;
    this.mensajeExportacion = `Exportado: ${nombreArchivo}`;
    setTimeout(() => (this.mensajeExportacion = ''), 3500);
  }

  exportarReportePDF(): void {
    this.exportarMenuAbierto = false;
    window.print();
    this.mensajeExportacion = `Impresión / PDF listo (${this.areaActiva})`;
    setTimeout(() => (this.mensajeExportacion = ''), 3500);
  }

  extractIp(donde: string): string {
    const match = (donde || '').match(/\d{1,3}(?:\.\d{1,3}){3}/);
    return match ? match[0] : (donde || '—');
  }

  formatearMoneda(monto: number): string {
    return `S/ ${(Number(monto) || 0).toFixed(2)}`;
  }

  toggleAdminFilaMenu(key: string, event: Event): void {
    event.stopPropagation();
    this.adminMenuFilaKey = this.adminMenuFilaKey === key ? null : key;
  }

  verRegistroAdmin(titulo: string, detalles: Array<{ label: string; value: string }>, event?: Event): void {
    if (event) event.stopPropagation();
    this.adminMenuFilaKey = null;
    this.adminDetalleModal = { titulo, detalles };
  }

  verHistorialAdmin(tipo: string, nombre: string, extra?: string, event?: Event): void {
    if (event) event.stopPropagation();
    this.adminMenuFilaKey = null;
    const base: Record<string, Array<{ fecha: string; accion: string; detalle: string }>> = {
      PERSONAL: [
        { fecha: 'Hoy 08:50 AM', accion: 'Inicio de sesión', detalle: `IP registrada: ${extra || '192.168.1.14'}` },
        { fecha: 'Ayer 06:10 PM', accion: 'Cierre de turno', detalle: 'Jornada completada sin incidencias' },
        { fecha: 'Ayer 08:55 AM', accion: 'Inicio de sesión', detalle: `IP registrada: ${extra || '192.168.1.14'}` },
      ],
      CLIENTES: [
        { fecha: 'Hoy 10:15 AM', accion: 'Atención registrada', detalle: `Comprobante emitido por ${extra || 'servicios'}` },
        { fecha: 'Hace 4 días', accion: 'Visita a clínica', detalle: 'Consulta general y farmacia' },
        { fecha: 'Hace 12 días', accion: 'Compra en Pet Shop', detalle: 'Alimento y antiparasitario' },
      ],
      MASCOTAS: [
        { fecha: 'Hoy 09:40 AM', accion: 'Atención en curso', detalle: extra || 'Control clínico / estética' },
        { fecha: 'Hace 15 días', accion: 'Control preventivo', detalle: 'Vacunación y desparasitación al día' },
        { fecha: 'Hace 1 mes', accion: 'Baño medicado', detalle: 'Sin observaciones adversas' },
      ],
    };
    const eventos = base[tipo] || [
      { fecha: 'Hoy', accion: 'Registro actualizado', detalle: extra || nombre },
      { fecha: 'Ayer', accion: 'Movimiento validado', detalle: 'Control administrativo' },
    ];
    this.adminHistorialModal = { titulo: `Historial · ${nombre}`, eventos };
  }

  descargarRegistroAdmin(nombreBase: string, detalles: Array<{ label: string; value: string }>, event?: Event): void {
    if (event) event.stopPropagation();
    this.adminMenuFilaKey = null;
    const headers = detalles.map((d) => `"${d.label.replace(/"/g, '""')}"`).join(',');
    const values = detalles.map((d) => `"${String(d.value ?? '').replace(/"/g, '""')}"`).join(',');
    const csv = `${headers}\n${values}\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${nombreBase.toLowerCase().replace(/[^a-z0-9_-]+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.mensajeExportacion = `Descargado: ${nombreBase}`;
    setTimeout(() => (this.mensajeExportacion = ''), 3000);
  }

  eliminarRegistroAdmin(key: string, event?: Event): void {
    if (event) event.stopPropagation();
    this.adminMenuFilaKey = null;
    this.eliminadosKeys.add(key);
    this.mensajeExportacion = 'Registro eliminado de la vista';
    setTimeout(() => (this.mensajeExportacion = ''), 3000);
  }

  get nombreMesAnioAdmin(): string {
    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    return `${meses[this.mesMiniAdmin.getMonth()]} ${this.mesMiniAdmin.getFullYear()}`;
  }

  get diasMiniCalendarioAdmin(): Array<{ dia: number; fechaISO: string; enMes: boolean; esHoy: boolean }> {
    const y = this.mesMiniAdmin.getFullYear();
    const m = this.mesMiniAdmin.getMonth();
    const primerDia = new Date(y, m, 1);
    const ultimoDia = new Date(y, m + 1, 0);
    const offset = (primerDia.getDay() + 6) % 7;
    const res: Array<{ dia: number; fechaISO: string; enMes: boolean; esHoy: boolean }> = [];
    for (let i = offset - 1; i >= 0; i--) {
      const d = new Date(y, m, -i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      res.push({ dia: d.getDate(), fechaISO: iso, enMes: false, esHoy: iso === this.hoyISOAdmin });
    }
    for (let d = 1; d <= ultimoDia.getDate(); d++) {
      const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      res.push({ dia: d, fechaISO: iso, enMes: true, esHoy: iso === this.hoyISOAdmin });
    }
    while (res.length % 7 !== 0) {
      const idx = res.length - offset - ultimoDia.getDate() + 1;
      const d = new Date(y, m + 1, idx);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      res.push({ dia: d.getDate(), fechaISO: iso, enMes: false, esHoy: iso === this.hoyISOAdmin });
    }
    return res;
  }

  cambiarMesMiniAdmin(delta: number): void {
    this.mesMiniAdmin = new Date(this.mesMiniAdmin.getFullYear(), this.mesMiniAdmin.getMonth() + delta, 1);
  }

  seleccionarDiaMiniAdmin(fechaISO: string): void {
    this.adminCalFechaFiltro = this.adminCalFechaFiltro === fechaISO ? '' : fechaISO;
  }

  limpiarFiltrosCalAdmin(): void {
    this.adminCalFechaFiltro = '';
    this.adminCalFiltroEstado = 'Todos';
  }

  get registrosOperativosArea(): Array<{
    id: string;
    fecha: string;
    hora: string;
    titulo: string;
    cliente: string;
    responsable: string;
    estado: string;
    monto: number;
  }> {
    const q = this.adminSearchQuery.trim().toLowerCase();
    const baseRecepcion = [
      { id: 'rec-1', fecha: this.hoyISOAdmin, hora: '08:40', titulo: 'Consulta Clínica · Max', cliente: 'Monica Mejia', responsable: 'Dr. Ricardo Mendoza', estado: 'Completado', monto: 120 },
      { id: 'rec-2', fecha: this.hoyISOAdmin, hora: '09:30', titulo: 'Vacunación Séxtuple · Luna', cliente: 'Milagros Zapata', responsable: 'Dra. Carla Paredes', estado: 'Completado', monto: 95 },
      { id: 'rec-3', fecha: this.hoyISOAdmin, hora: '10:15', titulo: 'Ecografía Abdominal · Rocky', cliente: 'Nelson Vilela', responsable: 'Dr. Ricardo Mendoza', estado: 'En Proceso', monto: 180 },
      { id: 'rec-4', fecha: this.hoyISOAdmin, hora: '11:20', titulo: 'Control Post-Op · Kiara', cliente: 'Tania Agustini', responsable: 'Dra. Carla Paredes', estado: 'Programado', monto: 85 },
    ];
    const baseGrooming = [
      { id: 'gro-1', fecha: this.hoyISOAdmin, hora: '09:00', titulo: 'Baño Medicado · Toby', cliente: 'Liliana Humala', responsable: 'Estilista Valeria', estado: 'Completado', monto: 75 },
      { id: 'gro-2', fecha: this.hoyISOAdmin, hora: '10:30', titulo: 'Corte de Raza · Pelusa', cliente: 'Monica Mejia', responsable: 'Estilista Valeria', estado: 'En Proceso', monto: 90 },
      { id: 'gro-3', fecha: this.hoyISOAdmin, hora: '12:00', titulo: 'Spa & Deslanado · Zeus', cliente: 'Carlos Ramos', responsable: 'Estilista Diego', estado: 'Programado', monto: 110 },
    ];
    const baseMovilidad = [
      { id: 'mov-1', fecha: this.hoyISOAdmin, hora: '08:15', titulo: 'Recojo Domicilio · San Miguel', cliente: 'Milagros Zapata', responsable: 'Chofer Luis Torres', estado: 'Completado', monto: 35 },
      { id: 'mov-2', fecha: this.hoyISOAdmin, hora: '10:45', titulo: 'Traslado Retorno · La Perla', cliente: 'Nelson Vilela', responsable: 'Chofer Luis Torres', estado: 'En Proceso', monto: 30 },
      { id: 'mov-3', fecha: this.hoyISOAdmin, hora: '13:30', titulo: 'Recojo Programado · Bellavista', cliente: 'Tania Agustini', responsable: 'Chofer Marco Diaz', estado: 'Programado', monto: 40 },
    ];
    const lista =
      this.areaActiva === 'GROOMING'
        ? baseGrooming
        : this.areaActiva === 'MOVILIDAD'
        ? baseMovilidad
        : baseRecepcion;

    return lista.filter((item) => {
      if (this.eliminadosKeys.has(item.id)) return false;
      if (this.adminCalFechaFiltro && item.fecha !== this.adminCalFechaFiltro) return false;
      if (this.adminCalFiltroEstado !== 'Todos' && item.estado !== this.adminCalFiltroEstado) return false;
      if (q) {
        const txt = `${item.titulo} ${item.cliente} ${item.responsable} ${item.estado}`.toLowerCase();
        if (!txt.includes(q)) return false;
      }
      return true;
    });
  }
}
