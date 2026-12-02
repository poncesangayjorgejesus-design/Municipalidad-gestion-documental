import { useEffect, useRef, useState } from 'react';

const ruta = '/api/personal/curriculos/lotes';
const estados = {
  coincide: { nombre: 'Pasan el filtro', color: 'text-bg-success' },
  parcial: { nombre: 'Coincidencia parcial', color: 'text-bg-warning' },
  sin_coincidencias: { nombre: 'Sin coincidencias', color: 'text-bg-light' },
  sin_texto: { nombre: 'Revisión manual', color: 'text-bg-secondary' },
};

const ordenEstados = Object.keys(estados);

function errorLocal(respuesta, contenido) {
  if (respuesta.status === 413) return 'El PDF supera el límite de 5 MB.';
  return contenido?.mensaje || 'No se pudo completar la operación.';
}

function Resultados({ resultado, alAbrirPostulacion }) {
  const [filtro, setFiltro] = useState('coincide');
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(1);
  const { archivos, lote } = resultado;
  const total = archivos.length;
  const coincidencias = archivos.filter((a) => a.estado === 'coincide').length;
  const parciales = archivos.filter((a) => a.estado === 'parcial').length;
  const sinCoincidencias = archivos.filter((a) => a.estado === 'sin_coincidencias').length;
  const termino = busqueda.trim().toLowerCase();
  const filtrados = archivos.filter((a) => (!filtro || a.estado === filtro)
    && (a.nombre.toLowerCase().includes(termino) || a.codigo?.includes(termino)))
    .sort((a, b) => ordenEstados.indexOf(a.estado) - ordenEstados.indexOf(b.estado)
      || a.faltantes - b.faltantes || b.coincidencias - a.coincidencias);
  const paginas = Math.max(1, Math.ceil(filtrados.length / 15));
  const paginaActual = Math.min(pagina, paginas);
  const visibles = filtrados.slice((paginaActual - 1) * 15, paginaActual * 15);

  return (
    <>
      <h3 className="h6 mt-4 mb-2">Resultados de {lote.nombre}</h3>
      <dl className="row row-cols-2 row-cols-lg-5 g-2 mb-3">
        {[
          ['Cargados', total, 'bg-body-tertiary'],
          ['Pasan el filtro', coincidencias, 'bg-success-subtle'],
          ['Parciales', parciales, 'bg-warning-subtle'],
          ['Sin coincidencias', sinCoincidencias, 'bg-body-tertiary'],
          ['Revisión manual', total - coincidencias - parciales - sinCoincidencias, 'bg-secondary-subtle'],
        ].map(([titulo, valor, color]) => (
          <div className="col" key={titulo}>
            <dt className={`rounded-top px-3 pt-2 small ${color}`}>{titulo}</dt>
            <dd className={`rounded-bottom px-3 pb-2 mb-0 fs-4 fw-semibold ${color}`}>{valor}</dd>
          </div>
        ))}
      </dl>

      <details className="mb-3">
        <summary>Criterios guardados para este lote</summary>
        <ul className="mt-2 mb-0">
          {lote.criterios.map((criterio, indice) => (
            <li key={indice}>
              <strong>{criterio.etiqueta}</strong> ({criterio.obligatorio ? 'obligatorio' : 'opcional'}) · {criterio.terminos.join(', ')}
            </li>
          ))}
        </ul>
      </details>

      <div className="row g-2 mb-3">
        <div className="col-sm-7">
          <label className="form-label" htmlFor="cv-buscar">Buscar archivo o código</label>
          <input
            className="form-control" id="cv-buscar" value={busqueda}
            onChange={(e) => { setBusqueda(e.target.value); setPagina(1); }}
          />
        </div>
        <div className="col-sm-5">
          <label className="form-label" htmlFor="cv-filtro">Mostrar resultados</label>
          <select
            className="form-select" id="cv-filtro" value={filtro}
            onChange={(e) => { setFiltro(e.target.value); setPagina(1); }}
          >
            <option value="">Todos</option>
            {Object.entries(estados).map(([clave, item]) => (
              <option value={clave} key={clave}>{item.nombre}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="table-responsive">
        <table className="table align-middle mb-2">
          <thead className="table-light">
            <tr>
              <th scope="col">Currículo</th>
              <th scope="col">Resultado</th>
              <th scope="col">Palabras encontradas y faltantes</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((archivo) => (
              <tr key={archivo.id}>
                <th scope="row" className="text-break">
                  {archivo.nombre}
                  {archivo.estado === 'coincide' && archivo.codigo && (
                    <code className="d-block fw-normal">{archivo.codigo}</code>
                  )}
                </th>
                <td>
                  <span className={`badge ${estados[archivo.estado].color}`}>
                    {estados[archivo.estado].nombre}
                  </span>
                  {archivo.estado !== 'sin_texto' && (
                    <small className="d-block mt-1">{archivo.coincidencias} de {archivo.grupos.length} criterios</small>
                  )}
                </td>
                <td>
                  {archivo.estado === 'sin_texto' ? 'PDF sin texto suficiente. Verifica el original.' : (
                    <details>
                      <summary>{archivo.faltantes} obligatorios sin coincidencia</summary>
                      <ul className="small mb-0 mt-1 ps-3">
                        {archivo.grupos.map((grupo, i) => (
                          <li key={i}>
                            {grupo.etiqueta} · {grupo.encontrados.length
                              ? grupo.encontrados.join(', ')
                              : grupo.obligatorio ? 'Sin coincidencia (obligatorio)' : 'Sin coincidencia (opcional)'}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </td>
                <td>
                  <div className="d-flex flex-wrap gap-1">
                    <a className="btn btn-sm btn-outline-secondary" href={`${ruta}/documento/${archivo.id}/pdf`}>
                      PDF
                    </a>
                    {archivo.estado === 'coincide' && archivo.postulacion_id && (
                      <button
                        className="btn btn-sm btn-outline-primary" type="button"
                        onClick={() => alAbrirPostulacion(archivo.postulacion_id)}
                      >
                        Revisar
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!visibles.length && (
              <tr>
                <td colSpan={4} className="text-body-secondary">
                  {total > 0 && !coincidencias && filtro === 'coincide'
                    ? 'Ningún PDF pasó el filtro. Elige «Todos» para ver qué criterios faltaron.'
                    : 'No hay archivos para este filtro.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {paginas > 1 && (
        <nav className="d-flex align-items-center gap-2" aria-label="Páginas del lote">
          <button type="button" className="btn btn-sm btn-outline-secondary"
            disabled={paginaActual === 1} onClick={() => setPagina(paginaActual - 1)}>Anterior</button>
          <span className="small">{paginaActual} de {paginas}</span>
          <button type="button" className="btn btn-sm btn-outline-secondary"
            disabled={paginaActual === paginas} onClick={() => setPagina(paginaActual + 1)}>Siguiente</button>
        </nav>
      )}
    </>
  );
}

export default function FiltroCurriculos({ convocatorias, alVencerSesion, alAbrirPostulacion }) {
  const [convocatoria, setConvocatoria] = useState('');
  const [requisitos, setRequisitos] = useState([]);
  const [cargandoRequisitos, setCargandoRequisitos] = useState(false);
  const [errorRequisitos, setErrorRequisitos] = useState('');
  const [lotes, setLotes] = useState([]);
  const [resultado, setResultado] = useState(null);
  const [accion, setAccion] = useState('');
  const [error, setError] = useState('');
  const [progreso, setProgreso] = useState(null);
  const [informe, setInforme] = useState(null);
  const [versionResultados, setVersionResultados] = useState(0);
  const ciclo = useRef(null);

  useEffect(() => {
    const solicitud = new AbortController();
    ciclo.current = solicitud;
    async function cargarLotes() {
      try {
        const respuesta = await fetch(ruta, { signal: solicitud.signal });
        if (respuesta.status === 401) return alVencerSesion();
        const contenido = await respuesta.json().catch(() => null);
        if (!respuesta.ok || !contenido) throw new Error(errorLocal(respuesta, contenido));
        if (!solicitud.signal.aborted) setLotes(contenido);
      } catch (problema) {
        if (!solicitud.signal.aborted) setError(problema.message);
      }
    }
    cargarLotes();
    return () => solicitud.abort();
  }, [alVencerSesion]);

  useEffect(() => {
    if (!convocatoria) return;
    const solicitud = new AbortController();
    setCargandoRequisitos(true);
    setErrorRequisitos('');
    setRequisitos([]);

    async function cargarRequisitos() {
      try {
        const respuesta = await fetch(`${ruta}/requisitos/${convocatoria}`, { signal: solicitud.signal });
        if (respuesta.status === 401) return alVencerSesion();
        if (!respuesta.ok) throw new Error('No se pudieron consultar los requisitos de esta convocatoria.');
        const datos = await respuesta.json();
        if (!solicitud.signal.aborted) setRequisitos(datos);
      } catch (problema) {
        if (!solicitud.signal.aborted) setErrorRequisitos(problema.message);
      } finally {
        if (!solicitud.signal.aborted) setCargandoRequisitos(false);
      }
    }

    cargarRequisitos();
    return () => solicitud.abort();
  }, [convocatoria, alVencerSesion]);

  async function solicitar(url, opciones, solicitud) {
    const respuesta = await fetch(url, { ...opciones, signal: solicitud.signal });
    if (respuesta.status === 401) {
      alVencerSesion();
      throw new Error('La sesión del personal terminó.');
    }
    const contenido = await respuesta.json().catch(() => null);
    if (!respuesta.ok || !contenido) {
      const problema = new Error(errorLocal(respuesta, contenido));
      problema.status = respuesta.status;
      throw problema;
    }
    return contenido;
  }

  async function abrirLote(id) {
    setAccion('abriendo');
    setInforme(null);
    setError('');
    const solicitud = ciclo.current;
    try {
      setResultado(id ? await solicitar(`${ruta}/${id}`, {}, solicitud) : null);
    } catch (problema) {
      if (!solicitud.signal.aborted) setError(problema.message);
    } finally {
      if (!solicitud.signal.aborted) setAccion('');
    }
  }

  async function crearLote(evento) {
    evento.preventDefault();
    if (accion || cargandoRequisitos || errorRequisitos) return;
    const formulario = evento.currentTarget;
    const campos = new FormData(formulario);
    const separar = (valor) => String(valor || '').split(',').map((t) => t.trim()).filter(Boolean);
    const seleccion = requisitos.filter((requisito) => campos.has(`elegir-${requisito.id}`));
    const criterios = seleccion.map((requisito) => {
      const terminos = separar(campos.get(`terminos-${requisito.id}`));
      return {
        requisito_id: requisito.id,
        terminos: terminos.length ? terminos : [requisito.descripcion],
        obligatorio: !campos.has(`opcional-${requisito.id}`),
      };
    });
    const propios = separar(campos.get('palabras'));
    for (const termino of propios) {
      criterios.push({ etiqueta: termino, terminos: [termino], obligatorio: campos.has('obligatorias') });
    }

    setError('');
    setInforme(null);
    setAccion('creando');
    const solicitud = ciclo.current;
    try {
      const { id } = await solicitar(ruta, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ convocatoria_id: Number(convocatoria), nombre: campos.get('nombre'), criterios }),
      }, solicitud);
      setResultado(await solicitar(`${ruta}/${id}`, {}, solicitud));
      setLotes(await solicitar(ruta, {}, solicitud));
      setConvocatoria('');
      setRequisitos([]);
      formulario.reset();
      formulario.closest('details')?.removeAttribute('open');
    } catch (problema) {
      if (!solicitud.signal.aborted) setError(problema.message);
    } finally {
      if (!solicitud.signal.aborted) setAccion('');
    }
  }

  async function subirArchivos(evento) {
    evento.preventDefault();
    if (accion) return;
    const formulario = evento.currentTarget;
    const archivos = Array.from(formulario.elements.pdfs.files);
    if (archivos.length > 250) {
      setError('Selecciona hasta 250 PDF por carga.');
      return;
    }

    const id = resultado.lote.id;
    const solicitud = ciclo.current;
    const reporte = { guardados: 0, postulaciones: 0, duplicados: 0, fallidos: [] };
    setError('');
    setInforme(null);
    setAccion('cargando');
    setProgreso({ hechos: 0, total: archivos.length });

    try {
      for (const [indice, archivo] of archivos.entries()) {
        if (solicitud.signal.aborted) return;
        try {
          if (!/\.pdf$/i.test(archivo.name) || !archivo.size || archivo.size > 5_000_000) {
            const invalido = new Error('Selecciona un PDF de hasta 5 MB.');
            invalido.status = 400;
            throw invalido;
          }
          const datos = new FormData();
          datos.append('pdf', archivo);
          const reporteArchivo = await solicitar(`${ruta}/${id}/archivos`, { method: 'POST', body: datos }, solicitud);
          if (reporteArchivo.duplicado) reporte.duplicados++;
          else {
            reporte.guardados++;
            if (reporteArchivo.estado === 'coincide') reporte.postulaciones++;
          }
        } catch (problema) {
          if (solicitud.signal.aborted) return;
          if (![400, 413, 422].includes(problema.status)) throw problema;
          reporte.fallidos.push({ nombre: archivo.name, mensaje: problema.message });
        }
        setProgreso({ hechos: indice + 1, total: archivos.length });
      }
      formulario.reset();
    } catch (problema) {
      if (!solicitud.signal.aborted) setError(problema.message + ' Puedes volver a seleccionar los PDF para continuar.');
    } finally {
      if (!solicitud.signal.aborted) {
        setInforme(reporte);
        try {
          setResultado(await solicitar(`${ruta}/${id}`, {}, solicitud));
          setLotes(await solicitar(ruta, {}, solicitud));
        } catch (problema) {
          if (!solicitud.signal.aborted) setError(problema.message);
        } finally {
          if (!solicitud.signal.aborted) {
            setAccion('');
            setProgreso(null);
            setVersionResultados((anterior) => anterior + 1);
          }
        }
      }
    }
  }

  const ocupado = Boolean(accion);
  return (
    <section className="card portada-yau shadow-sm mb-4" aria-labelledby="cv-titulo">
      <div className="card-body p-3 p-md-4">
        <h2 className="h5" id="cv-titulo">Carga y filtro de currículos</h2>
        <p className="text-body-secondary">
          Elige qué buscar en los PDF. Los currículos que pasen el filtro aparecerán como postulaciones para revisar.
        </p>
        {error && <p role="alert" className="alert alert-danger">{error}</p>}

        <div className="mb-3">
          <label className="form-label" htmlFor="cv-lote">Lotes guardados</label>
          <select
            className="form-select" id="cv-lote" value={resultado?.lote.id ?? ''}
            disabled={ocupado} onChange={(e) => abrirLote(e.target.value)}
          >
            <option value="">Selecciona un lote o crea uno nuevo</option>
            {lotes.map((lote) => (
              <option key={lote.id} value={lote.id}>{lote.nombre} · {lote.puesto} ({lote.cantidad} PDF)</option>
            ))}
          </select>
        </div>

        <details className="border rounded p-3 mb-3">
          <summary className="fw-semibold">1. Crear lote y elegir criterios</summary>
          <form className="mt-3" onSubmit={crearLote}>
            <fieldset disabled={ocupado}>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="cv-convocatoria">Convocatoria</label>
                  <select className="form-select" id="cv-convocatoria" required value={convocatoria}
                    onChange={(e) => setConvocatoria(e.target.value)}>
                    <option value="">Selecciona una convocatoria</option>
                    {convocatorias.map((item) => (
                      <option key={item.id} value={item.id}>{item.codigo} · {item.puesto}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="cv-nombre">Nombre del lote</label>
                  <input className="form-control" name="nombre" id="cv-nombre" maxLength={100} required />
                </div>
              </div>
              <label className="form-label" htmlFor="cv-palabras">Palabras clave</label>
              <input className="form-control mb-2" name="palabras" id="cv-palabras" maxLength={1800}
                placeholder="Excel, archivo documental, atención al público" />
              <label className="d-flex gap-2 align-items-center mb-3">
                <input type="checkbox" className="form-check-input" name="obligatorias" defaultChecked />
                Exigir todas las palabras clave ingresadas
              </label>
              {cargandoRequisitos && <p role="status">Cargando requisitos…</p>}
              {errorRequisitos && <p role="alert" className="text-danger">{errorRequisitos}</p>}
              {convocatoria && requisitos.length > 0 && (
                <details className="mb-3" key={convocatoria}>
                  <summary>Agregar requisitos de la convocatoria (opcional)</summary>
                  <p className="small text-body-secondary mt-2">
                    Marca los requisitos que quieras buscar. Se acepta cualquiera de las frases de un mismo requisito.
                  </p>
                  {requisitos.map((item) => (
                    <div className="row g-2 align-items-center mb-2" key={item.id}>
                      <label className="col-md-4 d-flex align-items-start gap-2">
                        <input className="form-check-input flex-shrink-0" type="checkbox" name={`elegir-${item.id}`} />
                        {item.descripcion}
                      </label>
                      <div className="col-md-6">
                        <input className="form-control form-control-sm" name={`terminos-${item.id}`}
                          aria-label={`Palabras para ${item.descripcion}`} maxLength={1200}
                          placeholder="Frases alternativas, separadas por comas" />
                      </div>
                      <label className="col-md-2 d-flex gap-2 align-items-center small">
                        <input className="form-check-input" type="checkbox" name={`opcional-${item.id}`} /> Opcional
                      </label>
                    </div>
                  ))}
                </details>
              )}
              <button className="btn btn-primary" type="submit"
                disabled={!convocatoria || cargandoRequisitos || Boolean(errorRequisitos)}>
                {accion === 'creando' ? 'Guardando…' : 'Guardar criterios y crear lote'}
              </button>
            </fieldset>
          </form>
        </details>

        {resultado && (
          <>
            <form className="border rounded p-3" onSubmit={subirArchivos} key={resultado.lote.id}>
              <fieldset disabled={ocupado}>
                <label className="form-label fw-semibold" htmlFor="cv-pdfs">2. Agregar PDF a {resultado.lote.nombre}</label>
                <div className="input-group">
                  <input className="form-control" type="file" name="pdfs" id="cv-pdfs"
                    accept=".pdf,application/pdf" multiple required />
                  <button type="submit" className="btn btn-primary">Cargar y filtrar</button>
                </div>
                <p className="form-text mb-0">Selecciona hasta 250 archivos de 5 MB cada uno. Podrás abrir el PDF original desde los resultados.</p>
              </fieldset>
            </form>

            {progreso && (
              <div className="mt-3">
                <label htmlFor="cv-progreso">Procesados {progreso.hechos} de {progreso.total} PDF</label>
                <progress className="w-100" id="cv-progreso" value={progreso.hechos} max={progreso.total} />
              </div>
            )}
            {informe && (
              <div className={`alert mt-3 ${informe.fallidos.length ? 'alert-warning' : 'alert-info'}`}>
                <p className="mb-0" role="status">
                  PDF procesados y guardados: {informe.guardados} · Nuevas postulaciones: {informe.postulaciones}
                  {' · '}Duplicados: {informe.duplicados} · Con error: {informe.fallidos.length}
                </p>
                {informe.fallidos.length > 0 && (
                  <details className="mt-2">
                    <summary>Ver archivos con error</summary>
                    <ul className="mb-0">
                      {informe.fallidos.map((item, i) => (
                        <li key={i}>{item.nombre} · {item.mensaje}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}

            <Resultados key={`${resultado.lote.id}-${versionResultados}`} resultado={resultado} alAbrirPostulacion={alAbrirPostulacion} />
          </>
        )}
      </div>
    </section>
  );
}
