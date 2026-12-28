import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { supabase } from '../supabase/supabase.config';
import { SupabaseInternalService } from '../supabase/supabase-internal.service';
import { ServicioVeterinario } from '../../models/servicio.model';

const SERVICIOS_STORAGE_KEY = 'aipets_catalogo_servicios_v1';

/**
 * Validador para detectar productos físicos (shampoos, acondicionadores, sprays, etc.)
 * y evitar que se mezclen en el catálogo de servicios veterinarios.
 */
export function esProductoFisico(nombre: string): boolean {
  if (!nombre) return false;
  const n = nombre.trim().toUpperCase();

  // Si empieza con palabras clave de producto comercial
  if (/^(SHAMPOO|ACONDICIONADOR|ESPUMA|JABON|JABÓN|TALCO|PAÑAL|PAÑALES|BIOHEX|BOBBY ESPUMA|CREMA|LOCION|LOCIÓN|PERFUME|COLONIA|PEINE|CEPILLO DE DIENTES|SNACK|PREMIO|GALLETA|VARIOS)\b/i.test(n)) {
    return true;
  }

  // Si contiene envases o presentaciones de producto físico
  if (n.includes(' BOLSA') || n.includes(' POMO') || n.includes(' BOTELLA') || n.includes(' SACHET') || n === 'VARIOS') {
    return true;
  }

  // Shampoos/Acondicionadores que no son un servicio explícito de baño/lavado
  if ((n.includes('SHAMPOO') || n.includes('ACONDICIONA')) && !n.includes('BAÑO') && !n.includes('CORTE') && !n.includes('LAVADO') && !n.includes('CON SU')) {
    return true;
  }

  return false;
}

/**
 * Valida que pertenezca estrictamente a las 4 categorías veterinarias oficiales
 */
export function esCategoriaServicioValida(cat: string): boolean {
  if (!cat) return false;
  const c = cat.trim().toUpperCase();
  return c === 'GROOMING' || c === 'CIRUGIAS' || c === 'CONSULTAS' || c === 'MOVILIDAD';
}

