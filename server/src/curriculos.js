import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { filas, transaccion } from './db.js';
import { orientarCurriculo, versionModelo } from './modelos.js';
import { entero, ErrorHttp, identificador, texto } from './validacion.js';
import { lotesCurriculos } from './lotes-cv.js';

const resultadosValidos = new Set(['cumple', 'falta', 'ilegible']);

async function cargarPostulacion(base, id) {
  const [postulacion] = await filas(base, `SELECT p.id, p.codigo, p.convocatoria_id, p.nombre_postulante, c.puesto, a.nombre AS nombre_archivo
    FROM postulaciones p JOIN convocatorias c ON c.id = p.convocatoria_id
    LEFT JOIN archivos_cv a ON a.postulacion_id = p.id WHERE p.id = ?`, [id]);
  if (!postulacion) throw new ErrorHttp(404, 'Postulación no encontrada.');
  const requisitos = await filas(base, 'SELECT id, descripcion FROM requisitos_cv WHERE convocatoria_id = ? ORDER BY id',
    [postulacion.convocatoria_id]);
  return { postulacion, requisitos };
}

async function evaluar(base, id, entrada) {
  const { requisitos } = await cargarPostulacion(base, id);
  const resultados = requisitos.map(({ id: requisito }) => entrada?.[requisito]);
  if (!resultados.length || resultados.some((valor) => !resultadosValidos.has(valor))) {
    throw new ErrorHttp(400, 'Verifica todos los requisitos de la convocatoria.');
  }
  return { requisitos, resultados, probabilidad: orientarCurriculo(resultados) };
}

async function crearPostulacion(base, convocatoriaId, nombre = null) {
  const codigo = randomBytes(6).toString('hex');
  const alta = await filas(base, 'INSERT INTO postulaciones (convocatoria_id, codigo, nombre_postulante) VALUES (?, ?, ?)',
    [convocatoriaId, codigo, nombre]);
  return { id: String(alta.insertId), codigo, nombre_postulante: nombre };
}

export function curriculos(base) {
  const router = Router();
  router.use('/lotes', lotesCurriculos(base, crearPostulacion));

  router.get('/', async (_req, res) => {
    const convocatorias = await filas(base, 'SELECT id, codigo, puesto FROM convocatorias ORDER BY id DESC');
    const postulaciones = await filas(base, `SELECT p.id, p.codigo, p.nombre_postulante, c.puesto, a.nombre AS nombre_archivo
      FROM postulaciones p JOIN convocatorias c ON c.id = p.convocatoria_id
      LEFT JOIN archivos_cv a ON a.postulacion_id = p.id ORDER BY p.id DESC LIMIT 100`);
    res.json({ convocatorias, postulaciones });
  });

  router.post('/', async (req, res) => {
    const convocatoriaId = entero(req.body?.convocatoria_id, 1, 65535, 'Convocatoria');
    const nombre = typeof req.body?.nombre_postulante === 'string'
      ? req.body.nombre_postulante.replace(/[\p{Cc}\s]+/gu, ' ').trim()
      : '';
    if (!/\p{L}/u.test(nombre) || nombre.length > 120) {
      throw new ErrorHttp(400, 'Escribe el nombre completo del postulante (hasta 120 caracteres).');
    }
    const [convocatoria] = await filas(base, 'SELECT id FROM convocatorias WHERE id = ?', [convocatoriaId]);
    if (!convocatoria) throw new ErrorHttp(400, 'Selecciona una convocatoria válida.');
    res.status(201).json(await crearPostulacion(base, convocatoriaId, nombre));
  });

  router.get('/:id', async (req, res) => {
    const id = identificador(req.params.id);
    const detalle = await transaccion(base, async (conexion) => {
      const actual = await cargarPostulacion(conexion, id);
      const decisiones = await filas(conexion, 'SELECT codigo, nombre FROM decisiones_cv ORDER BY nombre');
      const eventos = await filas(conexion, `SELECT r.id, d.nombre decision, r.motivo, r.prob_revision, r.fecha,
        q.descripcion, v.resultado
        FROM revisiones_cv r JOIN decisiones_cv d ON d.codigo = r.decision_codigo
        JOIN verificaciones_cv v ON v.revision_id = r.id
        JOIN requisitos_cv q ON q.id = v.requisito_id
        WHERE r.postulacion_id = ? ORDER BY r.id DESC, q.id`, [id]);
      const revisiones = new Map();
      for (const evento of eventos) {
        const { descripcion, resultado, ...revision } = evento;
        if (!revisiones.has(evento.id)) revisiones.set(evento.id, { ...revision, requisitos: [] });
        revisiones.get(evento.id).requisitos.push({ descripcion, resultado });
      }
      return { ...actual, decisiones, revisiones: Array.from(revisiones.values()) };
    });
    res.json(detalle);
  });

  router.post('/:id/orientacion', async (req, res) => {
    const { probabilidad } = await evaluar(base, identificador(req.params.id), req.body?.resultados);
    res.json({ probabilidad, mensaje: probabilidad >= 0.5
      ? 'Revisar evidencias pendientes'
      : 'Evidencias aparentemente completas' });
  });

  router.post('/:id/revisiones', async (req, res) => {
    const id = identificador(req.params.id);
    const decision = texto(req.body?.decision, 20, 'Decisión', true);
    const motivo = texto(req.body?.motivo, 300, 'Motivo', true);

    await transaccion(base, async (conexion) => {
      const { requisitos, resultados, probabilidad } = await evaluar(conexion, id, req.body?.resultados);
      const [valida] = await filas(conexion, 'SELECT 1 FROM decisiones_cv WHERE codigo = ?', [decision]);
      if (!valida) throw new ErrorHttp(400, 'Selecciona una decisión válida.');
      if (decision === 'preseleccionar' && resultados.some((valor) => valor !== 'cumple')) {
        throw new ErrorHttp(400, 'La preselección requiere acreditar todos los requisitos.');
      }
      const revision = await filas(conexion, `INSERT INTO revisiones_cv
        (postulacion_id, decision_codigo, motivo, prob_revision, version_modelo) VALUES (?, ?, ?, ?, ?)`,
      [id, decision, motivo, probabilidad.toFixed(4), versionModelo]);
      for (const [i, requisito] of requisitos.entries()) {
        await filas(conexion, 'INSERT INTO verificaciones_cv (revision_id, requisito_id, resultado) VALUES (?, ?, ?)',
          [revision.insertId, requisito.id, resultados[i]]);
      }
    });
    res.sendStatus(204);
  });

  router.use((error, _req, _res, next) => {
    if (error.code === 'ER_BAD_FIELD_ERROR' && /nombre_postulante/i.test(error.message)) {
      return next(new ErrorHttp(503, 'Aplica database/06_nombre_postulante.sql en la base del proyecto.'));
    }
    if (error.code === 'ER_NO_SUCH_TABLE' && /archivos_cv/i.test(error.message)) {
      return next(new ErrorHttp(503, 'Aplica database/05_curriculos_lotes.sql en la base del proyecto.'));
    }
    next(error);
  });

  return router;
}