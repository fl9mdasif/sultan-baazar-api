import { NextFunction, Request, Response } from 'express';

// Remove Mongo operator keys ("$gt", "$where", dotted paths) from user input
// to block NoSQL operator injection through body / query / params.
const clean = (value: unknown, depth = 0): void => {
  if (depth > 10 || value === null || typeof value !== 'object') return;
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete (value as Record<string, unknown>)[key];
    } else {
      clean((value as Record<string, unknown>)[key], depth + 1);
    }
  }
};

export const sanitizeInput = (req: Request, _res: Response, next: NextFunction) => {
  clean(req.body);
  // Express 5 re-parses req.query on every access, so pin the cleaned copy.
  const query = req.query;
  clean(query);
  Object.defineProperty(req, 'query', { value: query, configurable: true, enumerable: true, writable: true });
  clean(req.params);
  next();
};
