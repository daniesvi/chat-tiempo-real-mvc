import { ZodError } from "zod";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http-error.js";
import { verifyToken } from "../utils/jwt.js";
import { createMessage } from "../services/message.service.js";
import { getMemberIds } from "../services/conversation.service.js";

// Emite solo a las salas personales de los participantes.
export async function broadcastMessage(io, message) {
  const memberIds = await getMemberIds(message.conversationId);
  const rooms = memberIds.map((id) => `user:${id}`);
  io.to(rooms).emit("message:new", message);
}

function socketErrorMessage(error) {
  if (error instanceof ZodError) return "Mensaje inválido";
  if (error instanceof HttpError) return error.message;
  console.error("Error en message:send", error); // detalle solo en el servidor
  return "No se pudo enviar el mensaje";
}

export function configureChatSocket(io) {
  // Autenticación de la conexión (una sola vez, al conectar).
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Token requerido"));

      const payload = verifyToken(token);
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true },
      });
      if (!user) return next(new Error("Usuario no encontrado"));

      socket.data.userId = user.id;
      socket.data.tokenExp = payload.exp; // segundos
      next();
    } catch {
      next(new Error("Token inválido o expirado"));
    }
  });

  io.on("connection", (socket) => {
    const { userId } = socket.data;

    // Sala personal y desconexión al vencer el JWT.
    socket.join(`user:${userId}`);

    const msLeft = socket.data.tokenExp * 1000 - Date.now();
    const expiryTimer = setTimeout(
      () => socket.disconnect(true),
      Math.min(Math.max(msLeft, 0), 2_147_483_647),
    );
    socket.on("disconnect", () => clearTimeout(expiryTimer));

    // Recibir, guardar, emitir y confirmar.
    socket.on("message:send", async (data, callback) => {
      const reply = typeof callback === "function" ? callback : () => {};
      try {
        if (Date.now() >= socket.data.tokenExp * 1000) {
          socket.disconnect(true);
          return reply({ ok: false, error: "Sesión expirada" });
        }

        const message = await createMessage(socket.data.userId, data);

        try {
          await broadcastMessage(io, message);
        } catch (error) {
          console.error("Falló la emisión", error);
        }

        reply({ ok: true, message });
      } catch (error) {
        reply({ ok: false, error: socketErrorMessage(error) });
      }
    });
  });
}
