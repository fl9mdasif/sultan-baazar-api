import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import express, { Application, NextFunction, Request, Response } from 'express';
import globalErrorHandler from './app/middlewares/globalErrorHandler';
import notFound from './app/middlewares/notFound';
import { apiRateLimit } from './app/middlewares/apiRateLimit';
import { sanitizeInput } from './app/middlewares/sanitizeInput';
import router from './app/routes';

const app: Application = express();

// Behind Hostinger's reverse proxy: use the real client IP (rate limits) and hide Express.
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // images/API are consumed from the storefront origin
  hsts: { maxAge: 15552000, includeSubDomains: true },
}));

const allowedOrigins = [
  'http://localhost:3000',
  'https://sultanbaazar.com',
  'https://www.sultanbaazar.com',
];

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(null, false); // no CORS headers → browser blocks it; no 500
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie', 'X-Requested-With'],
}));

app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(sanitizeInput);
app.use('/api/v1', apiRateLimit, router);

app.get('/', (_req: Request, res: Response) => {
  res.send('sultan-bazar-server is running....');
});

app.use(notFound);
app.use(globalErrorHandler);

export default app;
