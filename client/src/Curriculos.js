import { useEffect, useState } from 'react';
import RevisionCurriculo from './RevisionCurriculo';
import FiltroCurriculos from './FiltroCurriculos';

export default function Curriculos({ alVencerSesion }) {
  const [convocatorias, setConvocatorias] = useState(null);
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);
  const [postulacionAbierta, setPostulacionAbierta] = useState(null);

  useEffect(() => {
    const solicitud = new AbortController();

    async function cargarConvocatorias() {
      try {
        const respuesta = await fetch('/api/personal/curriculos', {
          headers: { Accept: 'application/json' },
          signal: solicitud.signal,
        });
        if (respuesta.status === 401) return alVencerSesion();
        const datos = await respuesta.json().catch(() => null);
        if (!respuesta.ok || !datos) {
          throw new Error(datos?.mensaje || 'No se pudieron cargar las convocatorias.');
        }
        if (!solicitud.signal.aborted) setConvocatorias(datos.convocatorias);
      } catch (problema) {
        if (!solicitud.signal.aborted) setError(problema.message);
      }
    }

    cargarConvocatorias();
    return () => solicitud.abort();
  }, [intento, alVencerSesion]);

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
        <h1 className="h3 mb-4">Revisión de currículos</h1>
        {error && (
          <div className="alert alert-danger" role="alert">
            <p className="mb-2">{error}</p>
            <button type="button" className="btn btn-sm btn-outline-danger"
              onClick={() => { setError(''); setIntento((anterior) => anterior + 1); }}>
              Reintentar
            </button>
          </div>
        )}
        {!error && !convocatorias && <p role="status">Cargando convocatorias…</p>}
        {convocatorias && (
          <FiltroCurriculos
            convocatorias={convocatorias}
            alVencerSesion={alVencerSesion}
            alAbrirPostulacion={setPostulacionAbierta}
          />
        )}
      </div>
    </>
  );
}
