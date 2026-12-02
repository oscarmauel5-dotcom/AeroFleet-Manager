# AeroFleet Manager 3.0 — Reto final
Actualización del avance original. Conserva los modelos MongoDB y la interfaz CRUD existente. React 18 y React Router 5 gestionan navegación y nuevas vistas (METAR y administración); el módulo original sigue en JavaScript convencional. No es una migración integral a React.

## Instalación
Node.js 22, MongoDB local o Atlas. En la carpeta del proyecto: `npm install` (genera package-lock.json actualizado), copiar `.env.example` a `.env`, configurar MONGODB_URI, JWT_SECRET aleatorio de 32 bytes o más, ADMIN_EMAIL con el correo de una cuenta propia ya registrada. `npm test` y `npm start` (compila React automáticamente). Abrir http://localhost:3000. En Windows usar npm.cmd si PowerShell bloquea npm. Para crear el administrador, registrar primero la cuenta, detener servidor, configurar ADMIN_EMAIL y reiniciar. El registro público no admite roles. No subir .env. Cambiar secretos previamente expuestos. El administrador puede bloquear/reactivar usuarios regulares; los datos de estos se conservan. El backend comprueba la cuenta en cada solicitud protegida.

## API
POST /api/auth/register, /api/auth/login; GET/PUT /api/profile; POST /api/airlines; GET /api/catalog; GET/DELETE /api/history; GET/POST /api/aircraft; GET/PUT/DELETE /api/aircraft/:id; GET /api/weather/:icao; GET /api/admin/users; PATCH /api/admin/users/:id (disabled boolean). Rutas protegidas con Bearer JWT HS256 de 2 horas. CRUD restringido al propietario. Administración exclusiva de admin. NOAA Aviation Weather Center: https://aviationweather.gov/api/data/metar?ids=MMCN&format=json; consulta informativa, no operacional. Timeout 10 s, caché 60 s, errores 400/404/502. No requiere clave.

## Pruebas
`npm test` usa Node test runner y solicitudes HTTP reales a Express con modelos simulados y respuestas meteorológicas simuladas. 14 casos aprobados en el entorno de preparación. No comprueba MongoDB real ni la API externa real. Importar colección Postman; usar cuenta de prueba regular, adminToken obtenido al iniciar sesión como administrador, targetUserId de una cuenta de prueba regular. METAR puede devolver 404 si no hay reporte. Probar CRUD, permisos, navegación y meteorología en local y producción; registrar capturas y resultados reales.

## Render
Conservar servicio existente si está autorizado. Subir código y lock generado por npm install al repositorio existente (sin .env ni node_modules). Build: npm ci; Start: npm start. Mantener MONGODB_URI y JWT_SECRET privados, añadir ADMIN_EMAIL. Verificar evento Live y URL. No se ha realizado el despliegue de esta versión. No se verificó compilación React en entorno de preparación por falta de acceso al registro npm. 
