# AeroFleet Manager
Aplicación académica de gestión de flotas. Node.js, Express, MongoDB y JWT. Cada usuario administra únicamente sus propios registros.

## Instalación en Windows (PowerShell)
1. Instala Node.js LTS, MongoDB Community Server (como servicio), Git y Postman. Alternativamente usa MongoDB Atlas con un usuario de base de datos y acceso de red autorizado.
2. Abre esta carpeta en VS Code y ejecuta `npm install`.
3. Ejecuta `Copy-Item .env.example .env`.
4. Genera una clave con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` y pega el resultado en JWT_SECRET dentro de .env. Para Atlas sustituye MONGODB_URI por la URI de conexión con credenciales propias.
5. Ejecuta `npm start` y abre http://localhost:3000. No uses Live Server ni abras el HTML directamente.
6. Crea una cuenta de prueba, inicia sesión y registra, edita y elimina aeronaves. Recarga para verificar persistencia. No uses contraseñas personales.

## GitHub y Render
Crea un repositorio público y sube el código incluyendo .env.example y .gitignore, nunca .env ni node_modules. En Render crea un Web Service desde ese repositorio, build command `npm install`, start command `npm start`. Configura MONGODB_URI (Atlas accesible desde Render) y JWT_SECRET como variables privadas. Render asigna PORT. Autoriza en Atlas las IP de salida del servicio cuando sea posible. No publiques credenciales. Verifica la URL real asignada por Render y prueba CRUD de nuevo. GitHub Pages no ejecuta Node.js.

## Pruebas
Importa AeroFleet.postman_collection.json en Postman. Ejecuta las solicitudes en orden con una cuenta nueva; cambia el correo de prueba si ya existe. El login guarda el token y la creación guarda el identificador. Comprueba los códigos de respuesta. La colección es una plantilla, no evidencia de ejecución.

## Video
Muestra inicio del servidor, registro/login, alta de un Boeing 747-8i ficticio, consulta, edición, recarga y eliminación; después muestra Postman con respuestas 201, 200, 401 y 400. No muestres .env ni tokens completos. Añade enlaces reales al Word y capturas si deseas.

## Alcance
Prototipo académico, no sistema certificado para operaciones aeronáuticas. Pendiente de pruebas de integración en el entorno del estudiante. Para producción se requieren controles adicionales, como limitación de intentos de autenticación y una política de sesiones reforzada.