export const SEED_SERVICIOS_DEFAULT: ServicioVeterinario[] = [
  // Grooming
  {
    id: 'SRV-001',
    nombre: 'Baño Simple & Secado Higiénico',
    categoria: 'GROOMING',
    precio: 35,
    precioTexto: 'S/ 35.00',
    sede: 'Todas las Sedes',
    duracionAprox: '45 min',
    descripcion: 'Baño relajante con shampoo hipoalergénico, secado profesional, cepillado y perfume pet friendly.',
    disponible: true,
    icono: 'fa-solid fa-bath'
  },
  {
    id: 'SRV-002',
    nombre: 'Corte de Raza + Baño Spa Completo',
    categoria: 'GROOMING',
    precio: 55,
    precioTexto: 'S/ 55.00',
    sede: 'Todas las Sedes',
    duracionAprox: '1 hr 30 min',
    descripcion: 'Corte estilizado según estándar de la raza, corte de uñas, limpieza de oídos y glándulas anales.',
    disponible: true,
    icono: 'fa-solid fa-scissors'
  },
  {
    id: 'SRV-003',
    nombre: 'Baño Medicado & Antipulgas Dermatológico',
    categoria: 'GROOMING',
    precio: 45,
    precioTexto: 'S/ 45.00',
    sede: 'Todas las Sedes',
    duracionAprox: '1 hr',
    descripcion: 'Tratamiento con shampoo antiséptico o acaricida para alergias, hongos o infestación parasitaria.',
    disponible: true,
    icono: 'fa-solid fa-soap'
  },
  {
    id: 'SRV-004',
    nombre: 'Deslanado Profesional para Razas de Doble Capa',
    categoria: 'GROOMING',
    precio: 60,
    precioTexto: 'S/ 60.00',
    sede: 'Todas las Sedes',
    duracionAprox: '1 hr 45 min',
    descripcion: 'Retiro intensivo de pelo muerto y muda sin dañar el pelaje protector natural de la mascota.',
    disponible: true,
    icono: 'fa-solid fa-wand-magic-sparkles'
  },

  // Cirugías
  {
    id: 'SRV-005',
    nombre: 'Esterilización / Castración Canina',
    categoria: 'CIRUGIAS',
    precio: 180,
    precioTexto: 'Desde S/ 180.00',
    sede: 'La Perla',
    duracionAprox: '2 - 3 hrs',
    descripcion: 'Cirugía preventiva con monitor multiparámetro, anestesia inhalatoria y postoperatorio asistido.',
    disponible: true,
    icono: 'fa-solid fa-stethoscope'
  },
  {
    id: 'SRV-006',
    nombre: 'Esterilización / Castración Felina',
    categoria: 'CIRUGIAS',
    precio: 140,
    precioTexto: 'Desde S/ 140.00',
    sede: 'Todas las Sedes',
    duracionAprox: '1 - 2 hrs',
    descripcion: 'Intervención rápida de mínima invasión con recuperación veloz y analgesia multimodal.',
    disponible: true,
    icono: 'fa-solid fa-syringe'
  },
  {
    id: 'SRV-007',
    nombre: 'Profilaxis Dental Quirúrgica Ultrasónica',
    categoria: 'CIRUGIAS',
    precio: 120,
    precioTexto: 'S/ 120.00',
    sede: 'San Miguel',
    duracionAprox: '1 hr 30 min',
    descripcion: 'Limpieza dental profunda con ultrasonido para eliminar sarro y placa bacteriana subgingival.',
    disponible: true,
    icono: 'fa-solid fa-tooth'
  },
  {
    id: 'SRV-008',
    nombre: 'Cirugía Traumatológica & Osteosíntesis',
    categoria: 'CIRUGIAS',
    precio: 450,
    precioTexto: 'Cotización según RX',
    sede: 'La Perla',
    duracionAprox: '3 - 5 hrs',
    descripcion: 'Reparación de fracturas complejas, fijaciones óseas y reconstrucción con especialistas traumatólogos.',
    disponible: true,
    icono: 'fa-solid fa-bone'
  },

  // Consultas Médicas
  {
    id: 'SRV-009',
    nombre: 'Consulta Médica General & Evaluación Clínica',
    categoria: 'CONSULTAS',
    precio: 40,
    precioTexto: 'Tarifa según zona',
    sede: 'Todas las Sedes',
    duracionAprox: '30 - 45 min',
    descripcion: 'Revisión médica completa: auscultación cardíaca, signos vitales, ojos, oídos, piel y peso.',
    disponible: true,
    icono: 'fa-solid fa-heart-pulse'
  },
  {
    id: 'SRV-010',
    nombre: 'Planes de Vacunación (Séxtuple / Antirrábica)',
    categoria: 'CONSULTAS',
    precio: 50,
    precioTexto: 'S/ 50.00 por dosis',
    sede: 'Todas las Sedes',
    duracionAprox: '20 min',
    descripcion: 'Vacunas importadas con carnet oficial del Colegio Médico Veterinario del Perú.',
    disponible: true,
    icono: 'fa-solid fa-shield-virus'
  },
  {
    id: 'SRV-011',
    nombre: 'Ecografía Abdominal Diagnóstica de Alta Resolución',
    categoria: 'CONSULTAS',
    precio: 85,
    precioTexto: 'S/ 85.00',
    sede: 'San Miguel',
    duracionAprox: '30 min',
    descripcion: 'Exploración de órganos internos con ecógrafo Doppler color e informe médico digitalizado.',
    disponible: true,
    icono: 'fa-solid fa-laptop-medical'
  },

  // Movilidad
  {
    id: 'SRV-012',
    nombre: 'Traslado Domiciliario Zona 1 (Callao / La Perla)',
    categoria: 'MOVILIDAD',
    precio: 20,
    precioTexto: 'Tarifa según zona',
    sede: 'La Perla',
    duracionAprox: 'Por distancia',
    descripcion: 'Recojo y retorno de mascota puerta a puerta en unidad móvil climatizada y desinfectada.',
    disponible: true,
    icono: 'fa-solid fa-van-shuttle'
  },
  {
    id: 'SRV-013',
    nombre: 'Traslado Domiciliario Zona 2 (San Miguel / Magdalena)',
    categoria: 'MOVILIDAD',
    precio: 25,
    precioTexto: 'Tarifa según zona',
    sede: 'San Miguel',
    duracionAprox: 'Por distancia',
    descripcion: 'Recojo seguro y retorno para servicios de grooming, cirugías o consultas médicas.',
    disponible: true,
    icono: 'fa-solid fa-truck-pickup'
  }
];

