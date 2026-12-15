# Syncro — Control de Diapositivas en Tiempo Real (MVP Fase 1)

Aplicación web desacoplada para presentar archivos PDF y sincronizar el cambio de diapositivas en tiempo real entre múltiples dispositivos (Host + Control Remoto móvil/laptop).

## Stack

- **Frontend (`/client`):** React, Vite, TypeScript, Tailwind CSS, `pdfjs-dist`, `socket.io-client`.
- **Backend (`/server`):** Node.js, Express, TypeScript, `socket.io`, `multer` (PDF hasta 100 MB), `cors` con soporte HTTP Range Requests.

---

## Desarrollo local (`localhost`)

Abre dos terminales en la raíz del proyecto:

### 1. Backend (`/server`)
```bash
cd server
npm install
npm run dev
```
Escucha en `http://localhost:3000` (healthcheck en `GET /health`).

### 2. Frontend (`/client`)
```bash
cd client
npm install
npm run dev
```
Disponible en `http://localhost:5173`. Por defecto apunta automáticamente a `http://localhost:3000` mediante `client/src/config.ts`.

---

## Despliegue en producción (GitHub → Render + Vercel)

### 1. Subir a GitHub
```bash
git remote add origin https://github.com/<tu-usuario>/<tu-repo>.git
git branch -M main
git push -u origin main
```

### 2. Backend en Render (`/server`)
1. En **Render**, crea un nuevo **Web Service** conectado a tu repositorio de GitHub.
2. Configura:
   - **Root Directory:** `server`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
3. Variables de entorno (ver `server/.env.example`):
   - `CLIENT_URL`: URL pública de tu frontend en Vercel (ej. `https://syncro.vercel.app`) — *Render inyecta `PORT` automáticamente*.

### 3. Frontend en Vercel (`/client`)
1. En **Vercel**, importa el mismo repositorio de GitHub.
2. Configura:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite` (detectado automáticamente)
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Variables de entorno (ver `client/.env.example`):
   - `VITE_API_URL`: URL pública de tu backend en Render (ej. `https://syncro-server.onrender.com`).
4. Las rutas directas como `/room/ABC123` ya están soportadas gracias a `client/vercel.json`.

> **Importante:** Una vez tengas la URL final de Vercel, actualiza `CLIENT_URL` en Render para habilitar CORS en las peticiones REST, la carga de PDFs en `/uploads` y Socket.IO.
