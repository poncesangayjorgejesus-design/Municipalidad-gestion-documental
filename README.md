# Gestión Documental de la Municipalidad Provincial de Yau

El sistema reúne en un portal web el registro de trámites municipales, la consulta ciudadana y la revisión documental de postulaciones. El ciudadano consulta su expediente con un código. El personal registra trámites, les da seguimiento y puede estimar cuáles corren riesgo de superar su plazo. Los datos y plazos incluidos son ficticios y se usan para la demostración académica.

## Funciones principales

| Módulo | Qué permite hacer |
| --- | --- |
| **Consulta ciudadana** | Buscar un expediente por su código de 32 caracteres, ver su estado e historial, recibir avisos de cambio, marcarlos como leídos y responder una encuesta cuando el trámite se resuelve. |
| **Trámites** | Registrar expedientes, estimar el plazo de atención, buscar por código, trámite o área, filtrar por estado o riesgo, consultar la ficha, cambiar el estado según las transiciones permitidas y gestionar PDF de hasta 2 MB. |
| **Resumen de atención** | Consultar indicadores de expedientes, carga por área y promedio de las encuestas ciudadanas. |
| **Currículos** | Registrar postulaciones con nombre, verificar evidencias, consultar la orientación del modelo y guardar una decisión humana con su motivo e historial. |

El área del personal requiere una sesión. La consulta ciudadana se abre desde el mismo portal.

## Registrar una postulación

En **Acceso del personal → Currículos**, usa **Registrar postulación** para ingresar el nombre completo de una persona y su convocatoria. El nombre se muestra en **Postulaciones recientes** y en la ficha, junto al puesto y al código. Para las postulaciones de un lote que todavía no tienen nombre, verás el archivo PDF. Las postulaciones anteriores sin PDF ni nombre siguen disponibles con su código.

## Cargar y filtrar currículos

1. Entra a **Acceso del personal → Currículos** y abre **Crear lote y elegir criterios**.
2. Selecciona la convocatoria, nombra el lote y marca los requisitos que quieres buscar. Puedes ingresar frases equivalentes separadas por comas. Por ejemplo, en **Experiencia administrativa acreditada** puedes buscar «asistente administrativo, gestión documental». Si dejas el campo vacío, el sistema busca el nombre exacto del requisito.
3. Agrega palabras clave independientes, por ejemplo «Excel, atención al público». Puedes marcar un requisito como opcional o exigir todas las palabras adicionales. Guarda los criterios antes de cargar los PDF.
4. Selecciona varios PDF y pulsa **Cargar y filtrar**. Cada lote admite hasta **250 archivos**, de hasta **5 MB** cada uno. Los archivos se procesan uno por uno. Si se corta la carga, abre el mismo lote y vuelve a seleccionar los PDF para continuar. Los archivos idénticos que ya se guardaron en ese lote se cuentan como duplicados.
5. Filtra por resultado y abre el detalle para ver las palabras encontradas y los criterios sin coincidencia. Puedes descargar el PDF o pulsar **Revisar** para abrir la ficha de la postulación.

El filtro busca palabras y frases en el texto de los PDF, pasando por alto las tildes y las diferencias entre mayúsculas y minúsculas. Un PDF escaneado sin capa de texto pasa a **Revisión manual**. Los PDF inválidos o protegidos con contraseña se informan por archivo. Las coincidencias son un apoyo documental. La acreditación de cada requisito y la decisión final se registran en la revisión del personal.

### Actualizar una base existente

Docker demo aplica las migraciones al inicializar una base nueva. Si ya tenías el filtro de currículos, aplica `database/06_nombre_postulante.sql` en la misma base para habilitar el nombre. Si vienes de una versión previa al filtro, aplica primero `database/05_curriculos_lotes.sql`. Ambos archivos se pueden volver a ejecutar y conservan los registros.

Si usabas el contenedor de base de la demostración, ejecuta desde la raíz del ZIP actualizado:

```powershell
docker compose -f compose.yaml -f compose.demo.yaml up -d --build
docker compose -f compose.yaml -f compose.demo.yaml exec -T db sh -c 'MYSQL_PWD="$MARIADB_PASSWORD" mariadb -u "$MARIADB_USER" "$MARIADB_DATABASE" < /docker-entrypoint-initdb.d/05_curriculos_lotes.sql'
docker compose -f compose.yaml -f compose.demo.yaml exec -T db sh -c 'MYSQL_PWD="$MARIADB_PASSWORD" mariadb -u "$MARIADB_USER" "$MARIADB_DATABASE" < /docker-entrypoint-initdb.d/06_nombre_postulante.sql'
```

Si usas XAMPP u otro servidor MariaDB, abre la base del proyecto en phpMyAdmin e importa las migraciones pendientes con una cuenta administradora. Docker incorpora `pdftotext` al reconstruir la imagen. Al ejecutar Node.js fuera de Docker, instala Poppler y agrega `pdftotext` al PATH o indica la ruta de su ejecutable en `PDFTOTEXT_PATH`.

## Arquitectura y tecnologías

```mermaid
flowchart LR
    N["Navegador · React y Bootstrap"] -->|HTTP · API| S["Servidor · Node.js y Express"]
    S -->|Consultas SQL| D["MariaDB"]
    S -->|Inferencia| M["Pesos de los modelos Keras"]
```

- **Cliente.** React y Bootstrap presentan los formularios, tablas y avisos. Las llamadas al servidor usan rutas relativas bajo `/api`.
- **Servidor.** Node.js y Express validan las solicitudes, gestionan la sesión del personal, consultan MariaDB y ejecutan las predicciones. Los cambios de estado generan avisos en vivo mediante eventos del servidor (SSE).
- **Datos.** MariaDB usa un esquema de 18 tablas en tercera forma normal. Los catálogos, expedientes, estados, historial, avisos y postulaciones se relacionan mediante claves.
- **Ejecución.** Docker Compose puede levantar la aplicación y la base de demostración. También permite usar MariaDB de XAMPP como base externa.

## Estructura del proyecto

| Ruta | Contenido |
| --- | --- |
| `client/` | Interfaz, componentes React, estilos y configuración de compilación. |
| `server/src/` | Rutas de la API, sesiones, acceso a datos e inferencia en JavaScript. |
| `server/ml/` | Scripts de entrenamiento y exportación, modelos Keras, pesos y métricas. |
| `database/` | Esquema SQL, catálogos, usuario de base de datos y datos ficticios. |
| `Dockerfile` | Compila el cliente y prepara la imagen del servidor. |
| `compose.yaml` | Servicio web y conexión a la base externa. |
| `compose.demo.yaml` | Configuración adicional para levantar MariaDB con datos ficticios. |
| `.env.example` | Plantilla de configuración local del proyecto. |
| `documentacion/` | Informe, diagramas, catálogo de demostración y contrato de la API del paquete académico de referencia. |

## Inicio rápido con Docker

**Requisitos.** Docker Desktop abierto en modo contenedores Linux. En Windows, ejecuta los comandos desde PowerShell, en la carpeta que contiene `compose.yaml`, `client/` y `server/`.

1. Abre PowerShell en la raíz del proyecto. Si la red `municipalidad-red` aún no existe, créala con `docker network create municipalidad-red`. Después inicia el modo de demostración.

   ```powershell
   docker compose -f compose.yaml -f compose.demo.yaml up -d --build
   ```

