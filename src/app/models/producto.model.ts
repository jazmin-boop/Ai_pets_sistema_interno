export interface Producto {
  id: string | number;
  nombre: string;
  precio: number;
  categoria?: string;
  stock: number;
  disponible: boolean;
  imagen: string;
  descripcion?: string;
  oferta?: boolean;
  descuento?: number;
  destacado?: boolean;
  marca?: string;
  fechaVencimiento?: string;
  createdAt?: string;
  updatedAt?: string;
}
