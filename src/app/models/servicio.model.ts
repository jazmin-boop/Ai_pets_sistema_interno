export interface ServicioVeterinario {
  id: string | number;
  nombre: string;
  categoria: 'GROOMING' | 'CIRUGIAS' | 'CONSULTAS' | 'MOVILIDAD' | string;
  precio: number;
  precioTexto?: string;
  sede: string; // 'Todas las Sedes' | 'La Perla' | 'San Miguel' | 'San José'
  duracionAprox?: string;
  descripcion?: string;
  disponible: boolean;
  icono?: string;
  imagen?: string;
  createdAt?: string;
  updatedAt?: string;
}

