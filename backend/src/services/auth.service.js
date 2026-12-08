import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http-error.js";
import { createToken } from "../utils/jwt.js";
import { publicUserSelect } from "../utils/public-user.js";

export async function registerUser({ name, email, password }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new HttpError(409, "El correo ya está registrado");

  const hash = await bcrypt.hash(password, 10);

  try {
    const user = await prisma.user.create({
      data: { name, email, password: hash },
      select: publicUserSelect,
    });
    return { user, token: createToken(user.id) };
  } catch (error) {
    // Dos registros simultáneos: la restricción unique de la BD lo detecta.
    if (error.code === "P2002") {
      throw new HttpError(409, "El correo ya está registrado");
    }
    throw error;
  }
}

export async function loginUser({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = user && (await bcrypt.compare(password, user.password));

  // Mismo mensaje si falla el correo o la contraseña.
  if (!valid) throw new HttpError(401, "Credenciales inválidas");

  return {
    user: { id: user.id, name: user.name, email: user.email },
    token: createToken(user.id),
  };
}
