import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { HttpError } from "./http-error.js";

export function createToken(userId) {
  return jwt.sign({}, env.JWT_SECRET, {
    algorithm: "HS256",
    subject: userId,
    expiresIn: "8h",
  });
}

// Devuelve el payload completo (sub y exp). Socket.IO usa exp para cerrar la conexión.
export function verifyToken(token) {
  try {
    return jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw new HttpError(401, "Token inválido o expirado");
  }
}
