import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http-error.js";
import { publicUserSelect } from "../utils/public-user.js";
import { socketMessageSchema, paginationSchema } from "../validators/schemas.js";
import { requireMembership } from "./conversation.service.js";

const messageSelect = {
  id: true,
  conversationId: true,
  content: true,
  createdAt: true,
  sender: { select: publicUserSelect },
};

// senderId siempre viene del token (REST) o de socket.data (Socket.IO), nunca del cliente.
export async function createMessage(senderId, input) {
  const { conversationId, content } = socketMessageSchema.parse(input);
  await requireMembership(senderId, conversationId);

  return prisma.message.create({
    data: { content, senderId, conversationId },
    select: messageSelect,
  });
}

export async function listMessages(userId, conversationId, query) {
  const { limit, before } = paginationSchema.parse(query);
  await requireMembership(userId, conversationId);

  let cursorFilter = {};
  if (before) {
    // El cursor debe pertenecer a esta misma conversación.
    const cursor = await prisma.message.findFirst({
      where: { id: before, conversationId },
      select: { id: true, createdAt: true },
    });
    if (!cursor) {
      throw new HttpError(400, "El cursor no pertenece a esta conversación");
    }
    cursorFilter = {
      OR: [
        { createdAt: { lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, id: { lt: cursor.id } },
      ],
    };
  }

  // limit + 1 para saber si existe otra página.
  const rows = await prisma.message.findMany({
    where: { conversationId, ...cursorFilter },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: messageSelect,
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const messages = page.reverse(); // orden cronológico

  return {
    messages,
    nextCursor: hasMore ? messages[0].id : null, // mensaje más antiguo de la página
  };
}
