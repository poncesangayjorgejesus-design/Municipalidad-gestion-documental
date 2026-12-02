import { createHash } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { filas, transaccion } from './db.js';
import { entero, ErrorHttp, identificador, texto } from './validacion.js';
import { analizarCurriculo, extraerTextoPdf, normalizar } from './lectura-cv.js';

const maximoArchivos = 250;
const maximoPdf = 5_000_000;
const subir = multer({
  limits: { fileSize: maximoPdf + 1, files: 1, fields: 0, parts: 2 },
});
const json = (valor) => typeof valor === 'string' ? JSON.parse(valor) : valor;

function prepararCriterios(entrada, requisitos) {
  if (!Array.isArray(entrada) || entrada.length < 1 || entrada.length > 20) {
    throw new ErrorHttp(400, 'Agrega de 1 a 20 criterios.');
  }

  const seleccionados = new Set();
  return entrada.map((criterio) => {
    const requisitoId = criterio?.requisito_id == null ? null : Number(identificador(criterio.requisito_id));
    const requisito = requisitos.find((item) => Number(item.id) === requisitoId);

    if (requisitoId !== null && (!requisito || seleccionados.has(requisitoId))) {
      throw new ErrorHttp(400, 'El requisito debe pertenecer a la convocatoria y aparecer una sola vez.');
    }
    if (requisito) seleccionados.add(requisitoId);

    const etiqueta = requisito?.descripcion ?? texto(criterio?.etiqueta, 100, 'Criterio', true);
    if (!Array.isArray(criterio?.terminos) || criterio.terminos.length < 1 || criterio.terminos.length > 12) {
      throw new ErrorHttp(400, 'Ingresa de 1 a 12 palabras o frases por criterio.');
    }
    const terminos = criterio.terminos.map((t) => texto(t, 100, 'Palabra clave', true));
    if (terminos.some((t) => !/[\p{L}\p{N}]/u.test(normalizar(t)))) {
      throw new ErrorHttp(400, 'Las palabras clave deben contener letras o números.');
    }
    const unicos = new Map(terminos.map((t) => [normalizar(t), t]));

    return { etiqueta, terminos: [...unicos.values()], obligatorio: criterio.obligatorio === true };
  });
}

async function obtenerLote(base, id, bloquear = false) {
  const [lote] = await filas(base, `SELECT id, convocatoria_id, nombre, criterios FROM lotes_cv
    WHERE id = ?${bloquear ? ' FOR UPDATE' : ''}`, [id]);
  if (!lote) throw new ErrorHttp(404, 'El lote de currículos no existe.');
  return { ...lote, criterios: json(lote.criterios) };
}

