-- Ejecutar sobre la misma base que usa la aplicación.
ALTER TABLE postulaciones
    ADD COLUMN IF NOT EXISTS nombre_postulante VARCHAR(120) NULL;
