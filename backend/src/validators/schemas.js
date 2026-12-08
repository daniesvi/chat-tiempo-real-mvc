import { z } from "zod";

export const uuidSchema = z.string().uuid("Identificador inválido");

const emailSchema = z.string().trim().toLowerCase().email("Correo inválido");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(100),
  email: emailSchema,
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .refine((v) => Buffer.byteLength(v, "utf8") <= 72, {
      message: "La contraseña no puede superar 72 bytes",
    }),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "La contraseña es obligatoria"),
});

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
  memberIds: z.array(uuidSchema).min(1, "Indica al menos un participante"),
});

export const messageSchema = z.object({
  content: z.string().trim().min(1, "El mensaje no puede estar vacío").max(4000),
});

// Para Socket.IO, donde el ID de la conversación viaja en el mismo objeto.
export const socketMessageSchema = messageSchema.extend({
  conversationId: uuidSchema,
});

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  before: uuidSchema.optional(),
});