export function lotesCurriculos(base, crearPostulacion) {
  const router = Router();
  let leyendo = 0;

  router.use((req, _res, next) => {
    if (req.method === 'POST' && req.path.endsWith('/archivos') && leyendo >= 4) {
      return next(new ErrorHttp(429, 'Hay varias lecturas en curso. Reintenta en unos segundos.'));
    }
    next();
  });

  router.get('/', async (_req, res) => {
    const lotes = await filas(base, `SELECT l.id, l.nombre, c.puesto, COUNT(a.id) AS cantidad
      FROM lotes_cv l JOIN convocatorias c ON c.id = l.convocatoria_id
      LEFT JOIN archivos_cv a ON a.lote_id = l.id GROUP BY l.id, l.nombre, c.puesto
      ORDER BY l.id DESC`);
    res.json(lotes);
  });

  router.get('/requisitos/:id', async (req, res) => {
    const id = identificador(req.params.id);
    const requisitos = await filas(base, 'SELECT id, descripcion FROM requisitos_cv WHERE convocatoria_id = ? ORDER BY id', [id]);
    res.json(requisitos);
  });

  router.post('/', async (req, res) => {
    const convocatoria = entero(req.body?.convocatoria_id, 1, 65535, 'Convocatoria');
    const nombre = texto(req.body?.nombre, 100, 'Nombre del lote', true);
    const [valida] = await filas(base, 'SELECT id FROM convocatorias WHERE id = ?', [convocatoria]);
    if (!valida) throw new ErrorHttp(400, 'Selecciona una convocatoria válida.');
    const requisitos = await filas(base, 'SELECT id, descripcion FROM requisitos_cv WHERE convocatoria_id = ?', [convocatoria]);
    const criterios = prepararCriterios(req.body?.criterios, requisitos);
    const alta = await filas(base, 'INSERT INTO lotes_cv (convocatoria_id, nombre, criterios) VALUES (?, ?, ?)',
      [convocatoria, nombre, JSON.stringify(criterios)]);
    res.status(201).json({ id: String(alta.insertId) });
  });

  router.get('/:id', async (req, res) => {
    const lote = await obtenerLote(base, identificador(req.params.id));
    const archivos = await filas(base, `SELECT a.id, a.postulacion_id, p.codigo, a.nombre, a.hallazgos
      FROM archivos_cv a LEFT JOIN postulaciones p ON p.id = a.postulacion_id
      WHERE a.lote_id = ? ORDER BY a.id DESC`, [lote.id]);
    res.json({ lote, archivos: archivos.map(({ hallazgos, ...archivo }) => ({ ...archivo, ...json(hallazgos) })) });
  });

  router.post('/:id/archivos', subir.single('pdf'), async (req, res) => {
    const id = identificador(req.params.id);
    const archivo = req.file;
    if (archivo?.size > maximoPdf) throw new ErrorHttp(413, 'El PDF supera el límite de 5 MB.');
    if (!archivo || !/\.pdf$/i.test(archivo.originalname) || archivo.buffer.subarray(0, 5).toString() !== '%PDF-') {
      throw new ErrorHttp(400, 'Selecciona un PDF válido de hasta 5 MB.');
    }
    const lote = await obtenerLote(base, id);
    const huella = createHash('sha256').update(archivo.buffer).digest();
    const [existente] = await filas(base, 'SELECT id FROM archivos_cv WHERE lote_id = ? AND sha256 = ?', [id, huella]);
    if (existente) return res.json({ id: existente.id, duplicado: true });

    let contenido;
    if (leyendo >= 4) throw new ErrorHttp(429, 'Hay varias lecturas en curso. Reintenta en unos segundos.');
    leyendo++;
    try {
      contenido = await extraerTextoPdf(archivo.buffer);
    } catch (error) {
      if (error.code === 'ENOENT') throw new ErrorHttp(503, 'Falta pdftotext en el servidor. Consulta el README.');
      throw new ErrorHttp(422, 'No se pudo leer el PDF. Verifica que abra y que no esté protegido con contraseña.');
    } finally {
      leyendo--;
    }

    const hallazgos = analizarCurriculo(contenido, lote.criterios);
    // Los navegadores envían nombres UTF-8 y el lector multipart los recibe como Latin-1.
    const decodificado = Buffer.from(archivo.originalname, 'latin1').toString('utf8');
    const nombreOriginal = decodificado.includes('�') ? archivo.originalname : decodificado;
    const nombre = nombreOriginal.replace(/[\x00-\x1F\x7F/\\]/g, '_').slice(-180);
    const resultado = await transaccion(base, async (conexion) => {
      await obtenerLote(conexion, id, true);
      const [duplicado] = await filas(conexion, 'SELECT id FROM archivos_cv WHERE lote_id = ? AND sha256 = ?', [id, huella]);
      if (duplicado) return { id: duplicado.id, duplicado: true };
      const [total] = await filas(conexion, 'SELECT COUNT(*) AS cantidad FROM archivos_cv WHERE lote_id = ?', [id]);
      if (Number(total.cantidad) >= maximoArchivos) throw new ErrorHttp(409, 'El lote ya contiene 250 PDF.');
      const postulacion = hallazgos.estado === 'coincide'
        ? await crearPostulacion(conexion, lote.convocatoria_id)
        : null;
      const alta = await filas(conexion, `INSERT INTO archivos_cv (postulacion_id, lote_id, sha256, nombre, pdf, hallazgos)
        VALUES (?, ?, ?, ?, ?, ?)`, [postulacion?.id ?? null, id, huella, nombre, archivo.buffer, JSON.stringify(hallazgos)]);
      return { id: String(alta.insertId), duplicado: false, estado: hallazgos.estado };
    });

    res.status(resultado.duplicado ? 200 : 201).json(resultado);
  });

  router.get('/documento/:id/pdf', async (req, res) => {
    const [archivo] = await filas(base, 'SELECT nombre, pdf FROM archivos_cv WHERE id = ?', [identificador(req.params.id)]);
    if (!archivo) throw new ErrorHttp(404, 'No se encontró el PDF.');
    res.attachment(archivo.nombre).type('application/pdf').send(archivo.pdf);
  });

  router.get('/archivo/:id/pdf', async (req, res) => {
    const [archivo] = await filas(base, 'SELECT nombre, pdf FROM archivos_cv WHERE postulacion_id = ?', [identificador(req.params.id)]);
    if (!archivo) throw new ErrorHttp(404, 'No se encontró el PDF.');
    res.attachment(archivo.nombre).type('application/pdf').send(archivo.pdf);
  });

  router.use((error, _req, _res, next) => {
    if (error.code === 'ER_NO_SUCH_TABLE' && /lotes_cv|archivos_cv/i.test(error.message)) {
      return next(new ErrorHttp(503, 'Aplica database/05_curriculos_lotes.sql en la base del proyecto y vuelve a entrar.'));
    }
    if (error.code === 'ER_BAD_FIELD_ERROR' && /(?:a\.id|column 'id')/i.test(error.message)) {
      return next(new ErrorHttp(503, 'Aplica database/07_postulaciones_filtradas.sql en la base del proyecto.'));
    }
    next(error);
  });

  return router;
}
