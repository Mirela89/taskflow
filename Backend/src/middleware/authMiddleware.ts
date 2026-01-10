import { RequestHandler } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import cookieParser from "cookie-parser";

export default [
  cookieParser(),
  ((req, res, next) => {
    // Caută token în cookie SAU în header
    let token = req.cookies.token as string | undefined;
    
    // Dacă nu e în cookie, verifică header-ul Authorization
    if (!token) {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7); // Remove 'Bearer ' prefix
      }
    }
    
    if (!token) return res.status(401).json({ error: "Neautentificat." });

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JwtPayload;
      req.user = decoded;
      next();
    } catch {
      res.status(403).json({ error: "Sesiune invalidă." });
    }
  }) as RequestHandler,
];