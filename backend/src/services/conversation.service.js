import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http-error.js";
import { publicUserSelect } from "../utils/public-user.js";
import { uuidSchema } from "../validators/schemas.js";

const withMembers = {
  members: { include: { user: { select: publicUserSelect } } },
};

function toConversationDto(c) {
  return {
    id: c.id,
    title: c.title,
    createdAt: c.createdAt,
    members: c.members.map((m) => m.user),
  };
}

export async function createConversation(userId, { title, memberIds }) {
  // Agrega al usuario autenticado y elimina IDs repetidos.
  const uniqueIds = [...new Set([userId, ...memberIds])];

  if (uniqueIds.length < 2) {
    throw new HttpError(400, "La conversación necesita al menos dos usuarios distintos");
  }

  const found = await prisma.user.count({ where: { id: { in: uniqueIds } } });
  if (found !== uniqueIds.length) {
    throw new HttpError(400, "Alguno de los participantes no existe");
  }

  const conversation = await prisma.conversation.create({
    data: {
      title,
      members: { create: uniqueIds.map((id) => ({ userId: id })) },
    },
    include: withMembers,
  });

  return toConversationDto(conversation);
}

export async function listConversations(userId) {
  const conversations = await prisma.conversation.findMany({
    where: { members: { some: { userId } } },
    include: withMembers,
    orderBy: { createdAt: "desc" },
  });
  return conversations.map(toConversationDto);
}

// REST y Socket.IO reutilizan esta comprobación.
export async function requireMembership(userId, conversationId) {
  uuidSchema.parse(conversationId);

  const member = await prisma.conversationMember.findUnique({
    where: { userId_conversationId: { userId, conversationId } },
  });

  if (!member) {
    throw new HttpError(403, "No perteneces a esta conversación");
  }
}

export async function getMemberIds(conversationId) {
  const members = await prisma.conversationMember.findMany({
    where: { conversationId },
    select: { userId: true },
  });
  return members.map((m) => m.userId);
}