@Injectable({
  providedIn: 'root'
})
export class ServiciosAdminService {
  private serviciosSubject = new BehaviorSubject<ServicioVeterinario[]>([]);
  public servicios$: Observable<ServicioVeterinario[]> = this.serviciosSubject.asObservable();
  private internalSync = inject(SupabaseInternalService);

  constructor() {
    this.cargarServicios();
    this.internalSync.onSyncNeeded$.subscribe((ent) => {
      if (ent === 'servicios_veterinaria' || ent === 'all') {
        this.cargarServicios();
      }
    });
  }

  /**
   * Carga los servicios desde Supabase o localStorage con respaldo de catálogo base
   */
  async cargarServicios(): Promise<ServicioVeterinario[]> {
    try {
      const { data, error } = await supabase
        .from('servicios_veterinaria')
        .select('*')
        .order('nombre', { ascending: true });

      if (!error && data) {
        const list = data
          .map((d: any) => ({
            id: d.id,
            nombre: d.nombre,
            categoria: d.categoria,
            precio: Number(d.precio) || 0,
            precioTexto: d.precio_texto || (d.precio ? `S/ ${Number(d.precio).toFixed(2)}` : 'Tarifa según zona'),
            sede: d.sede || 'Todas las Sedes',
            duracionAprox: d.duracion_aprox || '',
            descripcion: d.descripcion || '',
            disponible: d.disponible !== false,
            icono: d.icono || 'fa-solid fa-paw',
            imagen: d.imagen || 'banner_servicios.jpg',
            createdAt: d.created_at,
            updatedAt: d.updated_at
          }))
          .filter(s => s && s.nombre && !esProductoFisico(s.nombre) && esCategoriaServicioValida(s.categoria));

        this.saveLocales(list);
        this.serviciosSubject.next(list);
        return list;
      }
    } catch (e) {
      console.warn('Error cargando servicios desde Supabase:', e);
    }

    let list = this.getLocales();
    list = list.filter(s => s && s.nombre && !esProductoFisico(s.nombre) && esCategoriaServicioValida(s.categoria));
    this.serviciosSubject.next(list);
    return list;
  }

  getServiciosSnapshot(): ServicioVeterinario[] {
    return this.serviciosSubject.getValue();
  }

