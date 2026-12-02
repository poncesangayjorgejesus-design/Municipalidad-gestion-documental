# Mesa de Partes de la Municipalidad Provincial de Yau

Proyecto final del curso **Taller de Desarrollo de Aplicaciones con Machine Learning** de SENATI, PIAD-528.

El sistema permite registrar trámites, consultar el estado de un expediente y revisar currículos por convocatoria. Esta guía explica cómo ejecutar la demostración en Windows a partir del repositorio de GitHub.

## 1. Requisitos

- **Docker Desktop** instalado, abierto y configurado para usar contenedores Linux.
- **PowerShell** y un navegador web.
- **Conexión a internet** para descargar el repositorio, las imágenes de Docker y las dependencias del primer arranque.

Docker se encarga de ejecutar el servidor, levantar MariaDB y compilar React. La demostración incluye su propia base de datos. **Docker Desktop es suficiente**, así que puedes hacer la revisión sin instalar XAMPP, Node.js, Python ni GitKraken por separado.

## 2. Descargar el proyecto de GitHub

1. En este repositorio, verifica que esté seleccionada la rama **main**.
2. Pulsa **Code → Download ZIP**.
3. Extrae el ZIP y abre la carpeta extraída. Debes ver `compose.yaml`, `compose.demo.yaml` y `Dockerfile` junto a `client/`, `server/` y `database/`.
4. Abre PowerShell en esa carpeta. En el Explorador de archivos puedes escribir `powershell` en la barra de direcciones y pulsar **Enter**.

Comprueba que PowerShell está en la carpeta correcta y que Docker está listo.

```powershell
Test-Path .\compose.demo.yaml
docker compose version
docker info --format '{{.OSType}}'
```

El primer comando debe mostrar `True`. El segundo debe mostrar la versión de Compose y el tercero, `linux`.

## 3. Iniciar la demostración

En esa misma ventana de PowerShell, ejecuta:

```powershell
docker network inspect municipalidad-red *> $null
if ($LASTEXITCODE -ne 0) {
    docker network create municipalidad-red
}

$env:ADMIN_PASSWORD = 'Jorgo_20'
docker compose -f compose.yaml -f compose.demo.yaml up -d --build
```

La primera compilación puede demorar mientras Docker descarga las dependencias. Los archivos SQL de esquema, catálogos, ejemplos y migraciones se aplican automáticamente al inicializar una base nueva.

Cuando termine el comando, abre [el estado del sistema](http://127.0.0.1:5000/api/salud). El resultado esperado es:

```json
{"servidor":"activo","base_de_datos":"lista"}
```

Luego abre el [portal de Mesa de Partes](http://127.0.0.1:5000). Para entrar al área privada, pulsa **Acceso del personal** y escribe la contraseña de demostración **`Jorgo_20`**. Si vuelves a arrancar el proyecto desde otra ventana de PowerShell, repite la línea que configura `ADMIN_PASSWORD` antes de ejecutar Compose.

## 4. Recorrido de la demostración

### Consultar un expediente

1. Abre **Consulta ciudadana**.
2. Pega el código `44454d4f000000000000000000000002`.
3. Pulsa **Consultar expediente**. Verás un permiso de obra de ejemplo con su estado e historial de cambios.

### Registrar y gestionar un trámite

1. Desde **Acceso del personal**, entra a **Trámites → Nuevo expediente**.
2. Elige un tipo de trámite e ingresa su plazo, la carga pendiente, los anexos faltantes y las derivaciones previstas. Pulsa **Estimar plazo** para ver los días calculados y si hay riesgo de demora.
3. Guarda el expediente y copia el código. Puedes abrir **Consulta ciudadana** en otra pestaña y usar ese código para comprobar el seguimiento.
4. Desde la ficha del personal, cambia el estado según las opciones habilitadas. La consulta ciudadana muestra los avisos de cambio. Al resolver un expediente nuevo, el ciudadano puede calificar la atención si todavía no ha respondido la encuesta.

### Filtrar currículos por palabras clave

1. Abre **Currículos → Crear lote y elegir criterios**.
2. Elige una convocatoria, asigna un nombre al lote y escribe una palabra clave, por ejemplo `Excel`. Guarda los criterios.
3. Selecciona los PDF y pulsa **Cargar y filtrar**. Para una prueba reproducible, crea cuatro PDF de texto con nombres distintos y escribe `Excel` en el contenido de uno solo. Puedes hacerlo desde Word o cualquier editor que exporte a PDF.
4. En **Pasan el filtro** se mostrará únicamente el archivo que coincide y se creará una sola postulación. Pulsa **Revisar** para abrir su ficha. Con el filtro **Todos** puedes consultar los demás archivos y comprobar qué criterios faltaron.

Cada lote admite hasta **250 PDF**, con un máximo de **5 MB por archivo**. Los documentos escaneados que carecen de texto seleccionable quedan en **Revisión manual**.

## 5. Detener el proyecto

Desde la raíz del repositorio, ejecuta:

```powershell
docker compose -f compose.yaml -f compose.demo.yaml down
```

Este comando detiene los servicios y conserva los datos guardados en el volumen de MariaDB.

## Si aparece un error

| Situación | Qué hacer |
| --- | --- |
| `Test-Path` devuelve `False` | Entra a la carpeta extraída donde están los archivos Compose y vuelve a ejecutar el comando. |
| Docker no responde | Abre Docker Desktop y espera a que el motor esté iniciado. Ejecuta otra vez `docker info --format '{{.OSType}}'`. |
| El puerto 5000 está ocupado | En la misma ventana, ejecuta `$env:HOST_PORT = '5001'` y vuelve a ejecutar el comando de inicio. Entra a `http://127.0.0.1:5001`. |
| El portal indica que la base todavía no está disponible | Revisa el estado de los servicios y los últimos mensajes con los comandos de abajo. |

```powershell
docker compose -f compose.yaml -f compose.demo.yaml ps
docker compose -f compose.yaml -f compose.demo.yaml logs --tail 40 web db
```

## Cómo está organizado el sistema

| Carpeta | Contenido |
| --- | --- |
| `client/` | Interfaz de consulta ciudadana, trámites y currículos en React y Bootstrap. |
| `server/src/` | API en Node.js y Express que gestiona las solicitudes, consulta MariaDB y ejecuta las predicciones. |
| `server/ml/` | Scripts, modelos entrenados con datos simulados y pesos usados en la demostración. |
| `database/` | Esquema, catálogos, datos ficticios y migraciones. |

El modelo de trámites estima días de atención y ayuda a detectar riesgo de demora. En Currículos, la búsqueda por palabras clave filtra los PDF y el modelo orienta la revisión de las evidencias. El evaluador registra la decisión final.