2. Abre [el estado del servidor](http://127.0.0.1:5000/api/salud). Cuando aparezca `"base_de_datos":"lista"`, entra al [portal de Mesa de Partes](http://127.0.0.1:5000).
3. En **Consulta ciudadana**, ingresa `44454d4f000000000000000000000002` para abrir un permiso de obra ficticio. En **Acceso del personal**, usa la clave de demostración `Jorgo_20` o el valor de `ADMIN_PASSWORD` si ya lo configuraste.

Al inicializar una base nueva, el modo demo carga **12 tipos de trámite, 14 expedientes ficticios y tres postulaciones**. El primer arranque descarga dependencias e imágenes. Para ver los mensajes del servidor o detener los servicios, usa respectivamente:

```powershell
docker compose -f compose.yaml -f compose.demo.yaml logs -f web
docker compose -f compose.yaml -f compose.demo.yaml down
```

El comando `down` conserva el volumen de la base. Si ya usabas un volumen de una versión anterior y te faltan ejemplos, vuelve a cargar los catálogos y datos demo con los servicios activos:

```powershell
docker compose -f compose.yaml -f compose.demo.yaml exec -T db sh -c 'export MYSQL_PWD="$MARIADB_PASSWORD"; mariadb -u "$MARIADB_USER" < /docker-entrypoint-initdb.d/02_catalogos.sql && mariadb -u "$MARIADB_USER" < /docker-entrypoint-initdb.d/04_datos_demo.sql'
```

## Configuración y contraseña del personal

Si vas a personalizar la configuración, crea `.env` en la raíz a partir de la plantilla incluida. Si ya existe, edítalo directamente.

```powershell
Copy-Item .env.example .env
```

| Variable | Para qué sirve |
| --- | --- |
| `ADMIN_PASSWORD` | Contraseña que se escribe en **Acceso del personal**. |
| `HOST_BIND_IP` | IP del equipo servidor donde Docker publica la aplicación. Por defecto `127.0.0.1`. |
| `HOST_PORT` | Puerto publicado en el equipo servidor. Por defecto `5000`. |
| `DB_HOST`, `DB_PORT` | Dirección y puerto de MariaDB. El modo Docker demo configura estos valores para su contenedor. |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Nombre de base y credenciales que usa Node.js. |

Guarda `.env` fuera del control de versiones. `client/.env.production`, presente en la rama del cliente con `react-scripts`, se usa para la compilación de React. Después de cambiar `ADMIN_PASSWORD`, vuelve a ejecutar el comando `docker compose … up -d` del modo activo para aplicar la configuración.

## Docker con MariaDB de XAMPP

Usa esta opción si quieres administrar la base con phpMyAdmin. Si el modo demo está activo, detenlo con el comando `down` de arriba.

1. En XAMPP, inicia **MySQL** y **Apache** para abrir [phpMyAdmin](http://localhost/phpmyadmin).
2. Con una cuenta administradora de la base, importa los archivos SQL en este orden.

   | Orden | Archivo | Función |
   | --- | --- | --- |
   | 1 | `database/01_esquema.sql` | Crea la base, las tablas y la vista de expedientes. |
   | 2 | `database/02_catalogos.sql` | Carga tipos de trámite, estados, transiciones y otros catálogos. |
   | 3 | `database/03_usuario_demo.sql` | Prepara la cuenta de MariaDB que usa el servidor. |
   | 4 | `database/04_datos_demo.sql` | Carga expedientes y postulaciones ficticias. Es opcional. |
   | 5 | `database/05_curriculos_lotes.sql` | Crea las tablas para los lotes y sus PDF. Selecciona la base del proyecto antes de importar. |
   | 6 | `database/06_nombre_postulante.sql` | Agrega el nombre de la persona a las postulaciones existentes y nuevas. |

3. Crea `.env` si falta. En `compose.yaml`, cambia `DB_HOST` del servicio `web` a `host.docker.internal` y ajusta `DB_PORT` al puerto de MySQL en XAMPP. `DB_USER` y `DB_PASSWORD` deben coincidir con la cuenta preparada en MariaDB. Si esa cuenta ya existía, comprueba su contraseña vigente.
4. Desde la raíz ejecuta:

   ```powershell
   docker compose up -d --build
   ```

5. Consulta [el estado del servidor](http://127.0.0.1:5000/api/salud) y abre el portal cuando la base esté lista. Express sirve la interfaz web en el puerto publicado por Docker. Apache sirve phpMyAdmin.

## Demostración en red local

1. Conecta la PC servidor y el segundo dispositivo a la misma red local. Ejecuta `ipconfig` en la PC para identificar la IPv4 del adaptador activo.
2. Escribe esa IPv4 en `HOST_BIND_IP` dentro de `.env` y vuelve a ejecutar el comando de arranque del modo Docker que estás usando.
3. Desde el segundo dispositivo abre `http://IP-DE-LA-PC:5000`, sustituyendo la IP y el puerto por los configurados.
4. En **Trámites**, registra un expediente y copia el código. Ábrelo en **Consulta ciudadana** desde el segundo dispositivo. Cambia el estado desde la PC servidor para mostrar el aviso en la consulta abierta.

Si la aplicación abre en la PC pero el segundo dispositivo no puede conectarse, revisa la IP, el puerto publicado y el permiso del puerto web en el firewall de la red privada.

## Cómo se usa Machine Learning

| Modelo | Entrada | Resultado |
| --- | --- | --- |
| **Estimación de trámites** | Familia del trámite, pendientes del área, anexos faltantes y derivaciones previstas. | Estima días de atención. La API compara el resultado con el plazo aplicado para identificar el riesgo de demora. La interfaz redondea los días hacia arriba. |
| **Revisión de currículos** | Resultado de la verificación de cada requisito, como acreditado, sin evidencia o ilegible. | Orienta sobre la necesidad de revisar evidencias. El evaluador registra la decisión y su motivo. |

El entrenamiento se hizo con **datos simulados**. Los modelos `.keras`, sus métricas y el archivo `pesos.json` están en `server/ml/modelos/`. Node.js usa los pesos exportados, así que el portal puede ejecutar la inferencia sin instalar Python. Las métricas documentan el rendimiento sobre datos de demostración. Para evaluar el rendimiento municipal se necesitan historiales reales y una validación específica.

Para repetir el entrenamiento de forma opcional, ejecuta estos comandos desde la raíz con Python 3.12. Después, reconstruye la imagen para incorporar los pesos actualizados.

```powershell
py -3.12 -m pip install -r server/ml/requirements.txt
py -3.12 server/ml/entrenar.py
py -3.12 server/ml/exportar.py
```

## Desarrollo en Windows sin Docker

Para trabajar desde VS Code, usa Node.js 24 y una instancia de MariaDB con los SQL importados. Configura `DB_HOST=127.0.0.1` en el `.env` de la raíz si MariaDB se ejecuta en la misma PC. Abre una terminal para el servidor.

```powershell
cd server
npm.cmd ci
$env:PORT = '5000'
node --env-file=../.env --watch src/index.js
```

Abre otra terminal desde la raíz del repositorio para iniciar el cliente.

```powershell
cd client
npm.cmd ci
npm.cmd start
```

Entra a `http://localhost:3000`. El proxy del cliente reenvía `/api` a `127.0.0.1:5000`. En Docker se compila React en `client/build` y se copia el resultado a `client/dist` dentro de la imagen final.

## Organización del equipo

| Integrante | Responsabilidad | Archivos principales |
| --- | --- | --- |
| **1 · Esteban** | Cliente React y Bootstrap, consulta ciudadana, trámites y currículos. | `client/` |
| **2 · Jorge** | API Express, validaciones, sesión, persistencia e inferencia. | `server/` |
| **3 · Cristian** | Base de datos normalizada, XAMPP, Docker y configuración de red. | `database/`, `Dockerfile`, `compose*.yaml` y `.env.example` |

## Problemas frecuentes

| Qué ocurre | Qué revisar |
| --- | --- |
| El puerto `5000` ya está en uso | Cambia `HOST_PORT` en `.env`, vuelve a levantar Docker y usa la URL con el nuevo puerto. |
| La API indica que la base no está disponible | En Docker demo, revisa el estado de `db` y los logs. En XAMPP, revisa MySQL, puerto, cuenta e importación del esquema y los catálogos. |
| La clave del personal no funciona | Confirma que `.env` está junto a `compose.yaml`, revisa `ADMIN_PASSWORD` y vuelve a levantar el servicio web. |
| PowerShell bloquea `npm.ps1` | Ejecuta los comandos con `npm.cmd`. |