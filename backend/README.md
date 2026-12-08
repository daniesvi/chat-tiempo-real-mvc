# Chat en tiempo real con arquitectura MVC

Backend de mensajería: API REST (Express 5) + tiempo real (Socket.IO) + PostgreSQL con Prisma 7. Autenticación con JWT.

## Inicio rápido
Con Docker Desktop abierto, desde la raíz: `bun iniciar.js` (o doble clic en `iniciar.bat`, o Ctrl+Shift+B en VS Code). Luego abre http://localhost:5173 en una ventana normal y otra privada. PostgreSQL usa el puerto 5433.

## Requisitos
- [Bun](https://bun.sh), Docker con Compose y Postman.

## Puesta en marcha
Desde la carpeta raíz (`chat-app/`):
```powershell
docker compose up -d
docker compose ps        # espera el estado "healthy"
```
Desde `chat-app/backend/`:
```powershell
bun install
copy .env.example .env   # pon un JWT_SECRET aleatorio de 32+ caracteres
bun run db:migrate --name init
bun run db:generate
bun run dev              # http://localhost:3000
```
Generar un JWT_SECRET: `bun -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`

## Pruebas
- **Automática** (con el servidor en marcha): `bun run test:api` ejecuta ~40 comprobaciones de REST y Socket.IO.
- **Chat en terminal** (dos usuarios):
  ```powershell
  bun run test:chat "TOKEN_JUNIOR" "ID_CONVERSACION"
  bun run test:chat "TOKEN_ANA" "ID_CONVERSACION"
  ```
  Los tokens salen de `POST /api/auth/login`. Importa `Chat-MVC.postman_collection.json` en Postman.

## Endpoints
| Método y ruta | Descripción |
|---|---|
| POST /api/auth/register | Crea usuario (201: `user`, `token`) |
| POST /api/auth/login | Inicia sesión (200: `user`, `token`) |
| GET /api/users | Lista usuarios (requiere token) |
| POST /api/conversations | Crea conversación (`title?`, `memberIds`) |
| GET /api/conversations | Conversaciones del usuario |
| GET /api/conversations/:id/messages?limit&before | Historial paginado |
| POST /api/conversations/:id/messages | Guarda un mensaje y emite `message:new` |
| GET /api/health | Comprueba PostgreSQL |

Socket.IO: conectar con `auth: { token }`; enviar `message:send` `{ conversationId, content }` (con callback); recibir `message:new`.

## Estructura
`prisma/` modelo · `src/routes` rutas · `src/controllers` controladores · `src/services` lógica compartida REST/Socket.IO · `src/sockets` tiempo real · `src/middlewares` · `src/validators` (Zod) · `src/utils` · `scripts/` clientes de prueba.
