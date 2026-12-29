import { Component, Input, Output, EventEmitter, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { SupabaseProductsService } from '../../../../services/supabase/supabase-products.service';
import { ServiciosAdminService } from '../../../../services/servicios/servicios-admin.service';
import { ClienteTutor, MascotaRegistro } from '../../../../models/counter-panel.models';
import { Producto } from '../../../../models/producto.model';
import { ServicioVeterinario } from '../../../../models/servicio.model';

@Component({
  selector: 'app-panel-mascota-detalle',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-mascota-detalle.html'
})
export class PanelMascotaDetalleComponent implements OnInit {
  @Input() mascota!: MascotaRegistro;
  @Input() cliente?: ClienteTutor;
  @Input() backLabel = 'Volver';
  @Input() initialTab: 'informacion' | 'historia' | 'calendario' | 'galeria' | 'compras' | 'peluqueria' | 'auditoria' = 'informacion';
  @Input() modoMedico = false;
  @Input() modoGrooming = false;

  @Output() onVolver = new EventEmitter<void>();
  @Output() onVolverCitasHoy = new EventEmitter<void>();
  @Output() onNotificar = new EventEmitter<string>();

  mascotaTab: 'informacion' | 'historia' | 'calendario' | 'galeria' | 'compras' | 'peluqueria' | 'auditoria' = 'informacion';
  subTabMascotaInfo: 'generales' | 'configuracion' = 'generales';

  showNuevoHistoriaDropdown = false;
  showMasMascotaDropdown = false;
  mostrarInputNotaMascota = false;
  notaMascotaTexto = '';

  filtroTipoHistoria = 'todos';
  showFiltrosHistoria = false;
  vistaCalendario: 'mes' | 'semana' | 'dia' | 'lista' = 'mes';
  busquedaComprasMascota = '';
  showMenuComprobanteMascota: number | null = null;
  comprobanteSeleccionadoVer: any = null;
  compraAEliminar: any = null;
  motivoEliminacionCompra = '';
  motivosPredefinidosEliminacion = [
    'Error de registro',
    'Anulación de comprobante',
    'Devolución / Nota de crédito',
    'Registro duplicado'
  ];

  tiposEntradaClinica = [
    'Consulta', 'Control', 'Cirugía', 'Vacuna', 'Antiparasitario',
    'Antipulgas', 'Hospitalización', 'Triaje', 'Odontología',
    'Defunción', 'Dermatología', 'Orden de exámenes', 'Oftalmología'
  ];

  historialClinicoMascota: Array<{
    id: number;
    tipo: string;
    fecha: string;
    motivo: string;
    anamnesis: string;
    examenClinico: string;
    veterinario: string;
    diagnosticos?: string[];
    examenes?: { concepto: string; especificaciones?: string; precio: number }[];
    tratamientos?: { concepto: string; cantidad: number; precio: number }[];
    recetas?: { medicamento: string; indicacion: string }[];
    insumos?: { concepto: string; cantidad: number; precio: number }[];
    comentarios?: string;
    triaje?: {
      peso?: number | null;
      temperatura?: number | null;
      fc?: number | null;
      fr?: number | null;
      condicion?: string;
    };
  }> = [];

  editandoHistoriaId: number | null = null;
  private stateSyncSub?: any;

  diasMesNoviembre = Array.from({ length: 30 }, (_, i) => i + 1);

  comprasMascota = [
    {
      id: 1,
      fecha: '27-08-2026 07:42 PM',
      comprobante: 'FACTURA ELECTRONICA FV01 - 0000127',
      concepto: 'TRATAMIENTO 40 - 50KG',
      precio: 75.00,
      cantidad: 1,
      total: 75.00,
      estado: 'Pagado'
    },
    {
      id: 2,
      fecha: '27-08-2026 07:42 PM',
      comprobante: 'FACTURA ELECTRONICA FV01 - 0000127',
      concepto: 'CONSULTA MÉDICA',
      precio: 40.00,
      cantidad: 1,
      total: 40.00,
      estado: 'Pagado'
    },
    {
      id: 3,
      fecha: '21-02-2025 05:47 PM',
      comprobante: 'FACTURA ELECTRONICA FV01 - 0000057',
      concepto: 'UROCULTIVO COMPLETO BIO....',
      precio: 75.00,
      cantidad: 1,
      total: 75.00,
      estado: 'Pagado'
    },
    {
      id: 4,
      fecha: '21-02-2025 05:47 PM',
      comprobante: 'FACTURA ELECTRONICA FV01 - 0000057',
      concepto: 'Cistocentesis',
      precio: 20.00,
      cantidad: 1,
      total: 20.00,
      estado: 'Pagado'
    },
    {
      id: 5,
      fecha: '21-02-2025 05:47 PM',
      comprobante: 'FACTURA ELECTRONICA FV01 - 0000057',
      concepto: 'INYECTABLE TRAMADOL',
      precio: 15.00,
      cantidad: 1,
      total: 15.00,
      estado: 'Pagado'
    }
  ];

  ordenesPeluqueria: {
    id: number;
    id_orden: string;
    fecha: string;
    horaIngreso: string;
    horaSalida: string;
    servicio: string;
    groomer: string;
    estado: string;
    indicaciones: string;
    adicionales: string;
    observaciones: string;
  }[] = [
    {
      id: 1,
      id_orden: '1042',
      fecha: '10-09-2026 03:30 PM',
      horaIngreso: '03:30 PM',
      horaSalida: '04:45 PM',
      servicio: 'Baño medicado y corte higiénico',
      groomer: 'Carlos Méndez',
      estado: 'Completado',
      indicaciones: 'Secado tibio, cuidar zona de orejas.',
      adicionales: 'Corte de uñas y limaje (S/ 10.00)',
      observaciones: 'Piel hidratada, sin pulgas ni garrapatas. Corte de uñas completado.'
    }
  ];

  menuOrdenPeluqueriaId: number | null = null;
  ordenPeluqueriaModal: any = null;
  ordenPeluqueriaEditBuffer: any = null;
  ordenPeluqueriaModoEdicion = false;
  ordenPeluqueriaEsNueva = false;
  ordenPeluqueriaAEliminar: any = null;

  auditoriaMascota: {
    fecha: string;
    modulo: string;
    accion: string;
    valorAnterior: string;
    responsable: string;
    motivo?: string;
  }[] = [
    {
      fecha: '15-03-2022 11:21 AM',
      modulo: 'Mascotas',
      accion: 'Creación',
      valorAnterior: '-',
      responsable: 'aime leonor torres gonzales'
    }
  ];

  serviciosCatalogo: ServicioVeterinario[] = [];
  productosCatalogo: Producto[] = [];

  constructor(
    public counterState: CounterStateService,
    private productsService: SupabaseProductsService,
    private serviciosAdminService: ServiciosAdminService
  ) {}

  ngOnInit(): void {
    this.mascotaTab = this.modoGrooming ? 'peluqueria' : (this.initialTab || 'informacion');
    if (this.mascota) {
      const petName = this.mascota.nombre.toLowerCase();

      // Sincronizar archivos canalizados desde Laboratorio -> Galería de la mascota
      const galeriaExtra = this.counterState.galeriaMascotas.filter(
        g => g.paciente.toLowerCase() === petName
      );
      if (galeriaExtra.length > 0) {
        const idsGal = new Set(this.galeriaArchivos.map(a => a.id));
        const nuevosGal = galeriaExtra
          .filter(g => !idsGal.has(g.id))
          .map(g => ({
            id: g.id,
            nombre: g.nombre,
            tipoArchivo: g.tipoArchivo,
            area: g.area,
            fecha: g.fecha,
            tamano: g.tamano,
            descripcion: g.descripcion,
            previewUrl: g.previewUrl
          }));
        this.galeriaArchivos = [...nuevosGal, ...this.galeriaArchivos];
      }

      // Hidratar Historia Clínica real desde Supabase (atencion_medica)
      this.cargarHistorialDesdeSupabase();
      this.stateSyncSub = this.counterState.stateUpdated$.subscribe(() => {
        this.cargarHistorialDesdeSupabase();
      });

      // Sincronizar resultados canalizados desde Laboratorio -> Historia Clínica de la mascota
      const hcExtra = this.counterState.historialClinicoExtra.filter(
        h => h.paciente.toLowerCase() === petName
      );
      if (hcExtra.length > 0) {
        const idsHc = new Set(this.historialClinicoMascota.map(h => h.id));
        const nuevosHc = hcExtra
          .filter(h => !idsHc.has(h.id))
          .map(h => ({
            id: h.id,
            tipo: h.tipo,
            fecha: h.fecha,
            motivo: h.motivo,
            anamnesis: h.anamnesis,
            examenClinico: h.examenClinico,
            veterinario: h.veterinario,
            triaje: h.triaje
          }));
        this.historialClinicoMascota = [...nuevosHc, ...this.historialClinicoMascota];
      }

      const fichasPet = this.counterState.fichasGrooming.filter(
        f => f.paciente.toLowerCase() === petName
      );
      if (fichasPet.length > 0) {
        const existentes = new Set(this.ordenesPeluqueria.map(o => o.id));
        const extraOrdenes: typeof this.ordenesPeluqueria = [];

        for (const f of fichasPet) {
          if (!existentes.has(f.id_ficha)) {
            const cuenta = this.counterState.cuentasActivas.find(
              c => c.paciente.toLowerCase() === f.paciente.toLowerCase()
            );
            const adics = (cuenta?.detalles || [])
              .filter(d => d.item.includes('[Adicional'))
              .map(d => d.item.replace(/\[Adicional[^\]]*\]\s*/i, ''));

            // Combinar observaciones de historialMedico + incidenciasGrooming del área de estética
            const obsHistorial = (f.historialMedico || []).map(h => `[${h.tipo}] ${h.descripcion}`);
            const obsIncidencias = this.counterState.incidenciasGrooming
              .filter(inc => inc.id_ficha === f.id_ficha || inc.paciente.toLowerCase() === f.paciente.toLowerCase())
              .map(inc => inc.descripcion);
            const todasObs = Array.from(new Set([...obsIncidencias, ...obsHistorial]));

            extraOrdenes.push({
              id: f.id_ficha,
              id_orden: String(f.id_cita || f.id_ficha),
              fecha: `${(f as any).fecha || '12-11-2026'} ${f.horaLlegada || ''}`.trim(),
              horaIngreso: f.horaLlegada || '—',
              horaSalida: f.hora_fin || '—',
              servicio: f.especificacion_corte,
              groomer: f.groomerNombre || 'Carlos Ramos',
              estado: f.estado === 'LISTO_ENTREGA' ? 'Listo' : f.estado === 'EN_PROCESO' ? 'En tina' : f.estado === 'ENTREGADO' ? 'Entregado' : 'En canil',
              indicaciones: f.indicaciones_recepcion || 'Sin indicaciones registradas.',
              adicionales: adics.length > 0 ? adics.join(', ') : 'Ninguno',
              observaciones: todasObs.length > 0 ? todasObs.join(' · ') : 'Sin observaciones registradas.'
            });
          }

          // También cargar su historial de grooming previo en estética
          for (const hg of f.historialGrooming || []) {
            const histId = 10000 + hg.id;
            if (!existentes.has(histId)) {
              extraOrdenes.push({
                id: histId,
                id_orden: String(hg.id),
                fecha: hg.fecha,
                horaIngreso: '—',
                horaSalida: '—',
                servicio: hg.servicio,
                groomer: hg.groomer,
                estado: 'Completado',
                indicaciones: hg.especificacion || 'Sin especificaciones',
                adicionales: 'Ninguno',
                observaciones: hg.notas || 'Sin observaciones registradas.'
              });
            }
          }
        }

        this.ordenesPeluqueria = [...extraOrdenes, ...this.ordenesPeluqueria];
      }
    }
    if (this.mascota && !this.mascota.ultimoTriaje) {
      this.mascota.ultimoTriaje = {
        fecha: '12-11-2026',
        peso: this.mascota.pesoKg || 32.1,
        pesoAnterior: (this.mascota.pesoKg || 32.1) + 0.1,
        variacion: '-0.1 kg',
        temperatura: 38.5,
        frecuenciaCardiaca: 110,
        frecuenciaRespiratoria: 24,
        condicionCorporal: 'Óptima (3/5)',
        observacion: 'Paciente en buen estado nutricional y anímico.'
      };
    }

    // Cargar productos (medicamentos, insumos) desde SupabaseProductsService
    this.productsService.getProductsStream().subscribe((prods: any) => {
      if (prods && prods.length > 0) {
        this.productosCatalogo = prods;
      }
    });

    // Cargar servicios (exámenes, consultas, cirugías) desde ServiciosAdminService
    this.serviciosAdminService.servicios$.subscribe(servs => {
      if (servs && servs.length > 0) {
        this.serviciosCatalogo = servs;
      }
    });
    this.serviciosAdminService.cargarServicios().then(servs => {
      if (servs && servs.length > 0) {
        this.serviciosCatalogo = servs;
      }
    });

    if (
      this.modoMedico &&
      this.mascota?.nombre &&
      this.counterState.medicoMotivoActivo &&
      this.counterState.medicoMotivoActivo.paciente.trim().toLowerCase() === this.mascota.nombre.trim().toLowerCase()
    ) {
      this.mascotaTab = 'historia';
      this.abrirRegistroConsulta(this.counterState.medicoMotivoActivo.servicios[0] || 'Consulta');
      this.counterState.medicoMotivoActivo = null;
    }
  }

  get nombreTutor(): string {
    if (this.cliente) {
      return `${this.cliente.nombres} ${this.cliente.apellidos}`;
    }
    return this.mascota?.tutorNombre || 'Sin tutor';
  }

  get telefonoTutor(): string {
    if (this.cliente?.telefono) return this.cliente.telefono;
    return this.mascota?.tutorTelefono || '';
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.showMasMascotaDropdown = false;
    this.showNuevoHistoriaDropdown = false;
    this.showMenuComprobanteMascota = null;
    this.showMotivoAtencionDropdown = false;
    this.showDiagnosticosDropdown = false;
    this.showTratamientoDropdown = false;
    this.showRecetaDropdown = false;
    this.showInsumoDropdown = false;
    this.showMenuReceta = false;
    this.showExamenesDropdown = false;
    this.showMenuGaleriaId = null;
    this.menuOrdenPeluqueriaId = null;
  }

  toggleMenuOrdenPeluqueria(id: number, e: Event): void {
    e.stopPropagation();
    this.menuOrdenPeluqueriaId = this.menuOrdenPeluqueriaId === id ? null : id;
  }

  nuevaOrdenPeluqueria(): void {
    this.menuOrdenPeluqueriaId = null;
    const now = new Date();
    const hora = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const nueva = {
      id: Date.now(),
      id_orden: String(Math.floor(1000 + Math.random() * 8999)),
      fecha: `12-11-2026 ${hora}`,
      horaIngreso: hora,
      horaSalida: '—',
      servicio: '',
      groomer: 'Carlos Ramos',
      estado: 'Completado',
      indicaciones: '',
      adicionales: 'Ninguno',
      observaciones: ''
    };
    this.ordenPeluqueriaModal = nueva;
    this.ordenPeluqueriaEditBuffer = { ...nueva };
    this.ordenPeluqueriaModoEdicion = true;
    this.ordenPeluqueriaEsNueva = true;
  }

  verOrdenPeluqueria(o: any): void {
    this.menuOrdenPeluqueriaId = null;
    this.ordenPeluqueriaModal = o;
    this.ordenPeluqueriaEditBuffer = { ...o };
    this.ordenPeluqueriaModoEdicion = false;
    this.ordenPeluqueriaEsNueva = false;
  }

  editarOrdenPeluqueria(o: any): void {
    this.menuOrdenPeluqueriaId = null;
    this.ordenPeluqueriaModal = o;
    this.ordenPeluqueriaEditBuffer = { ...o };
    this.ordenPeluqueriaModoEdicion = true;
    this.ordenPeluqueriaEsNueva = false;
  }

  guardarEdicionOrdenPeluqueria(): void {
    if (!this.ordenPeluqueriaModal || !this.ordenPeluqueriaEditBuffer) return;
    if (!this.ordenPeluqueriaEditBuffer.servicio?.trim()) {
      this.onNotificar.emit('Ingresa el servicio realizado.');
      return;
    }
    if (this.ordenPeluqueriaEsNueva) {
      this.ordenesPeluqueria.unshift({ ...this.ordenPeluqueriaEditBuffer });
      this.onNotificar.emit('Nueva orden de peluquería registrada.');
    } else {
      Object.assign(this.ordenPeluqueriaModal, this.ordenPeluqueriaEditBuffer);
      this.onNotificar.emit('Orden de peluquería actualizada correctamente.');
    }
    this.ordenPeluqueriaModal = null;
    this.ordenPeluqueriaEditBuffer = null;
    this.ordenPeluqueriaModoEdicion = false;
    this.ordenPeluqueriaEsNueva = false;
  }

  confirmarEliminarOrdenPeluqueria(o: any): void {
    this.menuOrdenPeluqueriaId = null;
    this.ordenPeluqueriaAEliminar = o;
  }

  eliminarOrdenPeluqueria(): void {
    if (!this.ordenPeluqueriaAEliminar) return;
    this.ordenesPeluqueria = this.ordenesPeluqueria.filter(x => x.id !== this.ordenPeluqueriaAEliminar.id);
    this.ordenPeluqueriaAEliminar = null;
    this.onNotificar.emit('Registro de peluquería eliminado.');
  }

  // Galería de Archivos (estilo Google Drive + Tabla)
  galeriaArchivos: {
    id: number;
    nombre: string;
    tipoArchivo: 'Imagen' | 'PDF' | 'Radiografía' | 'Ecografía' | 'Documento' | 'Video' | string;
    area: 'Consulta Médica' | 'Laboratorio' | 'Imagenología' | 'Cirugía' | 'Grooming' | string;
    fecha: string;
    tamano: string;
    descripcion: string;
    previewUrl?: string;
    dataUrl?: string;
  }[] = [
    {
      id: 1,
      nombre: 'ecografia_abdominal_control.pdf',
      tipoArchivo: 'Ecografía',
      area: 'Imagenología',
      fecha: '12-11-2026',
      tamano: '1.4 MB',
      descripcion: 'Estudio ecográfico abdominal de control.'
    }
  ];

  showMenuGaleriaId: number | null = null;
  showModalGaleriaArchivo = false;
  editandoArchivoGaleria = false;
  showModalVerArchivo = false;
  archivoGaleriaSeleccionado: any = null;

  galeriaForm = {
    id: 0,
    nombre: '',
    tipoArchivo: 'Imagen',
    area: 'Consulta Médica',
    tamano: '0 KB',
    descripcion: '',
    previewUrl: '',
    dataUrl: ''
  };

  abrirModalNuevoArchivoGaleria(): void {
    this.editandoArchivoGaleria = false;
    this.galeriaForm = {
      id: 0,
      nombre: '',
      tipoArchivo: 'Imagen',
      area: 'Consulta Médica',
      tamano: '0 KB',
      descripcion: '',
      previewUrl: '',
      dataUrl: ''
    };
    this.showModalGaleriaArchivo = true;
  }

  onSeleccionarArchivoGaleria(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      this.galeriaForm.nombre = file.name;
      this.galeriaForm.tamano = file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
      this.galeriaForm.previewUrl = '';
      this.galeriaForm.dataUrl = '';
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        this.galeriaForm.dataUrl = result;
        if (file.type.startsWith('image/')) {
          this.galeriaForm.previewUrl = result;
        }
      };
      reader.readAsDataURL(file);

      if (file.type.includes('pdf')) {
        this.galeriaForm.tipoArchivo = 'PDF';
      } else if (file.type.startsWith('image/')) {
        this.galeriaForm.tipoArchivo = 'Imagen';
      } else if (file.type.startsWith('video/')) {
        this.galeriaForm.tipoArchivo = 'Video';
      } else {
        this.galeriaForm.tipoArchivo = 'Documento';
      }
      input.value = '';
    }
  }

  guardarArchivoGaleria(): void {
    if (!this.galeriaForm.nombre.trim()) {
      this.onNotificar.emit('Selecciona o ingresa el nombre del archivo');
      return;
    }
    if (this.editandoArchivoGaleria) {
      const idx = this.galeriaArchivos.findIndex(a => a.id === this.galeriaForm.id);
      if (idx !== -1) {
        this.galeriaArchivos[idx] = {
          ...this.galeriaArchivos[idx],
          nombre: this.galeriaForm.nombre.trim(),
          tipoArchivo: this.galeriaForm.tipoArchivo,
          area: this.galeriaForm.area,
          descripcion: this.galeriaForm.descripcion,
          previewUrl: this.galeriaForm.previewUrl || this.galeriaArchivos[idx].previewUrl,
          dataUrl: this.galeriaForm.dataUrl || this.galeriaArchivos[idx].dataUrl
        };
      }
      this.onNotificar.emit('Archivo actualizado en la galería');
    } else {
      this.galeriaArchivos.unshift({
        id: Date.now(),
        nombre: this.galeriaForm.nombre.trim(),
        tipoArchivo: this.galeriaForm.tipoArchivo,
        area: this.galeriaForm.area,
        fecha: '12-11-2026',
        tamano: this.galeriaForm.tamano || '240 KB',
        descripcion: this.galeriaForm.descripcion,
        previewUrl: this.galeriaForm.previewUrl || undefined,
        dataUrl: this.galeriaForm.dataUrl || undefined
      });
      this.onNotificar.emit('Archivo subido a la galería de ' + this.mascota.nombre);
    }
    this.showModalGaleriaArchivo = false;
  }

  verArchivoGaleria(item: any): void {
    this.showMenuGaleriaId = null;
    this.archivoGaleriaSeleccionado = item;
    this.showModalVerArchivo = true;
  }

  editarArchivoGaleria(item: any): void {
    this.showMenuGaleriaId = null;
    this.editandoArchivoGaleria = true;
    this.galeriaForm = {
      id: item.id,
      nombre: item.nombre,
      tipoArchivo: item.tipoArchivo,
      area: item.area,
      tamano: item.tamano,
      descripcion: item.descripcion || '',
      previewUrl: item.previewUrl || '',
      dataUrl: item.dataUrl || ''
    };
    this.showModalGaleriaArchivo = true;
  }

  descargarArchivoGaleria(item: any): void {
    this.showMenuGaleriaId = null;
    if (!item) return;
    const link = document.createElement('a');
    if (item.dataUrl || item.previewUrl) {
      link.href = item.dataUrl || item.previewUrl;
    } else {
      const contenido = `Archivo: ${item.nombre}\nTipo: ${item.tipoArchivo}\nÁrea: ${item.area}\nFecha: ${item.fecha}\nTamaño: ${item.tamano}\nDescripción: ${item.descripcion || '-'}\n`;
      const blob = new Blob([contenido], { type: 'application/octet-stream' });
      link.href = URL.createObjectURL(blob);
    }
    link.download = item.nombre || 'archivo';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    this.onNotificar.emit(`Descargando "${item.nombre}"`);
  }

  verComprobanteMascota(c: any): void {
    this.showMenuComprobanteMascota = null;
    this.comprobanteSeleccionadoVer = c;
  }

  abrirModalEliminarCompra(c: any): void {
    this.showMenuComprobanteMascota = null;
    this.compraAEliminar = c;
    this.motivoEliminacionCompra = '';
  }

  cerrarModalEliminarCompra(): void {
    this.compraAEliminar = null;
    this.motivoEliminacionCompra = '';
  }

  confirmarEliminarCompra(): void {
    const motivo = this.motivoEliminacionCompra.trim();
    if (!this.compraAEliminar || !motivo) {
      this.onNotificar.emit('Ingresa el motivo de eliminación para registrar en auditoría');
      return;
    }
    const c = this.compraAEliminar;
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    let hours = now.getHours();
    const mins = String(now.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    const fechaAuditoria = `${dd}-${mm}-${yyyy} ${String(hours).padStart(2, '0')}:${mins} ${ampm}`;

    this.comprasMascota = this.comprasMascota.filter(item => item.id !== c.id);
    this.auditoriaMascota.unshift({
      fecha: fechaAuditoria,
      modulo: 'Historial de Compras',
      accion: `Eliminación (${c.comprobante} - ${c.concepto})`,
      valorAnterior: `S/ ${Number(c.total).toFixed(2)}`,
      motivo,
      responsable: 'Administrador'
    });

    this.compraAEliminar = null;
    this.motivoEliminacionCompra = '';
    this.onNotificar.emit('Compra eliminada y registrada en Auditoría de Administrador');
  }

  eliminarArchivoGaleria(item: any): void {
    this.showMenuGaleriaId = null;
    this.galeriaArchivos = this.galeriaArchivos.filter(a => a.id !== item.id);
    this.onNotificar.emit(`Archivo "${item.nombre}" eliminado de la galería`);
  }

  // Edición de Información de Mascota (Datos generales & Configuración)
  editandoDatosGenerales = false;
  mascotaEditForm: Partial<MascotaRegistro> = {};
  razasDisponibles = [
    'CRUZADO / MESTIZO', 'SHIH-POO', 'SHIH TZU', 'PASTOR ALEMÁN', 'GOLDEN RETRIEVER',
    'LABRADOR RETRIEVER', 'POODLE / CANICHE', 'FRENCH POODLE', 'BULLDOG FRANCÉS',
    'YORKSHIRE TERRIER', 'CHIHUAHUA', 'SCHNAUZER', 'BEAGLE', 'PUG', 'SIAMÉS', 'PERSA', 'EUROPEO COMÚN'
  ];

  activarEdicionDatosGenerales(): void {
    this.mascotaEditForm = { ...this.mascota };
    this.editandoDatosGenerales = true;
  }

  cancelarEdicionDatosGenerales(): void {
    this.editandoDatosGenerales = false;
  }

  guardarEdicionDatosGenerales(): void {
    Object.assign(this.mascota, this.mascotaEditForm);
    this.counterState.syncActualizarMascota(this.mascota);
    this.editandoDatosGenerales = false;
    this.onNotificar.emit(`Datos generales de ${this.mascota.nombre} actualizados`);
  }

  editandoConfiguracionMascota = false;

  activarEdicionConfiguracion(): void {
    this.mascotaEditForm = { ...this.mascota };
    this.editandoConfiguracionMascota = true;
  }

  cancelarEdicionConfiguracion(): void {
    this.editandoConfiguracionMascota = false;
  }

  guardarConfiguracionMascota(): void {
    Object.assign(this.mascota, {
      crearEventoGroomingAuto: this.mascotaEditForm.crearEventoGroomingAuto,
      frecuenciaGrooming: this.mascotaEditForm.frecuenciaGrooming,
      diaPreferidoGrooming: this.mascotaEditForm.diaPreferidoGrooming
    });
    this.counterState.syncActualizarMascota(this.mascota);
    this.editandoConfiguracionMascota = false;
    this.onNotificar.emit(`Configuración de ${this.mascota.nombre} guardada`);
  }

  // Calendario estilo Google Calendar (Eventos y Tareas por día)
  eventosCalendarioMascota: {
    id: number;
    dia: number;
    fechaTexto?: string;
    tipo: 'evento' | 'tarea';
    titulo: string;
    horaInicio: string;
    horaFin: string;
    categoria: string;
    color: string;
    descripcion: string;
  }[] = [];

  showModalEventoCalendario = false;
  eventoCalendarioForm = {
    dia: new Date().getDate(),
    tipo: 'evento' as 'evento' | 'tarea',
    titulo: '',
    tituloCustom: '',
    fecha: new Date().toISOString().slice(0, 10),
    horaInicio: '09:00',
    horaFin: '09:30',
    categoria: 'CONSULTAS',
    color: '#0F9EDA',
    descripcion: ''
  };

  get categoriasAgendaDisponibles(): string[] {
    const base = this.serviciosCatalogo.length > 0
      ? this.serviciosCatalogo
      : this.counterState.serviciosDisponiblesCita.map(s => ({
          nombre: s.nombre,
          categoria: s.area === 'GROOMING' ? 'GROOMING' : s.area === 'MOVILIDAD' ? 'MOVILIDAD' : 'CONSULTAS'
        }));
    const cats = Array.from(
      new Set(
        base
          .map(s => (s.categoria || '').trim().toUpperCase())
          .filter(Boolean)
      )
    );
    return cats.length > 0 ? cats : ['CONSULTAS', 'CIRUGIAS', 'GROOMING', 'MOVILIDAD'];
  }

  get serviciosAgendaPorCategoria(): { nombre: string; categoria?: string }[] {
    const cat = (this.eventoCalendarioForm.categoria || '').trim().toUpperCase();
    const fuente = this.serviciosCatalogo.length > 0
      ? this.serviciosCatalogo
      : this.counterState.serviciosDisponiblesCita.map(s => ({
          nombre: s.nombre,
          categoria: s.area === 'GROOMING' ? 'GROOMING' : s.area === 'MOVILIDAD' ? 'MOVILIDAD' : 'CONSULTAS'
        }));
    const filtrados = fuente.filter(
      s => (s.categoria || '').trim().toUpperCase() === cat
    );
    if (filtrados.length > 0) return filtrados;
    return [
      { nombre: 'CONTROL CLÍNICO', categoria: cat },
      { nombre: 'SEGUIMIENTO POST-OPERATORIO', categoria: cat },
      { nombre: 'VACUNACIÓN / REFUERZO', categoria: cat },
      { nombre: 'CONSULTA MÉDICA', categoria: cat }
    ];
  }

  onCategoriaAgendaChange(): void {
    const list = this.serviciosAgendaPorCategoria;
    this.eventoCalendarioForm.titulo = list.length > 0 ? list[0].nombre : '';
    this.eventoCalendarioForm.tituloCustom = '';
  }

  abrirModalCalendarioDia(dia?: number): void {
    const hoy = new Date();
    let fechaStr = hoy.toISOString().slice(0, 10);
    let diaNum = hoy.getDate();
    if (typeof dia === 'number') {
      diaNum = dia;
      const dd = dia < 10 ? '0' + dia : String(dia);
      fechaStr = `2026-11-${dd}`;
    }
    const catInicial = this.categoriasAgendaDisponibles[0] || 'CONSULTAS';
    this.eventoCalendarioForm = {
      dia: diaNum,
      tipo: 'evento',
      titulo: '',
      tituloCustom: '',
      fecha: fechaStr,
      horaInicio: '09:00',
      horaFin: '09:30',
      categoria: catInicial,
      color: '#0F9EDA',
      descripcion: ''
    };
    this.onCategoriaAgendaChange();
    this.showModalEventoCalendario = true;
  }

  eventosDelDia(dia: number) {
    return this.eventosCalendarioMascota.filter(e => e.dia === dia);
  }

  eliminarEventoCalendario(id: number): void {
    this.eventosCalendarioMascota = this.eventosCalendarioMascota.filter(e => e.id !== id);
    this.onNotificar.emit('Evento eliminado del calendario de la mascota');
  }

  guardarEventoCalendario(): void {
    const tituloFinal = this.eventoCalendarioForm.titulo === '__OTRO__'
      ? this.eventoCalendarioForm.tituloCustom.trim()
      : (this.eventoCalendarioForm.titulo || this.eventoCalendarioForm.tituloCustom).trim();

    if (!tituloFinal) {
      this.onNotificar.emit('Selecciona o escribe un servicio para agendar');
      return;
    }

    const fechaIso = (this.eventoCalendarioForm.fecha || new Date().toISOString().slice(0, 10)).trim();
    const parts = fechaIso.split('-');
    const parsedDay = parseInt(parts[2] || '', 10);
    const diaFinal = !isNaN(parsedDay) && parsedDay >= 1 && parsedDay <= 31 ? parsedDay : this.eventoCalendarioForm.dia;
    const fechaBonita = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : fechaIso;

    this.eventosCalendarioMascota.unshift({
      id: Date.now(),
      dia: diaFinal,
      fechaTexto: fechaBonita,
      tipo: 'evento',
      titulo: tituloFinal,
      horaInicio: this.eventoCalendarioForm.horaInicio,
      horaFin: this.eventoCalendarioForm.horaFin,
      categoria: this.eventoCalendarioForm.categoria,
      color: this.eventoCalendarioForm.color,
      descripcion: this.eventoCalendarioForm.descripcion
    });

    if (this.mascota?.nombre) {
      const catUpper = (this.eventoCalendarioForm.categoria || '').toUpperCase();
      const tipoCita: 'MEDICA' | 'GROOMING' | 'MOVILIDAD' = catUpper.includes('GROOM')
        ? 'GROOMING'
        : catUpper.includes('MOVIL')
          ? 'MOVILIDAD'
          : 'MEDICA';
      const especieCita: 'Perro' | 'Gato' = (this.mascota.especie || '').toLowerCase().includes('gat') ? 'Gato' : 'Perro';
      const nuevaCita = {
        id: Date.now(),
        tipo: tipoCita,
        fecha: fechaIso,
        hora: this.eventoCalendarioForm.horaInicio || '09:00',
        paciente: this.mascota.nombre,
        especie: especieCita,
        raza: this.mascota.raza || '',
        tutor: this.nombreTutor,
        telefono: this.telefonoTutor || '',
        servicio: tituloFinal,
        responsable: 'Dr. Carlos Mendoza',
        estado: 'PROGRAMADA' as const,
        precio: 0,
        requiereMovilidad: tipoCita === 'MOVILIDAD',
        observacion: this.eventoCalendarioForm.descripcion?.trim() || ''
      };
      this.counterState.citas.unshift(nuevaCita);
      this.counterState.syncGuardarCita(nuevaCita);
    }

    this.showModalEventoCalendario = false;
    this.onNotificar.emit(`Evento "${tituloFinal}" registrado en el calendario`);
  }

  // Modales detallados (Examen clínico extendido y Anamnesis detallada)
  showModalExamenDetallado = false;
  examenDetalladoForm = {
    mucosasColor: '',
    mucosasHidratacion: '',
    tactoHallazgos: '',
    consistenciaHeces: '',
    presenciaSangre: false,
    tonoEsfinter: '',
    presenciaMasas: false,
    dolorExamen: false
  };

  showModalAnamnesisDetallada = false;
  anamnesisDetalladaForm = {
    apetito: 'Normal',
    consumoAgua: 'Normal',
    vomitosDiarrea: 'No',
    orina: 'Normal',
    animo: 'Alerta / Activo',
    observaciones: ''
  };

  // Exámenes auxiliares requeridos + Archivos adjuntos
  almacenExamenes = 'Principal';
  busquedaExamen = '';
  showExamenesDropdown = false;
  examenesAuxSeleccionados: { concepto: string; especificaciones: string; precio: number; cobrar: boolean }[] = [];
  archivosAdjuntosConsulta: { nombre: string; tamano: string }[] = [];

  // ==========================================================
  // REGISTRO DE CONSULTA (PLANTILLA HISTORIA CLÍNICA)
  // ==========================================================
  registrandoConsulta = false;
  consultaForm = {
    fechaHora: '12-11-2026 03:28 PM',
    motivo: 'Consulta',
    anamnesis: '',
    examenClinico: '',
    pesoKg: 32.1,
    temperatura: 38.5,
    fc: 110,
    fr: 24,
    comentarios: ''
  };

  seccionesConsulta = {
    motivoAtencion: true,
    anamnesis: true,
    constantes: true,
    examen: true,
    examenesAux: true,
    archivos: true,
    diagnostico: true,
    tratamiento: true,
    receta: true,
    insumos: true,
    comentarios: true,
    eventoCalendario: true
  };

  motivosAtencionItems: { concepto: string; cantidad: number; precio: number; cobrar: boolean }[] = [];
  motivosAtencionSeleccionados: string[] = [];
  busquedaMotivoAtencion = '';
  showMotivoAtencionDropdown = false;

  private buscarPrecioServicio(nombre: string): number {
    const key = (nombre || '').trim().toLowerCase();
    if (!key) return 0;
    const srv = this.serviciosCatalogo.find(s => (s.nombre || '').trim().toLowerCase() === key);
    if (srv) return Number(srv.precio) || 0;
    const prod = this.productosCatalogo.find(p => (p.nombre || '').trim().toLowerCase() === key);
    if (prod) return Number(prod.precio) || 0;
    return 0;
  }

  get motivosAtencionDisponibles(): { concepto: string; precio: number }[] {
    const q = this.busquedaMotivoAtencion.toLowerCase().trim();
    const srvItems = this.serviciosCatalogo
      .filter(s => s.disponible !== false && (s.categoria || '').toUpperCase() !== 'GROOMING' && (s.categoria || '').toUpperCase() !== 'MOVILIDAD')
      .map(s => ({ concepto: s.nombre, precio: Number(s.precio) || 0 }));
    const vistos = new Set(srvItems.map(i => i.concepto.toLowerCase()));
    const extras = this.tiposEntradaClinica
      .filter(t => !vistos.has(t.toLowerCase()))
      .map(t => ({ concepto: t, precio: this.buscarPrecioServicio(t) }));
    const todos = [...srvItems, ...extras];
    return q ? todos.filter(m => m.concepto.toLowerCase().includes(q)).slice(0, 40) : todos.slice(0, 40);
  }

  private sincronizarMotivosTexto(): void {
    this.motivosAtencionSeleccionados = this.motivosAtencionItems.map(m => m.concepto);
    this.consultaForm.motivo = this.motivosAtencionSeleccionados.join(', ') || 'Consulta';
  }

  agregarMotivoAtencion(item: string | { concepto: string; precio?: number }): void {
    const concepto = typeof item === 'string' ? item.trim() : (item.concepto || '').trim();
    if (!concepto) return;
    const precio = typeof item === 'string'
      ? this.buscarPrecioServicio(concepto)
      : (Number(item.precio) || this.buscarPrecioServicio(concepto));
    this.motivosAtencionItems.push({
      concepto,
      cantidad: 1,
      precio,
      cobrar: true
    });
    this.sincronizarMotivosTexto();
    this.busquedaMotivoAtencion = '';
    this.showMotivoAtencionDropdown = false;
  }

  eliminarMotivoAtencion(idx: number): void {
    this.motivosAtencionItems.splice(idx, 1);
    this.sincronizarMotivosTexto();
  }

  private obtenerMotivosDesdeCounter(petName: string): string[] {
    const key = (petName || '').trim().toLowerCase();
    if (!key) return [];
    if (
      this.counterState.medicoMotivoActivo &&
      this.counterState.medicoMotivoActivo.paciente.trim().toLowerCase() === key &&
      this.counterState.medicoMotivoActivo.servicios.length > 0
    ) {
      return [...this.counterState.medicoMotivoActivo.servicios];
    }
    const citaMatch =
      this.counterState.citas.find(c => c.tipo === 'MEDICA' && c.estado === 'EN_ATENCION' && (c.paciente || '').trim().toLowerCase() === key) ||
      this.counterState.citas.find(c => c.tipo === 'MEDICA' && c.estado === 'LLEGO' && (c.paciente || '').trim().toLowerCase() === key) ||
      this.counterState.citas.find(c => c.tipo === 'MEDICA' && c.estado !== 'CANCELADA' && c.estado !== 'FINALIZADA' && (c.paciente || '').trim().toLowerCase() === key);
    if (citaMatch?.servicio) {
      return citaMatch.servicio.split(',').map(s => s.trim()).filter(Boolean);
    }
    const salaMatch = this.counterState.salaEspera.find(
      s => (s.paciente || '').trim().toLowerCase() === key && s.estado !== 'Cancelado'
    );
    if (salaMatch?.tipoAtencion) {
      return salaMatch.tipoAtencion
        .split(',')
        .map(s => s.trim())
        .filter(s => s && !s.toLowerCase().includes('traslado') && !s.toLowerCase().includes('baño') && !s.toLowerCase().includes('corte'));
    }
    return [];
  }

  busquedaDiagnostico = '';
  showDiagnosticosDropdown = false;
  diagnosticosCatalogo = [
    'Canto medial hinchado',
    'Canto medial inflamado',
    'Cantidad de heces escasa',
    'Cantidad de heces abultada',
    'Acné canino',
    'Influenza canina',
    'Neorickettsiosis canina',
    'Intoxicación por cannabis',
    'Envenenamiento por cannabis',
    'Hepatitis infecciosa canina',
    'Gastroenteritis aguda',
    'Dermatitis alérgica',
    'Otitis externa'
  ];
  diagnosticosSeleccionados: string[] = [];

  almacenTratamiento = 'Principal';
  busquedaTratamiento = '';
  showTratamientoDropdown = false;
  tratamientosSeleccionados: { concepto: string; cantidad: number; precio: number; cobrar: boolean }[] = [];

  almacenReceta = 'Principal';
  busquedaReceta = '';
  showRecetaDropdown = false;
  showMenuReceta = false;
  recetaItems: {
    medicamento: string;
    cantidadToma: string;
    unidad: string;
    via: string;
    frecuencia: string;
    duracion: string;
    cantidadRecetada: string;
    indicaciones: string;
  }[] = [];

  showModalAgregarReceta = false;
  recetaModalForm = {
    medicamento: '',
    cantidadToma: '',
    unidad: 'Unidad',
    via: '',
    frecuencia: '',
    duracion: '',
    cantidadRecetada: '',
    indicaciones: ''
  };

  almacenInsumos = 'Principal';
  busquedaInsumo = '';
  showInsumoDropdown = false;
  insumosSeleccionados: { concepto: string; cantidad: number; precio: number; cobrar: boolean }[] = [];

  catalogoProductos = [
    { concepto: 'FROTIS VAGINAL', precio: 80.00, stockContable: 0, stockDisponible: 0 },
    { concepto: 'FROTIS PATÓGENOS INTESTINALES', precio: 47.00, stockContable: 0, stockDisponible: 0 },
    { concepto: 'FROTIS VETT SUPORT', precio: 40.00, stockContable: 0, stockDisponible: 0 },
    { concepto: 'FRÓTIS DIRECTO DE HEMOPATÓGENOS Y CUERPOS DE INCLUSIÓN', precio: 45.00, stockContable: 0, stockDisponible: 0 },
    { concepto: 'AMOXICILINA + ÁCIDO CLAVULÁNICO 250MG', precio: 28.00, stockContable: 24, stockDisponible: 24 },
    { concepto: 'MELOXICAM 1.5MG/ML SUSPENSIÓN', precio: 42.00, stockContable: 15, stockDisponible: 15 },
    { concepto: 'CERENIA INYECTABLE 10MG/ML', precio: 55.00, stockContable: 10, stockDisponible: 10 },
    { concepto: 'CLORHEXIDINA SPRAY 100ML', precio: 32.00, stockContable: 18, stockDisponible: 18 },
    { concepto: 'JERINGA 3ML + AGUJA 23G', precio: 1.50, stockContable: 120, stockDisponible: 120 },
    { concepto: 'GUANTES ESTÉRILES PAR', precio: 2.50, stockContable: 80, stockDisponible: 80 }
  ];

  get diagnosticosFiltrados(): string[] {
    const q = this.busquedaDiagnostico.toLowerCase().trim();
    if (!q) return this.diagnosticosCatalogo;
    return this.diagnosticosCatalogo.filter(d => d.toLowerCase().includes(q));
  }

  filtrarCatalogo(query: string) {
    const q = query.toLowerCase().trim();
    if (!q) return this.catalogoProductos;
    return this.catalogoProductos.filter(p => p.concepto.toLowerCase().includes(q));
  }

  cargarHistorialDesdeSupabase(): void {
    if (!this.mascota?.nombre) return;
    const petName = this.mascota.nombre.trim().toLowerCase();
    const desdeDb = (this.counterState.atencionesMedicasHCE || [])
      .filter(a => (a.paciente || '').trim().toLowerCase() === petName)
      .map(a => {
        const meta: any = a.triaje || {};
        const diags = Array.isArray(meta.diagnosticos)
          ? meta.diagnosticos
          : (a.diagnostico_presuntivo ? a.diagnostico_presuntivo.split(',').map(s => s.trim()).filter(Boolean) : []);
        const pesoVal = meta.peso_kg ?? meta.peso ?? null;
        const tempVal = meta.temperatura_c ?? meta.temperatura ?? null;
        return {
          id: a.id_atencion,
          tipo: meta.tipo || 'Consulta',
          fecha: a.inicio || '',
          motivo: meta.tipo || 'Consulta',
          motivos: Array.isArray(meta.motivos) ? meta.motivos : undefined,
          motivosDetalle: Array.isArray(meta.motivosDetalle) ? meta.motivosDetalle : undefined,
          anamnesis: a.anamnesis || '',
          examenClinico: a.examen_fisico || '',
          veterinario: a.veterinarioNombre || 'Médico Veterinario',
          diagnosticos: diags,
          examenes: Array.isArray(meta.examenes) ? meta.examenes : [],
          tratamientos: Array.isArray(meta.tratamientos) ? meta.tratamientos : [],
          recetas: Array.isArray(meta.recetas) ? meta.recetas : [],
          insumos: Array.isArray(meta.insumos) ? meta.insumos : [],
          comentarios: meta.comentarios || '',
          triaje: (pesoVal || tempVal) ? { peso: pesoVal, temperatura: tempVal } : undefined
        };
      });

    const hcExtra = (this.counterState.historialClinicoExtra || [])
      .filter(h => (h.paciente || '').trim().toLowerCase() === petName)
      .map(h => ({
        id: h.id,
        tipo: h.tipo,
        fecha: h.fecha,
        motivo: h.motivo,
        anamnesis: h.anamnesis,
        examenClinico: h.examenClinico,
        veterinario: h.veterinario,
        triaje: h.triaje
      }));

    this.historialClinicoMascota = [...desdeDb, ...hcExtra];
  }

  abrirRegistroConsulta(tipo: string): void {
    if (!this.modoMedico) return;
    this.editandoHistoriaId = null;
    this.showNuevoHistoriaDropdown = false;
    const motivosCounter = this.obtenerMotivosDesdeCounter(this.mascota?.nombre || '');
    const listaBase = motivosCounter.length > 0 ? motivosCounter : (tipo ? [tipo] : ['Consulta']);
    this.motivosAtencionItems = listaBase.map(nombre => ({
      concepto: nombre,
      cantidad: 1,
      precio: this.buscarPrecioServicio(nombre),
      cobrar: true
    }));
    this.sincronizarMotivosTexto();
    this.busquedaMotivoAtencion = '';
    this.showMotivoAtencionDropdown = false;
    this.seccionesConsulta = {
      motivoAtencion: true,
      anamnesis: true,
      constantes: true,
      examen: true,
      examenesAux: true,
      archivos: true,
      diagnostico: true,
      tratamiento: true,
      receta: true,
      insumos: true,
      comentarios: true,
      eventoCalendario: true
    };
    this.consultaForm = {
      fechaHora: new Date().toLocaleDateString('es-PE') + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      motivo: this.motivosAtencionSeleccionados.join(', ') || tipo || 'Consulta',
      anamnesis: '',
      examenClinico: '',
      pesoKg: this.mascota?.ultimoTriaje?.peso || this.mascota?.pesoKg || 0,
      temperatura: this.mascota?.ultimoTriaje?.temperatura || 0,
      fc: 0,
      fr: 0,
      comentarios: ''
    };
    this.diagnosticosSeleccionados = [];
    this.tratamientosSeleccionados = [];
    this.recetaItems = [];
    this.insumosSeleccionados = [];
    this.examenesAuxSeleccionados = [];
    this.archivosAdjuntosConsulta = [];
    this.registrandoConsulta = true;
  }

  editarHistoriaClinica(h: any): void {
    if (!this.modoMedico) return;
    this.editandoHistoriaId = h.id;
    if (Array.isArray(h.motivosDetalle) && h.motivosDetalle.length > 0) {
      this.motivosAtencionItems = h.motivosDetalle.map((m: any) => ({
        concepto: m.concepto,
        cantidad: Number(m.cantidad) || 1,
        precio: Number(m.precio) || this.buscarPrecioServicio(m.concepto),
        cobrar: true
      }));
    } else {
      const motivosGuardados = Array.isArray(h.motivos) && h.motivos.length > 0
        ? [...h.motivos]
        : String(h.tipo || h.motivo || 'Consulta').split(',').map((s: string) => s.trim()).filter(Boolean);
      this.motivosAtencionItems = motivosGuardados.map((nombre: string) => ({
        concepto: nombre,
        cantidad: 1,
        precio: this.buscarPrecioServicio(nombre),
        cobrar: true
      }));
    }
    this.sincronizarMotivosTexto();
    this.busquedaMotivoAtencion = '';
    this.showMotivoAtencionDropdown = false;
    this.seccionesConsulta = {
      motivoAtencion: true,
      anamnesis: true,
      constantes: true,
      examen: true,
      examenesAux: true,
      archivos: true,
      diagnostico: true,
      tratamiento: true,
      receta: true,
      insumos: true,
      comentarios: true,
      eventoCalendario: true
    };
    this.consultaForm = {
      fechaHora: h.fecha || (new Date().toLocaleDateString('es-PE') + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
      motivo: this.motivosAtencionSeleccionados.join(', ') || h.tipo || h.motivo || 'Consulta',
      anamnesis: h.anamnesis || '',
      examenClinico: h.examenClinico || '',
      pesoKg: h.triaje?.peso ?? 0,
      temperatura: h.triaje?.temperatura ?? 0,
      fc: 0,
      fr: 0,
      comentarios: h.comentarios || ''
    };
    this.diagnosticosSeleccionados = Array.isArray(h.diagnosticos) ? [...h.diagnosticos] : [];
    this.examenesAuxSeleccionados = Array.isArray(h.examenes)
      ? h.examenes.map((ex: any) => ({ concepto: ex.concepto, especificaciones: ex.especificaciones || '', precio: Number(ex.precio) || 0, cobrar: true }))
      : [];
    this.tratamientosSeleccionados = Array.isArray(h.tratamientos)
      ? h.tratamientos.map((t: any) => ({ concepto: t.concepto, cantidad: Number(t.cantidad) || 1, precio: Number(t.precio) || 0, cobrar: true }))
      : [];
    this.recetaItems = Array.isArray(h.recetas)
      ? h.recetas.map((r: any) => ({ medicamento: r.medicamento, cantidadToma: '', unidad: '', via: '', frecuencia: r.indicacion || '', duracion: '', cantidadRecetada: '', indicaciones: '' }))
      : [];
    this.insumosSeleccionados = Array.isArray(h.insumos)
      ? h.insumos.map((ins: any) => ({ concepto: ins.concepto, cantidad: Number(ins.cantidad) || 1, precio: Number(ins.precio) || 0, cobrar: true }))
      : [];
    this.registrandoConsulta = true;
  }

  async eliminarHistoriaClinica(h: any): Promise<void> {
    if (!this.modoMedico) return;
    if (!confirm(`¿Eliminar el registro clínico "${h.tipo}" de ${this.mascota.nombre}?`)) return;

    const prevList = [...this.historialClinicoMascota];
    this.historialClinicoMascota = this.historialClinicoMascota.filter(x => x.id !== h.id);

    if (h.id && h.id > 0 && h.id < 1000000000) {
      const ok = await this.counterState.syncEliminarAtencionMedica(h.id);
      if (!ok) {
        this.historialClinicoMascota = prevList;
        return;
      }
      this.counterState.atencionesMedicasHCE = this.counterState.atencionesMedicasHCE.filter(a => a.id_atencion !== h.id);
    }
    this.onNotificar.emit(`Registro clínico "${h.tipo}" eliminado.`);
  }

  cerrarRegistroConsulta(): void {
    this.editandoHistoriaId = null;
    this.registrandoConsulta = false;
  }

  agregarDiagnostico(diag: string): void {
    const clean = diag.trim();
    if (clean && !this.diagnosticosSeleccionados.includes(clean)) {
      this.diagnosticosSeleccionados.push(clean);
    }
    this.busquedaDiagnostico = '';
    this.showDiagnosticosDropdown = false;
  }

  eliminarDiagnostico(idx: number): void {
    this.diagnosticosSeleccionados.splice(idx, 1);
  }

  agregarTratamiento(prod: { concepto: string; precio: number }): void {
    this.tratamientosSeleccionados.push({
      concepto: prod.concepto,
      cantidad: 1,
      precio: prod.precio,
      cobrar: true
    });
    this.busquedaTratamiento = '';
    this.showTratamientoDropdown = false;
  }

  abrirModalReceta(prod: { concepto: string }): void {
    this.recetaModalForm = {
      medicamento: prod.concepto,
      cantidadToma: '',
      unidad: 'Unidad',
      via: '',
      frecuencia: '',
      duracion: '',
      cantidadRecetada: '',
      indicaciones: ''
    };
    this.busquedaReceta = '';
    this.showRecetaDropdown = false;
    this.showModalAgregarReceta = true;
  }

  confirmarAgregarReceta(): void {
    if (!this.recetaModalForm.medicamento.trim()) return;
    this.recetaItems.push({ ...this.recetaModalForm });
    this.showModalAgregarReceta = false;
    this.onNotificar.emit('Medicamento agregado a la receta');
  }

  // Helpers filtrados por categoría desde ServiciosAdminService y SupabaseProductsService
  filtrarServiciosExamenes(query: string): { concepto: string; precio: number; stockContable: number; stockDisponible: number }[] {
    const q = query.toLowerCase().trim();
    const examKeywords = ['EXAM', 'HEMO', 'FROTIS', 'ECO', 'RAYOS', 'RADIOG', 'PERFIL', 'UROCULT', 'CITOLOG', 'TEST', 'LAB', 'ANALISIS', 'ANÁLISIS', 'BIOPSIA', 'COPRO', 'DESCARTE'];
    let list = this.serviciosCatalogo.filter(s => {
      const cat = (s.categoria || '').toUpperCase();
      const text = `${s.nombre} ${s.descripcion || ''}`.toUpperCase();
      return examKeywords.some(k => text.includes(k)) || cat === 'CONSULTAS';
    }).map(s => ({
      concepto: s.nombre,
      precio: Number(s.precio) || 0,
      stockContable: 0,
      stockDisponible: 0
    }));

    if (list.length === 0) {
      list = this.catalogoProductos.filter(p =>
        examKeywords.some(k => p.concepto.toUpperCase().includes(k))
      );
    }
    return q ? list.filter(item => item.concepto.toLowerCase().includes(q)).slice(0, 40) : list.slice(0, 40);
  }

  filtrarServiciosTratamiento(query: string): { concepto: string; precio: number; stockContable: number; stockDisponible: number }[] {
    const q = query.toLowerCase().trim();
    const servs = this.serviciosCatalogo
      .filter(s => ['CONSULTAS', 'CIRUGIAS'].includes((s.categoria || '').toUpperCase()))
      .map(s => ({
        concepto: s.nombre,
        precio: Number(s.precio) || 0,
        stockContable: 0,
        stockDisponible: 0
      }));
    const prods = this.productosCatalogo.map(p => ({
      concepto: p.nombre,
      precio: Number(p.precio) || 0,
      stockContable: Number(p.stock) || 0,
      stockDisponible: Number(p.stock) || 0
    }));
    const list = (servs.length > 0 || prods.length > 0) ? [...servs, ...prods] : this.catalogoProductos;
    return q ? list.filter(item => item.concepto.toLowerCase().includes(q)).slice(0, 40) : list.slice(0, 40);
  }

  filtrarProductosMedicamentos(query: string): { concepto: string; precio: number; stockContable: number; stockDisponible: number }[] {
    const q = query.toLowerCase().trim();
    const medCats = ['MEDICAMENTO', 'MEDICAMENTOS', 'FARMACIA', 'VACUNA', 'VACUNAS', 'ANTIPARASIT'];
    let meds = this.productosCatalogo.filter(p =>
      medCats.some(c => (p.categoria || '').toUpperCase().includes(c))
    );
    if (meds.length === 0 && this.productosCatalogo.length > 0) {
      meds = this.productosCatalogo;
    }
    const list = meds.length > 0
      ? meds.map(p => ({
          concepto: p.nombre,
          precio: Number(p.precio) || 0,
          stockContable: Number(p.stock) || 0,
          stockDisponible: Number(p.stock) || 0
        }))
      : this.catalogoProductos;
    return q ? list.filter(item => item.concepto.toLowerCase().includes(q)).slice(0, 40) : list.slice(0, 40);
  }

  filtrarProductosInsumos(query: string): { concepto: string; precio: number; stockContable: number; stockDisponible: number }[] {
    const q = query.toLowerCase().trim();
    const list = this.productosCatalogo.length > 0
      ? this.productosCatalogo.map(p => ({
          concepto: p.nombre,
          precio: Number(p.precio) || 0,
          stockContable: Number(p.stock) || 0,
          stockDisponible: Number(p.stock) || 0
        }))
      : this.catalogoProductos;
    return q ? list.filter(item => item.concepto.toLowerCase().includes(q)).slice(0, 40) : list.slice(0, 40);
  }

  agregarExamenAuxiliar(item: { concepto: string; precio?: number }): void {
    this.examenesAuxSeleccionados.push({
      concepto: item.concepto,
      especificaciones: '',
      precio: Number(item.precio) || 0,
      cobrar: true
    });
    this.busquedaExamen = '';
    this.showExamenesDropdown = false;
  }

  onAdjuntarArchivo(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      for (let i = 0; i < input.files.length; i++) {
        const f = input.files[i];
        this.archivosAdjuntosConsulta.push({
          nombre: f.name,
          tamano: `${Math.max(1, Math.round(f.size / 1024))} KB`
        });
      }
      input.value = '';
      this.onNotificar.emit('Archivo adjuntado a la consulta');
    }
  }

  guardarExamenDetallado(): void {
    const partes: string[] = [];
    if (this.examenDetalladoForm.mucosasColor) partes.push(`Mucosas: ${this.examenDetalladoForm.mucosasColor}`);
    if (this.examenDetalladoForm.mucosasHidratacion) partes.push(`Hidratación: ${this.examenDetalladoForm.mucosasHidratacion}`);
    if (this.examenDetalladoForm.tactoHallazgos) partes.push(`Tacto rectal: ${this.examenDetalladoForm.tactoHallazgos}`);
    if (this.examenDetalladoForm.consistenciaHeces) partes.push(`Heces: ${this.examenDetalladoForm.consistenciaHeces}`);
    if (this.examenDetalladoForm.presenciaSangre) partes.push('Presencia de sangre');
    if (this.examenDetalladoForm.tonoEsfinter) partes.push(`Esfínter anal: ${this.examenDetalladoForm.tonoEsfinter}`);
    if (this.examenDetalladoForm.presenciaMasas) partes.push('Presencia de masas/anormalidades');
    if (this.examenDetalladoForm.dolorExamen) partes.push('Dolor durante el examen');

    if (partes.length > 0) {
      const resumen = partes.join(' · ');
      this.consultaForm.examenClinico = this.consultaForm.examenClinico
        ? `${this.consultaForm.examenClinico}\n${resumen}`
        : resumen;
    }
    this.showModalExamenDetallado = false;
    this.onNotificar.emit('Examen clínico extendido agregado');
  }

  guardarAnamnesisDetallada(): void {
    const resumen = `Apetito: ${this.anamnesisDetalladaForm.apetito} · Agua: ${this.anamnesisDetalladaForm.consumoAgua} · Vómitos/Diarrea: ${this.anamnesisDetalladaForm.vomitosDiarrea} · Orina: ${this.anamnesisDetalladaForm.orina} · Ánimo: ${this.anamnesisDetalladaForm.animo}${this.anamnesisDetalladaForm.observaciones ? ' · ' + this.anamnesisDetalladaForm.observaciones : ''}`;
    this.consultaForm.anamnesis = this.consultaForm.anamnesis
      ? `${this.consultaForm.anamnesis}\n${resumen}`
      : resumen;
    this.showModalAnamnesisDetallada = false;
    this.onNotificar.emit('Anamnesis detallada agregada');
  }

  agregarInsumo(prod: { concepto: string; precio?: number }): void {
    this.insumosSeleccionados.push({
      concepto: prod.concepto,
      cantidad: 1,
      precio: Number(prod.precio) || 0,
      cobrar: true
    });
    this.busquedaInsumo = '';
    this.showInsumoDropdown = false;
  }

  async guardarRegistroConsulta(): Promise<void> {
    const anamnesisLimpia = (this.consultaForm.anamnesis || '').trim();
    const examenLimpio = (this.consultaForm.examenClinico || '').trim();
    const comentariosLimpios = (this.consultaForm.comentarios || '').trim();
    const pesoNum = Number(this.consultaForm.pesoKg) || 0;
    const tempNum = Number(this.consultaForm.temperatura) || 0;
    const tieneTriaje = pesoNum > 0 || tempNum > 0;

    const examenesMeta = this.examenesAuxSeleccionados.map(ex => ({
      concepto: ex.concepto,
      especificaciones: ex.especificaciones,
      precio: Number(ex.precio) || 0
    }));
    const tratamientosMeta = this.tratamientosSeleccionados.map(t => ({
      concepto: t.concepto,
      cantidad: Number(t.cantidad) || 1,
      precio: Number(t.precio) || 0
    }));
    const recetasMeta = this.recetaItems.map(r => ({
      medicamento: r.medicamento,
      indicacion: [r.cantidadToma, r.unidad, r.via, r.frecuencia, r.duracion].filter(Boolean).join(' · ')
    }));
    const insumosMeta = this.insumosSeleccionados.map(ins => ({
      concepto: ins.concepto,
      cantidad: Number(ins.cantidad) || 1,
      precio: Number(ins.precio) || 0
    }));

    const isEditing = this.editandoHistoriaId !== null && this.editandoHistoriaId > 0 && this.editandoHistoriaId < 1000000000;
    const motivosMeta = this.motivosAtencionItems.map(m => ({
      concepto: m.concepto,
      cantidad: Number(m.cantidad) || 1,
      precio: Number(m.precio) || 0
    }));
    const recordObj: any = {
      id_atencion: isEditing ? this.editandoHistoriaId! : Date.now(),
      id_cita: 0,
      id_veterinario: 3,
      veterinarioNombre: 'Dr. Carlos Mendoza',
      colegiaturaCMVP: 'CMVP',
      paciente: this.mascota?.nombre || 'Paciente',
      especie: this.mascota?.especie || 'Perro',
      raza: this.mascota?.raza || '',
      tutor: this.mascota?.tutorNombre || 'Tutor',
      telefono: this.mascota?.tutorTelefono || '',
      anamnesis: anamnesisLimpia,
      examen_fisico: examenLimpio,
      diagnostico_presuntivo: this.diagnosticosSeleccionados.join(', '),
      tratamiento_evolucion: this.tratamientosSeleccionados.map(t => t.concepto).join(', '),
      inicio: this.consultaForm.fechaHora,
      estado: 'CERRADA',
      triaje: {
        tipo: this.motivosAtencionSeleccionados.join(', ') || this.consultaForm.motivo || 'Consulta',
        motivos: [...this.motivosAtencionSeleccionados],
        motivosDetalle: motivosMeta,
        peso_kg: pesoNum || null,
        temperatura_c: tempNum || null,
        diagnosticos: [...this.diagnosticosSeleccionados],
        examenes: examenesMeta,
        tratamientos: tratamientosMeta,
        recetas: recetasMeta,
        insumos: insumosMeta,
        comentarios: comentariosLimpios
      }
    };

    const ok = await this.counterState.syncGuardarAtencionMedica(recordObj);
    if (!ok) {
      return;
    }

    // Actualizar cache local en counterState con el id_atencion real de Supabase
    const idxGlobal = this.counterState.atencionesMedicasHCE.findIndex(a => a.id_atencion === recordObj.id_atencion);
    if (idxGlobal !== -1) {
      this.counterState.atencionesMedicasHCE[idxGlobal] = recordObj;
    } else {
      this.counterState.atencionesMedicasHCE.unshift(recordObj);
    }

    this.cargarHistorialDesdeSupabase();

    // Sincronizar Exámenes Auxiliares con Laboratorio (Órdenes y Resultados) solo al crear
    const inferirCategoria = (nombre: string): 'HEMATOLOGÍA' | 'BIOQUÍMICA' | 'IMÁGENES (RX/ECO)' | 'COPROLOGÍA' | 'CITOLOGÍA' => {
      const n = nombre.toUpperCase();
      if (n.includes('FROTIS') || n.includes('FRÓTIS') || n.includes('CITOLOG')) return 'CITOLOGÍA';
      if (n.includes('ECO') || n.includes('RX') || n.includes('RADIO')) return 'IMÁGENES (RX/ECO)';
      if (n.includes('COPRO') || n.includes('HECES') || n.includes('PARASIT')) return 'COPROLOGÍA';
      if (n.includes('BIOQU') || n.includes('RENAL') || n.includes('HEP') || n.includes('URO')) return 'BIOQUÍMICA';
      return 'HEMATOLOGÍA';
    };

    if (!isEditing) {
      let nextLabId = this.counterState.examenesLaboratorioHCE.reduce((acc, e) => Math.max(acc, e.id_examen), 0) + 1;
      for (const ex of this.examenesAuxSeleccionados) {
        const nuevoEx = {
          id_examen: nextLabId++,
          id_atencion: recordObj.id_atencion,
          paciente: this.mascota?.nombre || 'Paciente',
          tutor: this.mascota?.tutorNombre || 'Tutor asignado',
          tipo_examen: ex.concepto,
          categoria: inferirCategoria(ex.concepto),
          institucion_derivada: ex.especificaciones || 'Historia Clínica',
          ordenado_por: 'Dr. Carlos Mendoza',
          fecha_solicitud: this.consultaForm.fechaHora,
          estado: 'SOLICITADO' as const
        };
        this.counterState.examenesLaboratorioHCE.unshift(nuevoEx);
        this.counterState.syncGuardarExamenLab(nuevoEx);
      }

      if (this.consultaForm.motivo === 'Orden de exámenes' && this.examenesAuxSeleccionados.length === 0 && examenLimpio) {
        const nuevoEx = {
          id_examen: nextLabId++,
          id_atencion: recordObj.id_atencion,
          paciente: this.mascota?.nombre || 'Paciente',
          tutor: this.mascota?.tutorNombre || 'Tutor asignado',
          tipo_examen: examenLimpio,
          categoria: inferirCategoria(examenLimpio),
          institucion_derivada: 'Historia Clínica',
          fecha_solicitud: this.consultaForm.fechaHora,
          estado: 'SOLICITADO' as const
        };
        this.counterState.examenesLaboratorioHCE.unshift(nuevoEx);
        this.counterState.syncGuardarExamenLab(nuevoEx);
      }

      if (this.recetaItems.length > 0) {
        const nuevaReceta = {
          id_receta: Date.now(),
          id_atencion: recordObj.id_atencion,
          paciente: this.mascota?.nombre || 'Paciente',
          tutor: this.mascota?.tutorNombre || 'Tutor',
          veterinario: 'Dr. Carlos Mendoza',
          colegiaturaCMVP: 'CMVP',
          fecha: this.consultaForm.fechaHora,
          indicaciones_generales: comentariosLimpios,
          detalles: this.recetaItems.map(r => ({
            producto: r.medicamento,
            dosis: r.cantidadToma || '1',
            frecuencia: r.frecuencia || 'Según indicación',
            duracion_dias: parseInt(r.duracion, 10) || 7,
            via: (r.via || 'ORAL') as any
          }))
        };
        this.counterState.recetasMedicasHCE.unshift(nuevaReceta);
        this.counterState.syncGuardarReceta(nuevaReceta);
      }
    }

    // Pasar la cita a FINALIZADA (desaparece automáticamente de En Consultorio) y actualizar sala si no hay otra área pendiente
    const nombrePac = (this.mascota?.nombre || '').trim().toLowerCase();
    const citasMedMatch = this.counterState.citas.filter(
      c => c.tipo === 'MEDICA' && c.estado !== 'CANCELADA' && c.estado !== 'FINALIZADA' && (c.paciente || '').trim().toLowerCase() === nombrePac
    );
    for (const citaMatch of citasMedMatch) {
      citaMatch.estado = 'FINALIZADA';
      this.counterState.syncActualizarCita(citaMatch.id, { estado: 'FINALIZADA' });
    }
    const otroPendiente = this.counterState.citas.some(
      o => (o.paciente || '').trim().toLowerCase() === nombrePac &&
           (o.tipo === 'GROOMING' || o.tipo === 'MOVILIDAD') &&
           o.estado !== 'FINALIZADA' &&
           o.estado !== 'CANCELADA'
    );
    const salaMatch = this.counterState.salaEspera.find(
      s => s.estado !== 'Cancelado' && (s.paciente || '').trim().toLowerCase() === nombrePac
    );
    if (salaMatch && !otroPendiente) {
      salaMatch.estado = 'Atendido';
      this.counterState.syncActualizarSalaEspera(salaMatch.id, 'Atendido', salaMatch.notas);
    }
    this.counterState.stateUpdated$.next();

    // Enviar conceptos cobrables a Cuenta Activa en Counter
    const itemsCobro = [
      ...this.motivosAtencionItems
        .filter(m => m.cobrar && (Number(m.precio) || 0) > 0)
        .map(m => ({ item: m.concepto, tipo: 'servicio', precio: Number(m.precio) || 0, cantidad: Number(m.cantidad) || 1 })),
      ...this.tratamientosSeleccionados
        .filter(t => t.cobrar)
        .map(t => ({ item: t.concepto, tipo: 'servicio', precio: Number(t.precio) || 0, cantidad: Number(t.cantidad) || 1 })),
      ...this.examenesAuxSeleccionados
        .filter(ex => ex.cobrar)
        .map(ex => ({ item: ex.concepto, tipo: 'servicio', precio: Number(ex.precio) || 0, cantidad: 1 })),
      ...this.insumosSeleccionados
        .filter(ins => ins.cobrar)
        .map(ins => ({ item: ins.concepto, tipo: 'producto', precio: Number(ins.precio) || 0, cantidad: Number(ins.cantidad) || 1 }))
    ];
    if (itemsCobro.length > 0 && this.mascota?.nombre && !isEditing) {
      const totalCobro = itemsCobro.reduce((s, it) => s + it.precio * it.cantidad, 0);
      const existente = this.counterState.cuentasActivas.find(
        ct => ct.estado === 'PRECARGADA' && (ct.paciente || '').trim().toLowerCase() === nombrePac
      );
      if (existente) {
        existente.detalles = [...(existente.detalles || []), ...itemsCobro];
        existente.total = +(existente.detalles.reduce((s, it) => s + (Number(it.precio) || 0) * (Number(it.cantidad) || 1), 0)).toFixed(2);
        this.counterState.syncActualizarOrdenCobroDetalles(existente);
      } else {
        const nuevaCuenta = {
          id_orden: Date.now(),
          paciente: this.mascota.nombre,
          tutor: this.mascota.tutorNombre || 'Cliente',
          dni: this.mascota.tutorDni || 'Sin DNI',
          origen: 'Médico (HCE)',
          estado: 'PRECARGADA' as const,
          total: +totalCobro.toFixed(2),
          creadoEn: new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
          detalles: itemsCobro
        };
        this.counterState.cuentasActivas.unshift(nuevaCuenta);
        this.counterState.syncGuardarCuentaActiva(nuevaCuenta);
      }
    }

    const msg = isEditing
      ? 'Historia clínica actualizada en Supabase para ' + this.mascota.nombre
      : 'Historia clínica guardada en Supabase para ' + this.mascota.nombre;
    this.editandoHistoriaId = null;
    this.registrandoConsulta = false;
    this.onNotificar.emit(msg);
  }

  guardarNotaMascota(): void {
    if (this.mascota && this.notaMascotaTexto.trim()) {
      this.mascota.notas = this.notaMascotaTexto.trim();
      this.counterState.syncActualizarMascota(this.mascota);
      this.mostrarInputNotaMascota = false;
      this.notaMascotaTexto = '';
      this.onNotificar.emit('Nota guardada correctamente');
    }
  }

  abrirWhatsAppMascota(): void {
    this.showMasMascotaDropdown = false;
    const tel = this.telefonoTutor.replace(/\D/g, '');
    if (!tel) {
      this.onNotificar.emit('El tutor no tiene un teléfono registrado');
      return;
    }
    window.open(`https://wa.me/51${tel}?text=Hola%20${encodeURIComponent(this.nombreTutor)},%20te%20escribimos%20de%20AI%20PETS%20sobre%20${encodeURIComponent(this.mascota.nombre)}`, '_blank');
  }

  llamarTutor(): void {
    this.showMasMascotaDropdown = false;
    if (!this.telefonoTutor) return;
    window.location.href = `tel:+51${this.telefonoTutor}`;
  }
}
