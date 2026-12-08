import { createConversationSchema } from "../validators/schemas.js";
import {
  createConversation,
  listConversations,
} from "../services/conversation.service.js";
import { createMessage, listMessages } from "../services/message.service.js";
import { broadcastMessage } from "../sockets/chat.socket.js";

export async function postConversation(req, res) {
  const data = createConversationSchema.parse(req.body);
  const conversation = await createConversation(req.userId, data);
  res.status(201).json({ conversation });
}

export async function getConversations(req, res) {
  const conversations = await listConversations(req.userId);
  res.json({ conversations });
}

export async function getMessages(req, res) {
  const result = await listMessages(req.userId, req.params.id, req.query);
  res.json(result);
}

export async function postMessage(req, res) {
  const message = await createMessage(req.userId, {
    conversationId: req.params.id,
    content: req.body?.content,
  });

  // El mensaje ya está guardado; un fallo al emitir no debe perderlo.
  try {
    await broadcastMessage(req.app.get("io"), message);
  } catch (error) {
    console.error("Falló la emisión", error);
  }

  res.status(201).json({ message });
}
