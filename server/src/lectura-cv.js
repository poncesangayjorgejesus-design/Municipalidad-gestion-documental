import { execFile } from 'node:child_process';

export function normalizar(valor) {
  return valor.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();
}

export function analizarCurriculo(contenido, criterios) {
  const normalizado = normalizar(contenido);
  const legible = (normalizado.match(/\p{L}/gu) ?? []).length >= 12;
  const cuerpo = ' ' + normalizado + ' ';
  const grupos = criterios.map(({ etiqueta, terminos, obligatorio }) => ({
    etiqueta,
    obligatorio,
    encontrados: legible ? terminos.filter((t) => cuerpo.includes(' ' + normalizar(t) + ' ')) : [],
    terminos,
  }));
  const coincidencias = grupos.filter((grupo) => grupo.encontrados.length).length;
  const faltantes = grupos.filter((grupo) => grupo.obligatorio && !grupo.encontrados.length).length;

  let estado = 'parcial';
  if (!legible) estado = 'sin_texto';
  else if (!coincidencias) estado = 'sin_coincidencias';
  else if (!faltantes) estado = 'coincide';

  return { estado, coincidencias, faltantes, grupos };
}

export function extraerTextoPdf(buffer) {
  return new Promise((resolve, reject) => {
    const comando = process.env.PDFTOTEXT_PATH || 'pdftotext';
    const proceso = execFile(comando, ['-enc', 'UTF-8', '-q', '-', '-'], {
      timeout: 8000,
      maxBuffer: 1024 * 1024,
      windowsHide: true,
    }, (error, salida) => {
      if (error) reject(error);
      else resolve(salida);
    });

    // El lector puede cerrar su entrada si detecta un PDF inválido.
    proceso.stdin.on('error', () => {});
    proceso.stdin.end(buffer);
  });
}
