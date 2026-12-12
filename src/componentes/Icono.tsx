/** Íconos de línea propios (trazo = currentColor) para que todo combine con el estilo. */
const P: Record<string, React.ReactNode> = {
  armario: <><path d="M12 5.5a1.8 1.8 0 1 1 1.8 1.8c-.9 0-1.8.6-1.8 1.5v.7" /><path d="M12 9.5 3.5 15.2c-.9.6-.5 2 .6 2h15.8c1.1 0 1.5-1.4.6-2L12 9.5Z" /></>,
  vestidor: <><path d="M6 21V9a6 6 0 0 1 12 0v12" /><path d="M4 21h16" /><path d="M9.5 8.5c.6-1 1.5-1.6 2.5-1.6" /></>,
  corazon: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />,
  semana: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  mas: <><circle cx="5.5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18.5" cy="12" r="1.3" /></>,
  buscar: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>,
  filtros: <><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>,
  mas_simple: <path d="M12 5v14M5 12h14" />,
  camara: <><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-8Z" /><circle cx="12" cy="12.5" r="3.5" /></>,
  galeria: <><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="m20 16-4.5-4.5L7 19.5" /></>,
  girar: <><path d="M20 12a8 8 0 1 1-2.4-5.7" /><path d="M20 4v4.5h-4.5" /></>,
  atras: <path d="M15 5 8 12l7 7" />,
  editar: <><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></>,
  basura: <><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" /></>,
  cesta: <><path d="M3.5 10h17l-1.8 9.2a1.5 1.5 0 0 1-1.5 1.3H6.8a1.5 1.5 0 0 1-1.5-1.3L3.5 10Z" /><path d="M8 10 11 4M16 10l-3-6M9 14v3M12 14v3M15 14v3" /></>,
  carrito: <><path d="M3 4h2.5l2.2 11h10.6l2-8H6.5" /><circle cx="9" cy="19" r="1.4" /><circle cx="17" cy="19" r="1.4" /></>,
  diario: <><path d="M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v15.5H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5Z" /><path d="M8.5 8h6M8.5 11.5h6" /></>,
  inspiracion: <path d="M12 3.5 14 9.5l6 2-6 2-2 6-2-6-6-2 6-2 2-6Z" />,
  secciones: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>,
  ajustes: <><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" /></>,
  flecha: <path d="m9 5 7 7-7 7" />,
  cerrar: <path d="M6 6l12 12M18 6 6 18" />,
  subir: <path d="M12 19V5M6 11l6-6 6 6" />,
  bajar: <path d="M12 5v14M6 13l6 6 6-6" />,
  compartir: <><path d="M12 15V3.5M8 7.5l4-4 4 4" /><path d="M7 10.5H6A1.5 1.5 0 0 0 4.5 12v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1" /></>,
  destello: <path d="M12 4c.6 4.3 3.7 7.4 8 8-4.3.6-7.4 3.7-8 8-.6-4.3-3.7-7.4-8-8 4.3-.6 7.4-3.7 8-8Z" />,
  candado: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  candado_abierto: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 7.6-1.7" /></>,
  dado: <><rect x="4" y="4" width="16" height="16" rx="4" /><circle cx="9" cy="9" r="1.1" fill="currentColor" /><circle cx="15" cy="15" r="1.1" fill="currentColor" /><circle cx="15" cy="9" r="1.1" fill="currentColor" /><circle cx="9" cy="15" r="1.1" fill="currentColor" /></>,
  agrandar: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2M11 8v6M8 11h6" /></>,
  achicar: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2M8 11h6" /></>,
  girar_izq: <><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4.5h4.5" /></>,
  adelante: <><rect x="8" y="8" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity=".25" /><path d="M4 15V6a2 2 0 0 1 2-2h9" /></>,
  atras_capa: <><rect x="4" y="4" width="12" height="12" rx="2.5" /><path d="M20 9v9a2 2 0 0 1-2 2H9" /></>,
  persona: <><circle cx="12" cy="6.5" r="3" /><path d="M7 21v-6a5 5 0 0 1 10 0v6M9 13.5 12 17l3-3.5" /></>,
  copiar: <><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  paleta: <><path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.3 0 1.9-.9 1.6-2-.4-1.5.6-2.6 2-2.6h1.6a3.3 3.3 0 0 0 3.3-3.3C20.5 7.6 16.7 3.5 12 3.5Z" /><circle cx="8" cy="11" r="1.2" fill="currentColor" /><circle cx="11" cy="7.5" r="1.2" fill="currentColor" /><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" /></>,
  izquierda: <path d="M15 5 8 12l7 7" />,
  seleccionar: <><circle cx="12" cy="12" r="8.5" /><path d="m8.3 12.2 2.5 2.5 5-5.2" /></>,
  derecha: <path d="m9 5 7 7-7 7" />,
  ubicacion: <><path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></>,
};

export function Icono({ nombre, relleno = false, className }: { nombre: keyof typeof P | string; relleno?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill={relleno ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.7}
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {P[nombre]}
    </svg>
  );
}
