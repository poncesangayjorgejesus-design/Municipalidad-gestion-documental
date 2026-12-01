-- Ejecutar sobre la misma base que usa la aplicación.
CREATE TABLE IF NOT EXISTS lotes_cv (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    convocatoria_id SMALLINT UNSIGNED NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    criterios JSON NOT NULL,
    creado_en TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    FOREIGN KEY (convocatoria_id) REFERENCES convocatorias(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS archivos_cv (
    postulacion_id BIGINT UNSIGNED PRIMARY KEY,
    lote_id BIGINT UNSIGNED NOT NULL,
    sha256 BINARY(32) NOT NULL,
    nombre VARCHAR(180) NOT NULL,
    pdf MEDIUMBLOB NOT NULL,
    hallazgos JSON NOT NULL,
    UNIQUE (lote_id, sha256),
    FOREIGN KEY (postulacion_id) REFERENCES postulaciones(id),
    FOREIGN KEY (lote_id) REFERENCES lotes_cv(id)
) ENGINE=InnoDB;
