import dotenv from 'dotenv';
dotenv.config(); 

import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import projectRoutes from './routes/projectRoutes';
import taskRoutes from './routes/taskRoutes';
import teamRoutes from './routes/teamRoutes';
import uploadRoutes from './routes/uploadRoutes';
import activityRoutes from './routes/activityRoutes';
import userRoutes from './routes/userRoutes';
import messageRoutes from './routes/messageRoutes';
import { sendError } from './utils/httpError';

// Adres frontendu; bez ustawienia (demo) API przyjmuje żądania z każdej strony.
// Sesja jest w nagłówku Authorization, nie w ciasteczku, więc obca strona i tak jej nie użyje.
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

const app = express();
app.disable('x-powered-by');
const httpServer = createServer(app); // TWORZYMY SERWER HTTP DLA SOCKET.IO
const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_ORIGIN,
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 5000;

// --- MIDDLEWARES ---
app.use(cors({
  origin: CLIENT_ORIGIN,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use((req, res, next) => {
  console.log(`[API] ${req.method} ${req.url}`);
  next();
});

import { registerChatHandlers, socketAuthMiddleware } from './socketHandlers/chatHandler';

// --- SOCKET.IO LOGIC ---
// Każde połączenie musi przedstawić ważny token Supabase (handshake.auth.token)
io.use(socketAuthMiddleware);

io.on('connection', (socket) => {
  console.log(`Użytkownik połączony: ${socket.id}`);

  // Rejestrujemy handlery dla czatu
  registerChatHandlers(io, socket);

  socket.on('disconnect', () => {
    console.log(`Użytkownik rozłączony: ${socket.id}`);
  });
});

// PRZEKAZUJEMY 'io' DO REQUESTA, ŻEBYŚMY MOGLI WYSYŁAĆ NOTYFIKACJE Z KONTROLERÓW
app.use((req, res, next) => {
  (req as any).io = io;
  next();
});

// --- TRASY ---
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/users', userRoutes);
app.use('/api/messages', messageRoutes);

app.get('/', (req, res) => {
  res.send('API Mini Jira SaaS (Etap 4) działa!');
});

// Nieznany adres i nieobsłużone błędy (np. zepsuty JSON) zwracają JSON zamiast strony HTML
app.use((_req, res) => {
  res.status(404).json({ error: 'Nie znaleziono.' });
});
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(err);
  sendError(res, err);
});

// WAŻNE: ODPALAMY httpServer ZAMIAST app
httpServer.listen(PORT, () => {
  console.log(`Serwer SaaS działa na http://localhost:${PORT}`);
});
