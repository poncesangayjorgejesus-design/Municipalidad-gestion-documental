# Gestión Documental de la Municipalidad Provincial de Yau

El sistema reúne en un portal web el registro de trámites municipales, la consulta ciudadana y la revisión documental de postulaciones. El ciudadano consulta su expediente con un código. El personal registra trámites, les da seguimiento y puede estimar cuáles corren riesgo de superar su plazo. Los datos y plazos incluidos son ficticios y se usan para la demostración académica.

## Funciones principales

| Módulo | Qué permite hacer |
| --- | --- |
| **Consulta ciudadana** | Buscar un expediente por su código de 32 caracteres, ver su estado e historial, recibir avisos de cambio, marcarlos como leídos y responder una encuesta cuando el trámite se resuelve. |
| **Trámites** | Registrar expedientes, estimar el plazo de atención, buscar por código, trámite o área, filtrar por estado o riesgo, consultar la ficha, cambiar el estado según las transiciones permitidas y gestionar PDF de hasta 2 MB. |
| **Resumen de atención** | Consultar indicadores de expedientes, carga por área y promedio de las encuestas ciudadanas. |
| **Currículos** | Registrar postulaciones ficticias, verificar evidencias, consultar la orientación del modelo y guardar una decisión humana con su motivo e historial. |

El área del personal requiere una sesión. La consulta ciudadana se abre desde el mismo portal.

## Arquitectura y tecnologías

```mermaid
flowchart LR
    N["Navegador · React y Bootstrap"] -->|HTTP · API| S["Servidor · Node.js y Express"]
    S -->|Consultas SQL| D["MariaDB"]
    S -->|Inferencia| M["Pesos de los modelos Keras"]
```

- **Cliente.** React y Bootstrap presentan los formularios, tablas y avisos. Las llamadas al servidor usan rutas relativas bajo `/api`.
- **Servidor.** Node.js y Express validan las solicitudes, gestionan la sesión del personal, consultan MariaDB y ejecutan las predicciones. Los cambios de estado generan avisos en vivo mediante eventos del servidor (SSE).
- **Datos.** MariaDB usa un esquema de 16 tablas en tercera forma normal. Los catálogos, expedientes, estados, historial, avisos y postulaciones se relacionan mediante claves.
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
| `documentacion/` | Informe, diagramas, catálogo de demostración y contrato de la API. |

## Inicio rápido con Docker

**Requisitos.** Docker Desktop abierto en modo contenedores Linux. En Windows, ejecuta los comandos desde PowerShell, en la carpeta que contiene `compose.yaml`, `client/` y `server/`.

1. Abre PowerShell en la raíz del proyecto e inicia el modo de demostración.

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

3. Crea `.env` si falta. Usa `DB_HOST=host.docker.internal` con Docker Desktop y revisa que `DB_PORT` coincida con el puerto de MySQL en XAMPP. `DB_USER` y `DB_PASSWORD` deben coincidir con la cuenta preparada en MariaDB. Si esa cuenta ya existía, comprueba su contraseña vigente.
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
node --env-file=../.env --watch src/index.js
```

En otra terminal, desde la raíz, elige el comando según los scripts de tu copia del cliente.

| Copia del cliente | Comando después de `cd client` y `npm.cmd ci` | Conexión con la API |
| --- | --- | --- |
| ZIP completo con Vite | `npm.cmd run dev` | Vite usa `127.0.0.1:8000` por defecto. Abre la URL que imprime la terminal. |
| Rama `integrante-1-cliente` con `react-scripts` | `npm.cmd start` | Abre `localhost:3000`. El `setupProxy.js` del equipo reenvía `/api` a `127.0.0.1:5000`. |

Si ejecutas Node directamente con el cliente de `react-scripts`, establece `$env:PORT = '5000'` en la terminal del servidor **antes** de iniciar Node, para que coincida con ese proxy. Con Vite, deja el puerto predeterminado `8000`. Para Docker, ambas variantes deben compilar en `client/dist`. En la rama con `react-scripts`, esto se configura con `BUILD_PATH=dist` dentro de `client/.env.production`.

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