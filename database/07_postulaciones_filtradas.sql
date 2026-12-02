-- Ejecutar en la base del proyecto después de 05_curriculos_lotes.sql.
-- Los PDF existentes y sus vínculos se conservan.
ALTER TABLE archivos_cv
    ADD COLUMN IF NOT EXISTS id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE FIRST,
    ADD UNIQUE INDEX IF NOT EXISTS uq_archivos_cv_postulacion (postulacion_id);

ALTER TABLE archivos_cv
    DROP PRIMARY KEY,
    ADD PRIMARY KEY (id),
    MODIFY COLUMN postulacion_id BIGINT UNSIGNED NULL;
