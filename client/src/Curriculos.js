import { useEffect, useState } from 'react';
import RevisionCurriculo from './RevisionCurriculo';
import FiltroCurriculos from './FiltroCurriculos';

const ruta = '/api/personal/curriculos';

export default function Curriculos({ alVencerSesion }) {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [actualizacion, setActualizacion] = useState(0);
  const [errorCarga, setErrorCarga] = useState('');
  const [errorRegistro, setErrorRegistro] = useState('');
  const [registroNuevo, setRegistroNuevo] = useState(null);
  const [postulacionAbierta, setPostulacionAbierta] = useState(null);

  useEffect(() => {
    const solicitud = new AbortController();

    async function cargarCurriculos() {
      setCargando(true);
      setErrorCarga('');

      try {
        const respuesta = await fetch(ruta, {
          headers: { Accept: 'application/json' },
          signal: solicitud.signal,
        });

        if (solicitud.signal.aborted) return;

        if (respuesta.status === 401) {
          alVencerSesion();
          return;
        }

        const resultado = await respuesta.json().catch(() => null);
        if (!respuesta.ok || !resultado) {
          throw new Error(resultado?.mensaje || 'No se pudieron cargar las postulaciones. Pulsa Actualizar para reintentar.');
        }
        if (!solicitud.signal.aborted) setDatos(resultado);
      } catch (problema) {
        if (!solicitud.signal.aborted) {
          setErrorCarga(problema.message);
        }
      } finally {
        if (!solicitud.signal.aborted) setCargando(false);
      }
    }

    cargarCurriculos();
    return () => solicitud.abort();
  }, [actualizacion, alVencerSesion]);

  function actualizar() {
    setCargando(true);
    setActualizacion((anterior) => anterior + 1);
  }

  async function registrar(evento) {
    evento.preventDefault();
    if (cargando || guardando || errorCarga) return;

    const formulario = evento.currentTarget;
    const campos = new FormData(formulario);
    const convocatoriaId = Number(campos.get('convocatoria'));
    const nombre = String(campos.get('nombre_postulante') ?? '').trim();

    setGuardando(true);
    setErrorRegistro('');
    setRegistroNuevo(null);

    try {
      const respuesta = await fetch(ruta, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ convocatoria_id: convocatoriaId, nombre_postulante: nombre }),
      });

      if (respuesta.status === 401) {
        alVencerSesion();
        return;
      }

      const resultado = await respuesta.json().catch(() => null);

      if (!respuesta.ok || !resultado?.codigo) {
        throw new Error(resultado?.mensaje || 'No se pudo registrar la postulación.');
      }

      formulario.reset();
      setRegistroNuevo(resultado);
      actualizar();
    } catch (problema) {
      setErrorRegistro(problema.message || 'No se pudo conectar con el servidor.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      {postulacionAbierta !== null && (
        <RevisionCurriculo
          key={postulacionAbierta}
          id={postulacionAbierta}
          alVolver={() => setPostulacionAbierta(null)}
          alVencerSesion={alVencerSesion}
        />
      )}
      <div hidden={postulacionAbierta !== null}>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
          <h1 className="h3 mb-0">Revisión de currículos</h1>
          <button
            className="btn btn-outline-secondary"
            type="button"
            disabled={cargando || guardando}
            onClick={actualizar}
          >
            <i className="bi bi-arrow-clockwise me-2" aria-hidden="true" />
            Actualizar
          </button>
        </div>

        {cargando && (
          <p className="text-body-secondary" role="status">Cargando postulaciones…</p>
        )}
        {errorCarga && <p className="alert alert-danger" role="alert">{errorCarga}</p>}

        {datos && (
          <FiltroCurriculos
            convocatorias={datos.convocatorias}
            alVencerSesion={alVencerSesion}
            alAbrirPostulacion={setPostulacionAbierta}
            alCargarArchivos={actualizar}
          />
        )}

        {datos && (
          <div className="row g-4" id="registro-postulacion">
            <div className="col-lg-5">
              <section className="card portada-yau shadow-sm">
                <div className="card-body p-3 p-md-4">
                  <h2 className="h5 mb-3">Registrar postulación</h2>

                  {registroNuevo && (
                    <div className="alert alert-success" role="status">
                      <strong>{registroNuevo.nombre_postulante}</strong> quedó registrado.
                      <div>Código <code>{registroNuevo.codigo}</code></div>
                    </div>
                  )}

                  {datos.convocatorias.length === 0 ? (
                    <p className="text-body-secondary mb-0">No hay convocatorias disponibles.</p>
                  ) : (
                    <form onSubmit={registrar}>
                      <fieldset disabled={cargando || guardando || Boolean(errorCarga)}>
                        <label className="form-label" htmlFor="nombre-postulante">Nombre completo</label>
                        <input
                          className="form-control mb-3"
                          id="nombre-postulante"
                          name="nombre_postulante"
                          placeholder="Nombres y apellidos"
                          maxLength={120}
                          required
                        />
                        <label className="form-label" htmlFor="convocatoria">
                          Convocatoria
                        </label>
                        <select
                          className="form-select mb-3"
                          id="convocatoria"
                          name="convocatoria"
                          defaultValue={datos.convocatorias.length === 1 ? datos.convocatorias[0].id : ''}
                          required
                        >
                          <option value="" disabled>Selecciona una convocatoria</option>
                          {datos.convocatorias.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.codigo} · {item.puesto}
                            </option>
                          ))}
                        </select>

                        <button className="btn btn-primary" type="submit">
                          {guardando ? 'Registrando…' : 'Registrar postulación'}
                        </button>
                      </fieldset>
                    </form>
                  )}

                  {errorRegistro && (
                    <p className="alert alert-danger mt-3 mb-0" role="alert">{errorRegistro}</p>
                  )}
                </div>
              </section>
            </div>

            <div className="col-lg-7">
              <section className="card portada-yau shadow-sm">
                <div className="card-body p-3 p-md-4">
                  <h2 className="h5 mb-3">Postulaciones recientes</h2>

                  {datos.postulaciones.length === 0 ? (
                    <p className="text-body-secondary mb-0">
                      Todavía no hay postulaciones registradas.
                    </p>
                  ) : (
                    <ul className="list-group list-group-flush overflow-auto" style={{ maxHeight: '22rem' }} tabIndex={0}>
                      {datos.postulaciones.map((postulacion) => (
                        <li
                          className="list-group-item px-0 d-flex flex-wrap align-items-center justify-content-between gap-2"
                          key={postulacion.id}
                        >
                          <div className="text-break">
                            <button
                              className="btn btn-link p-0 text-start fw-semibold"
                              type="button"
                              disabled={guardando}
                              onClick={() => setPostulacionAbierta(postulacion.id)}
                            >
                              {postulacion.nombre_postulante || postulacion.nombre_archivo || 'Postulación sin nombre'}
                            </button>
                            <small className="d-block text-body-secondary">{postulacion.puesto}</small>
                          </div>
                          <code>{postulacion.codigo}</code>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </>
  );
}