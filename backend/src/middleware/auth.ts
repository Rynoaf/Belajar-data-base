import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
  user?: { id: number; role: string; name: string };
}

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Silakan login terlebih dahulu' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { id: number; role: string; name: string };
    req.user = decoded;
    next();
  } catch {
    res.status(403).json({ error: 'Sesi habis / token tidak valid' });
  }
};

export const adminOnly = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.user?.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Akses ditolak: Hanya untuk Admin' });
  }
  next();
};
