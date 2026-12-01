import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { editarAtencionSchema, MENSAJES, LIMITE_TEXTO, limpiarTextoLibre } from '@clinica/shared';
import { atencionApi, tarifarioApi, type ResultadoEdicion } from '../api/recursos';
import { PiezaDental, textoPieza } from '../components/PiezaDental';
import { BotonAccion, Contador } from '../components/Interaccion';
import { InsumosAtencion, consumoEfectivo, type AjusteInsumos } from '../components/InsumosAtencion';
import { FranjaPaciente, SeccionAtencion } from '../components/PanelAtencion';
import { calcularConsumo } from '../components/TablaInsumos';
import { fechaPE, mensajeError, solesPE } from '../formato';

interface Linea {
  clave: number;
  tratamientoId: number | '';
  piezaDental?: string;
}
let siguienteClave = 1;

/** Corregir una atención ya registrada (solo su odontólogo). Queda la versión anterior en el historial. */
export default function EditarAtencion() {
  const navigate = useNavigate();
  const { atencionId } = useParams();
  const id = Number(atencionId);
  const qc = useQueryClient();
  const atencion = useQuery({ queryKey: ['atencion', id], queryFn: () => atencionApi.ver(id), retry: false });
  const tarifario = useQuery({ queryKey: ['tarifario-activo'], queryFn: () => tarifarioApi.listar({ activo: '1' }) });

  const [diagnostico, setDiagnostico] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [resultado, setResultado] = useState<ResultadoEdicion | null>(null);
  const [ajuste, setAjuste] = useState<AjusteInsumos>(null);
  const [motivoInsumos, setMotivoInsumos] = useState('');
  // catálogo de insumos: lo pide «Ver y ajustar insumos» al abrirse; aquí solo se lee lo que ya se trajo (sin pedirlo)
  const catalogo = useQuery({ queryKey: ['insumos-para-atencion'], queryFn: atencionApi.insumos, enabled: false });

  useEffect(() => {
    if (!atencion.data) return;
    setDiagnostico(atencion.data.diagnostico);
    setObservaciones(atencion.data.observaciones ?? '');
    setLineas(atencion.data.tratamientos.map((t) => ({ clave: siguienteClave++, tratamientoId: t.tratamientoId, piezaDental: t.piezaDental ?? undefined })));
  }, [atencion.data]);

  // Se ofrecen los activos del tarifario y los que ya tenía la atención (aunque luego se hayan desactivado)
  const opciones = useMemo(() => {
    const m = new Map((tarifario.data ?? []).map((t) => [t.id, { id: t.id, nombre: t.nombre, precio: t.precio }]));
    for (const t of atencion.data?.tratamientos ?? []) if (!m.has(t.tratamientoId)) m.set(t.tratamientoId, { id: t.tratamientoId, nombre: t.nombre, precio: t.precio });
    return [...m.values()];
  }, [tarifario.data, atencion.data]);
  const cobrada = !!atencion.data?.cobrada;
  const porId = useMemo(() => new Map((tarifario.data ?? []).map((t) => [t.id, t])), [tarifario.data]);
  const elegidos = lineas.map((l) => (l.tratamientoId ? porId.get(l.tratamientoId) : undefined));
  // Lo que ya se descontó (vuelve al stock al calcular «Queda»)
  const yaDescontado = useMemo(() => new Map((atencion.data?.insumos ?? []).map((x) => [x.insumoId, Number(x.cantidad)])), [atencion.data]);
  // Si al registrarla se ajustaron los insumos, se parte de lo que realmente se usó
  useEffect(() => {
    if (!atencion.data?.insumos || !tarifario.data) return;
    const base = calcularConsumo(atencion.data.tratamientos.map((t) => tarifario.data.find((x) => x.id === t.tratamientoId)));
    const real = atencion.data.insumos;
    const igual = base.length === real.length && base.every((b) => real.some((r) => r.insumoId === b.insumoId && Number(r.cantidad) === Math.round(b.cantidad * 100) / 100));
    setAjuste(igual ? null : real.map((r) => ({ insumoId: r.insumoId, cantidad: String(Number(r.cantidad)) })));
  }, [atencion.data, tarifario.data]);

  const guardar = useMutation({
    mutationFn: (d: Parameters<typeof atencionApi.editar>[1]) => atencionApi.editar(id, d),
    onSuccess: (r) => {
      setResultado(r);
      for (const k of ['historial', 'mis-citas-od', 'atencion', 'tarifario-activo', 'insumos-para-atencion']) qc.invalidateQueries({ queryKey: [k] });
    },
  });
  const actualizar = (clave: number, cambio: Partial<Linea>) => setLineas((ls) => ls.map((l) => (l.clave === clave ? { ...l, ...cambio } : l)));

  function enviar(e: FormEvent) {
    e.preventDefault();
    const v = editarAtencionSchema.safeParse({
      diagnostico,
      observaciones: observaciones || undefined,
      motivo,
      tratamientos: lineas.filter((l) => l.tratamientoId).map((l) => ({ tratamientoId: Number(l.tratamientoId), piezaDental: l.piezaDental })),
      ...(ajuste && !cobrada ? { insumos: consumoEfectivo(elegidos, ajuste), motivoInsumos: motivoInsumos || undefined } : {}),
    });
    if (!v.success) {
      const c: Record<string, string> = {};
      for (const i of v.error.issues) c[i.path.join('.')] ??= i.message;
      return setErrores(c);
    }
    setErrores({});
    guardar.mutate(v.data);
  }

  if (atencion.isLoading) return <p className="text-muted">Cargando…</p>;
  if (atencion.isError || !atencion.data) {
    return <div className="alert alert-warning">{atencion.isError ? mensajeError(atencion.error) : MENSAJES.ATENCION_NO_EDITABLE} <Link to="/atencion">Volver</Link></div>;
  }
  const a = atencion.data;

  if (resultado) {
    return (
      <div className="tarjeta">
        <h1 className="h5">Atención corregida</h1>
        <p>La versión anterior quedó guardada en el historial clínico de {a.paciente.nombres} {a.paciente.apellidos}, con el motivo indicado.</p>
        {resultado.insumos.length > 0 && (
          <>
            <h2 className="h6">Stock corregido</h2>
            <ul className="small">
              {resultado.insumos.map((i) => (
                <li key={i.insumo}>
                  {i.insumo}: {Number(i.cantidad) > 0 ? `+${Number(i.cantidad)} (devuelto)` : `${Number(i.cantidad)} (descontado)`} {i.unidad} · quedan {Number(i.saldo)}
                </li>
              ))}
            </ul>
          </>
        )}
        {resultado.alertas.length > 0 && <div className="alert alert-warning">Stock mínimo alcanzado: {resultado.alertas.join(', ')}.</div>}
        <div className="d-flex gap-2">
          <Link to="/atencion/registrar" className="btn btn-acento">Volver a Registrar atención</Link>
          <Link to={`/historial?paciente=${a.paciente.id}`} className="btn btn-outline-secondary">Ver historial</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <h1 className="h4 mb-0">Editar atención</h1>
        <button type="button" className="btn btn-outline-secondary btn-sm btn-regresar" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/atencion/registrar'))}><span aria-hidden="true">←</span> Regresar</button>
      </div>
      <FranjaPaciente nombre={`${a.paciente.nombres} ${a.paciente.apellidos}`} dni={a.paciente.dni} hora={`${fechaPE(a.fecha)} ${a.hora}`} motivo={a.motivo} alergias={a.paciente.alergias} />
      {cobrada && <div className="alert alert-info small">Esta atención ya fue cobrada: solo puede corregir el diagnóstico y las observaciones. Para cambiar los tratamientos o los insumos, pida en caja que anulen el comprobante.</div>}

      <form onSubmit={enviar} noValidate style={{ maxWidth: 760 }}>
        <SeccionAtencion n={1} titulo="Diagnóstico" obligatorio>
          <label htmlFor="diagnostico" className="visually-hidden">Diagnóstico</label>
          <textarea id="diagnostico" rows={2} className={`form-control ${errores.diagnostico ? 'is-invalid' : ''}`} value={diagnostico} maxLength={LIMITE_TEXTO.diagnostico} onChange={(e) => setDiagnostico(limpiarTextoLibre(e.target.value, LIMITE_TEXTO.diagnostico))} />
          <div className="invalid-feedback">{errores.diagnostico}</div>
          <Contador valor={diagnostico} max={LIMITE_TEXTO.diagnostico} />
        </SeccionAtencion>

        <SeccionAtencion n={2} titulo="Tratamientos" obligatorio>
          {errores.tratamientos && <div className="text-danger small mb-2">{errores.tratamientos}</div>}
          {lineas.map((l, n) => (
            <div className="linea-tratamiento" key={l.clave}>
              <div className="d-flex gap-2 align-items-center mb-2">
                <select aria-label={`Tratamiento ${n + 1}`} className="form-select" value={l.tratamientoId} disabled={cobrada} onChange={(e) => actualizar(l.clave, { tratamientoId: e.target.value ? Number(e.target.value) : '' })}>
                  <option value="">Seleccione…</option>
                  {opciones.map((t) => (
                    <option key={t.id} value={t.id}>{t.nombre} — {solesPE(t.precio)}</option>
                  ))}
                </select>
                {!cobrada && lineas.length > 1 && (
                  <button type="button" className="btn btn-outline-secondary" aria-label={`Quitar tratamiento ${n + 1}`} title="Quitar tratamiento" onClick={() => setLineas((ls) => ls.filter((x) => x.clave !== l.clave))}>✕</button>
                )}
              </div>
              {!cobrada ? (
                <PiezaDental plegable valor={l.piezaDental} onCambiar={(p) => actualizar(l.clave, { piezaDental: p })} />
              ) : (
                <div className="small text-muted">{l.piezaDental ? textoPieza(l.piezaDental) : 'Sin pieza específica (tratamiento general)'}</div>
              )}
            </div>
          ))}
          {!cobrada && (
            <button type="button" className="btn btn-sm btn-outline-secondary mt-2" onClick={() => setLineas((ls) => [...ls, { clave: siguienteClave++, tratamientoId: '' }])}>
              + Agregar otro tratamiento
            </button>
          )}
          {!cobrada && <p className="small text-muted mt-2 mb-0">Si cambia los tratamientos o los insumos, el stock se corrige solo con la diferencia. Los tratamientos que se mantienen conservan su precio.</p>}
        </SeccionAtencion>

        <SeccionAtencion n={3} titulo="Observaciones" opcional>
          <label htmlFor="observaciones" className="visually-hidden">Observaciones</label>
          <textarea id="observaciones" rows={2} className={`form-control ${errores.observaciones ? 'is-invalid' : ''}`} value={observaciones} maxLength={LIMITE_TEXTO.observaciones} onChange={(e) => setObservaciones(limpiarTextoLibre(e.target.value, LIMITE_TEXTO.observaciones))} />
          <div className="invalid-feedback">{errores.observaciones}</div>
          <Contador valor={observaciones} max={LIMITE_TEXTO.observaciones} />
        </SeccionAtencion>

        <SeccionAtencion n={4} titulo="Resumen y guardar">
          {!cobrada && (
            <div className="mb-3 pb-3 border-bottom">
              <InsumosAtencion tratamientos={elegidos} ajuste={ajuste} onAjuste={setAjuste} motivo={motivoInsumos} onMotivo={setMotivoInsumos} yaDescontado={yaDescontado} error={errores.insumos ?? errores.motivoInsumos} />
            </div>
          )}
          <label htmlFor="motivo" className="form-label obligatorio">Motivo de la corrección</label>
          <input id="motivo" maxLength={LIMITE_TEXTO.motivo} className={`form-control ${errores.motivo ? 'is-invalid' : ''}`} placeholder="p. ej. Me equivoqué de pieza" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <div className="invalid-feedback">{errores.motivo}</div>
          {guardar.isError && <div className="alert alert-danger mt-3" role="alert">{mensajeError(guardar.error)}</div>}
          <BotonAccion type="submit" className="btn btn-acento w-100 mt-3" mutacion={guardar}>Guardar corrección</BotonAccion>
        </SeccionAtencion>
      </form>
    </>
  );
}