  async addServicio(servicio: Partial<ServicioVeterinario>): Promise<ServicioVeterinario> {
    const list = this.getLocales();
    const nuevo: ServicioVeterinario = {
      id: 'SRV-' + Date.now().toString(36).toUpperCase(),
      nombre: servicio.nombre?.trim() || 'Nuevo Servicio',
      categoria: servicio.categoria || 'GROOMING',
      precio: Number(servicio.precio) || 0,
      precioTexto: servicio.precioTexto || (servicio.precio ? `S/ ${Number(servicio.precio).toFixed(2)}` : 'Tarifa según zona'),
      sede: servicio.sede || 'Todas las Sedes',
      duracionAprox: servicio.duracionAprox || '',
      descripcion: servicio.descripcion?.trim() || '',
      disponible: servicio.disponible !== false,
      icono: servicio.icono || this.getIconoPorCategoria(servicio.categoria || 'GROOMING'),
      createdAt: new Date().toISOString()
    };

    list.unshift(nuevo);
    this.saveLocales(list);
    this.serviciosSubject.next(list);

    // Guardar en Supabase opcionalmente
    try {
      await supabase.from('servicios_veterinaria').insert([{
        id: String(nuevo.id),
        nombre: nuevo.nombre,
        categoria: nuevo.categoria,
        precio: nuevo.precio,
        precio_texto: nuevo.precioTexto,
        sede: nuevo.sede,
        duracion_aprox: nuevo.duracionAprox,
        descripcion: nuevo.descripcion,
        disponible: nuevo.disponible,
        icono: nuevo.icono
      }]);
      this.internalSync.notifyChange('servicios_veterinaria');
    } catch {}

    return nuevo;
  }

  async updateServicio(id: string | number, cambios: Partial<ServicioVeterinario>): Promise<void> {
    const list = this.getLocales();
    const index = list.findIndex(s => String(s.id) === String(id));
    if (index !== -1) {
      list[index] = { ...list[index], ...cambios, updatedAt: new Date().toISOString() };
      this.saveLocales(list);
      this.serviciosSubject.next(list);
    }

    try {
      await supabase.from('servicios_veterinaria').update({
        nombre: cambios.nombre,
        categoria: cambios.categoria,
        precio: cambios.precio,
        precio_texto: cambios.precioTexto,
        sede: cambios.sede,
        duracion_aprox: cambios.duracionAprox,
        descripcion: cambios.descripcion,
        disponible: cambios.disponible,
        icono: cambios.icono,
        updated_at: new Date().toISOString()
      }).eq('id', String(id));
      this.internalSync.notifyChange('servicios_veterinaria');
    } catch {}
  }

  async deleteServicio(id: string | number): Promise<void> {
    const list = this.getLocales().filter(s => String(s.id) !== String(id));
    this.saveLocales(list);
    this.serviciosSubject.next(list);

    try {
      await supabase.from('servicios_veterinaria').delete().eq('id', String(id));
      this.internalSync.notifyChange('servicios_veterinaria');
    } catch {}
  }

  /**
   * Siembra masiva desde Excel o restauración de catálogo
   */
  async seedServiciosFromExcel(listaPersonalizada?: ServicioVeterinario[]): Promise<number> {
    const origen = listaPersonalizada && listaPersonalizada.length > 0 
      ? listaPersonalizada 
      : [...SEED_SERVICIOS_DEFAULT];

    // Depuración estricta: asegurar que ningún producto físico ingrese a la BD de servicios
    const listaAInsertar = origen.filter(s => s && s.nombre && !esProductoFisico(s.nombre) && esCategoriaServicioValida(s.categoria));

    this.saveLocales(listaAInsertar);
    this.serviciosSubject.next(listaAInsertar);

    try {
      for (const s of listaAInsertar) {
        await supabase.from('servicios_veterinaria').upsert({
          id: String(s.id),
          nombre: s.nombre,
          categoria: s.categoria,
          precio: s.precio,
          precio_texto: s.precioTexto,
          sede: s.sede,
          duracion_aprox: s.duracionAprox,
          descripcion: s.descripcion,
          disponible: s.disponible,
          icono: s.icono
        });
      }
    } catch {}

    return listaAInsertar.length;
  }

  /**
   * URL Oficial del Google Sheet de Servicios Veterinarios AI Pets
   */
  readonly DEFAULT_GOOGLE_SHEETS_URL = 'https://docs.google.com/spreadsheets/d/1cMerIJski4w237FZfeX8GU1LMd-2DLzt_GGsTrE9vbM/edit?usp=sharing';

