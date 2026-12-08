import { HttpError } from "../utils/http-error.js";
import { verifyToken } from "../utils/jwt.js";

export function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    throw new HttpError(401, "Token requerido");
  }

  // El userId sale del token verificado, nunca del cuerpo de la solicitud.
  req.userId = verifyToken(token).sub;
  next();
}
