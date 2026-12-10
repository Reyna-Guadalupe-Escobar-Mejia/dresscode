import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { actualizarPrenda, type DatosFicha } from '../servicios/prendas';
import { Encabezado } from '../componentes/comunes';
import { FichaForm } from '../componentes/FichaForm';
import type { Prenda } from '../tipos';

export function PrendaEditar() {
  const { id } = useParams();
  const nav = useNavigate();
  const avisar = useApp((s) => s.avisar);
  const [datos, setDatos] = useState<DatosFicha | null>(null);

  useEffect(() => {
    db.prendas.get(id!).then((p?: Prenda) => {
      if (!p) return;
      const { id: _i, creadaEn: _c, editadaEn: _e, imagenOriginalId: _o, imagenLimpiaId: _l, miniaturaId: _m,
        limpiadaConIA: _ia, usosDesdeLavado: _u, vecesUsada: _v, ultimoUso: _uu, ...resto } = p;
      setDatos(resto);
    });
  }, [id]);

  if (!datos) return <div className="pantalla sin-tabs" />;
  return (
    <div className="pantalla sin-tabs">
      <Encabezado titulo="Editar prenda" atras />
      <FichaForm datos={datos} onCambio={setDatos} />
      <button className="btn primario bloque" onClick={async () => {
        await actualizarPrenda(id!, { ...datos, nombre: datos.nombre.trim() || 'Prenda' });
        avisar('Cambios guardados');
        nav(-1);
      }}>Guardar cambios</button>
    </div>
  );
}