  /**
   * Extrae el ID del Google Spreadsheet desde cualquier formato de URL
   */
  extractGoogleSheetId(url: string): string | null {
    if (!url) return null;
    const match = url.match(/\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : null;
  }

  /**
   * Descarga el CSV desde el Google Sheet público
   */
  async fetchGoogleSheetCSV(sheetUrl: string = this.DEFAULT_GOOGLE_SHEETS_URL): Promise<string> {
    const sheetId = this.extractGoogleSheetId(sheetUrl) || '1cMerIJski4w237FZfeX8GU1LMd-2DLzt_GGsTrE9vbM';
    const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv`;
    const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;

    try {
      const resp = await fetch(gvizUrl);
      if (resp.ok) {
        return await resp.text();
      }
    } catch (e) {
      console.warn('Fallo gviz URL, intentando export directo:', e);
    }

    const respExport = await fetch(exportUrl);
    if (!respExport.ok) {
      throw new Error(`No se pudo acceder al Google Sheet (Status: ${respExport.status}). Verifica que el enlace tenga permisos de lectura "Cualquier persona con el enlace".`);
    }
    return await respExport.text();
  }

  /**
   * Parsea un texto CSV de la veterinaria (Google Sheets o archivo local)
   * y lo convierte en Servicios Veterinarios catalogados
   */
  parseCSVToServicios(csvText: string): ServicioVeterinario[] {
    if (!csvText || !csvText.trim()) return [];

    const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
    if (lines.length <= 1) return [];

    // Parsear fila respetando comillas
    const parseRow = (line: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' || char === '“' || char === '”') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result.map(val => val.replace(/^["“]|["”]$/g, '').trim());
    };

    const header = parseRow(lines[0]).map(h => h.toLowerCase());
    const idxNombre = header.findIndex(h => h.includes('nombre') || h.includes('servicio') || h.includes('producto'));
    const idxLinea = header.findIndex(h => h.includes('línea') || h.includes('linea'));
    const idxCategoria = header.findIndex(h => h.includes('categoría') || h.includes('categoria'));
    const idxSubcategoria = header.findIndex(h => h.includes('subcategoría') || h.includes('subcategoria'));
    const idxPrecio = header.findIndex(h => h.includes('precio') || h.includes('tarifa') || h.includes('venta'));
    const idxEstado = header.findIndex(h => h.includes('estado') || h.includes('disponible'));

    const servicios: ServicioVeterinario[] = [];
    let idCounter = 1;

    for (let i = 1; i < lines.length; i++) {
      const cols = parseRow(lines[i]);
      if (cols.length === 0) continue;

      const rawNombre = idxNombre !== -1 && cols[idxNombre] ? cols[idxNombre] : cols[0];
      if (!rawNombre || rawNombre.length < 3) continue;

      const rawLinea = idxLinea !== -1 && cols[idxLinea] ? cols[idxLinea].toUpperCase() : '';
      const rawCategoria = idxCategoria !== -1 && cols[idxCategoria] ? cols[idxCategoria].toUpperCase() : '';
      const rawSubcat = idxSubcategoria !== -1 && cols[idxSubcategoria] ? cols[idxSubcategoria].toUpperCase() : '';
      const rawPrecio = idxPrecio !== -1 && cols[idxPrecio] ? cols[idxPrecio] : '';
      const rawEstado = idxEstado !== -1 && cols[idxEstado] ? cols[idxEstado].toLowerCase() : 'activo';

      // Filtrar items físicos de PET SHOP que no sean peluquería o clínica
      if (rawLinea.includes('PET SHOP') && !rawCategoria.includes('PELUQUER') && !rawNombre.toUpperCase().includes('BAÑO') && !rawNombre.toUpperCase().includes('CORTE')) {
        continue;
      }

      // Filtrar productos comerciales físicos (shampoos en pomo/bolsa, acondicionadores, etc.)
      if (esProductoFisico(rawNombre)) {
        continue;
      }

      // Clasificación de Categoría Veterinaria
      let categoria: 'GROOMING' | 'CIRUGIAS' | 'CONSULTAS' | 'MOVILIDAD' = 'CONSULTAS';
      const textCombined = `${rawNombre} ${rawLinea} ${rawCategoria} ${rawSubcat}`.toUpperCase();

      if (textCombined.includes('PELUQUER') || textCombined.includes('BAÑO') || textCombined.includes('CORTE') || textCombined.includes('DESLANADO') || textCombined.includes('HIGIÉNICO') || textCombined.includes('HIGIENICO') || textCombined.includes('UÑA') || textCombined.includes('OIDO') || textCombined.includes('OÍDO')) {
        categoria = 'GROOMING';
      } else if (textCombined.includes('CIRUG') || textCombined.includes('ESTERILIZA') || textCombined.includes('ANESTESIA') || textCombined.includes('QUIRÚRG') || textCombined.includes('MASTECTOMIA') || textCombined.includes('SONDEO') || textCombined.includes('URETROTOMIA') || textCombined.includes('PROFILAXIS') || textCombined.includes('OTOHEMATOMA')) {
        categoria = 'CIRUGIAS';
      } else if (textCombined.includes('MOVILIDAD') || textCombined.includes('TRASLADO') || textCombined.includes('AMBULANCIA') || textCombined.includes('TRANSPORTE')) {
        categoria = 'MOVILIDAD';
      } else {
        categoria = 'CONSULTAS';
      }

      // Parseo de Precio: '1.800,00' -> 1800, '45,00' -> 45
      let precioNum = 0;
      if (rawPrecio) {
        // Remover puntos de miles y reemplazar coma por punto
        const cleanPrice = rawPrecio.replace(/\./g, '').replace(',', '.').replace(/[^0-9.]/g, '');
        precioNum = parseFloat(cleanPrice) || 0;
      }

      const precioTexto = precioNum > 0 ? `S/ ${precioNum.toFixed(2)}` : 'Tarifa según zona';

      // Duración aproximada sugerida
      let duracion = '45 min';
      if (categoria === 'GROOMING') {
        duracion = rawNombre.toUpperCase().includes('CORTE') ? '1 hr 30 min' : '50 min';
      } else if (categoria === 'CIRUGIAS') {
        duracion = '2 - 3 hrs';
      } else if (categoria === 'CONSULTAS') {
        duracion = '30 - 45 min';
      } else if (categoria === 'MOVILIDAD') {
        duracion = 'Según distancia';
      }

      // Estado activo/disponible
      const disponible = !rawEstado.includes('inactiv') && !rawEstado.includes('bloquead') && !rawEstado.includes('baja');

      servicios.push({
        id: `SRV-EXCEL-${String(idCounter++).padStart(3, '0')}`,
        nombre: rawNombre,
        categoria: categoria,
        precio: precioNum,
        precioTexto: precioTexto,
        sede: 'Todas las Sedes',
        duracionAprox: duracion,
        descripcion: `${rawCategoria || 'Servicio veterinario'} ${rawSubcat ? '- ' + rawSubcat : ''}. Atención con equipo médico y estilistas especializados de AI Pets.`,
        disponible: disponible,
        icono: this.getIconoPorCategoria(categoria)
      });
    }

    return servicios;
  }

  private getLocales(): ServicioVeterinario[] {
    try {
      const raw = localStorage.getItem(SERVICIOS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private saveLocales(list: ServicioVeterinario[]): void {
    try {
      localStorage.setItem(SERVICIOS_STORAGE_KEY, JSON.stringify(list));
    } catch {}
  }

  private getIconoPorCategoria(cat: string): string {
    switch (cat.toUpperCase()) {
      case 'GROOMING': return 'fa-solid fa-scissors';
      case 'CIRUGIAS': return 'fa-solid fa-stethoscope';
      case 'CONSULTAS': return 'fa-solid fa-heart-pulse';
      case 'MOVILIDAD': return 'fa-solid fa-van-shuttle';
      default: return 'fa-solid fa-paw';
    }
  }
}

