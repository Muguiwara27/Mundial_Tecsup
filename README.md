# 🏆 Mundial 2026 — Aplicación de Predicciones

> Sistema completo de predicciones para el Mundial de Fútbol 2026 con sistema de puntuación, salas privadas, clasificaciones y análisis inteligente.

![Stack](https://img.shields.io/badge/Stack-React%20%2B%20Node.js%20%2B%20PostgreSQL-blue)
![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED)
![NGINX](https://img.shields.io/badge/LoadBalancer-NGINX-009639)

---

## 🏗️ Arquitectura del Sistema

```
┌─────────────────────────────────────────────────────────────┐
│                    Usuario (Browser)                         │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTP :80
┌──────────────────────▼──────────────────────────────────────┐
│              NGINX Load Balancer (nginx.conf)                │
│         Algoritmo: Least Connections (round-robin)           │
│         Rate Limiting: 60 req/min API, 10 req/min Auth       │
└──────────────────────┬──────────────────────────────────────┘
          ┌────────────┼────────────┐
          ▼            ▼            ▼
    ┌──────────┐ ┌──────────┐ ┌──────────┐
    │Backend #1│ │Backend #2│ │Backend #3│   ← Node.js + Express
    │Port 3000 │ │Port 3000 │ │Port 3000 │
    └────┬─────┘ └────┬─────┘ └────┬─────┘
         └────────────┴────────────┘
                       │
         ┌─────────────┴──────────────┐
         ▼                            ▼
   ┌──────────────┐           ┌──────────────┐
   │  PostgreSQL  │           │    Redis     │
   │  (Port 5432) │           │  (Port 6379) │
   │  Datos SQL   │           │  Cache+Ses.  │
   └──────────────┘           └──────────────┘
         │
   ┌──────────────┐
   │   Frontend   │
   │ React + Vite │
   │  (Port 80)   │
   └──────────────┘
```

---

## 🎯 Sistema de Puntuación

| Regla | Puntos | Descripción |
|-------|--------|-------------|
| 🎯 Resultado Exacto | **5 pts** | Aciertas el marcador exacto (ej. 2-1 → 2-1) |
| 🏆 Ganador Correcto | **3 pts** | Aciertas quién gana o si empatan |
| 📐 Diferencia Correcta | **+2 pts** | Aciertas el margen de victoria (ej. 3-1 = 2-0) |
| 🔥 Bonus de Racha | **+2 pts** | Cada 3 predicciones consecutivas correctas |
| ⏰ Predicción Anticipada | **+1 pt** | Si predices con más de 24h de anticipación |

> **Nota**: Los puntos de Resultado Exacto (5) y Ganador Correcto (3) son mutuamente excluyentes. La Diferencia Correcta se suma al Ganador Correcto cuando aplica.

---

## 🚀 Inicio Rápido

### Prerrequisitos
- Docker Desktop instalado y corriendo
- Git

### 1. Clonar y configurar
```bash
git clone <repo-url>
cd LabSemana12

# Copiar variables de entorno
copy .env.example .env
```

### 2. Iniciar con Docker Compose (Producción - 3 instancias)
```bash
docker compose up --build -d
```

La aplicación estará disponible en: **http://localhost**

### 3. Modo Desarrollo (frontend con hot-reload)
```bash
# Terminal 1: Iniciar servicios de infraestructura
docker compose -f docker-compose.dev.yml up -d

# Terminal 2: Frontend con hot-reload
cd frontend
npm install
npm run dev
```

Frontend disponible en: **http://localhost:5173**

---

## 🔑 Credenciales por Defecto

| Rol | Email | Contraseña |
|-----|-------|-----------|
| Admin | admin@worldcup2026.com | Admin2026! |
| Demo User | leo@demo.com | Demo2026! |

---

## 📊 Escalamiento Horizontal

### Escalar a N instancias de backend
```bash
# 3 instancias (configuración por defecto)
docker compose up --build -d

# Verificar distribución de carga
curl http://localhost/health
# Ejecutar varias veces para ver diferentes instancias
```

### Verificar el balanceo de carga
```bash
# El endpoint /health retorna el hostname de cada instancia
for i in $(seq 1 10); do
  curl -s http://localhost/health | python -m json.tool
  sleep 0.5
done
```

---

## 🧪 Pruebas de Estrés (Stress Testing)

### Con k6 (Docker)
```bash
# Ejecutar prueba de estrés completa
docker run --rm -i --network worldcup_network grafana/k6 run - < stress_test.js

# Con URL personalizada
docker run --rm -i grafana/k6 run --env BASE_URL=http://localhost - < stress_test.js
```

### Etapas del Test
| Etapa | Duración | Usuarios | Propósito |
|-------|----------|----------|-----------|
| Warm-up | 30s | 0→10 | Calentamiento gradual |
| Normal | 1m | 30 | Carga de operación normal |
| Stress | 2m | 100 | Límite del sistema |
| Spike | 30s | 200 | Pico máximo |
| Recovery | 1m | 50 | Recuperación |
| Cool-down | 30s | 0 | Bajada gradual |

### Umbrales (Thresholds)
- ✅ p(95) < 2000ms (95% de requests < 2 segundos)
- ✅ p(99) < 5000ms (99% de requests < 5 segundos)
- ✅ Error rate < 5%

### Con Apache Bench (ab)
```bash
# Prueba simple: 1000 requests, 50 concurrentes
docker run --rm --network worldcup_network httpd:alpine \
  ab -n 1000 -c 50 http://nginx/health

# Endpoint de partidos (requiere token)
ab -n 500 -c 25 \
  -H "Authorization: Bearer <TOKEN>" \
  http://localhost/api/matches
```

---

## 🛠️ API Reference

### Autenticación
```http
POST /api/auth/register    # Registrar usuario
POST /api/auth/login       # Iniciar sesión
GET  /api/auth/me          # Usuario actual
```

### Partidos
```http
GET  /api/matches          # Listar partidos (con filtros)
GET  /api/matches/:id      # Detalle de partido
PUT  /api/matches/:id/score  # [Admin] Actualizar resultado
POST /api/matches          # [Admin] Crear partido
```

### Predicciones
```http
GET  /api/predictions              # Mis predicciones
POST /api/predictions              # Crear/actualizar predicción
GET  /api/predictions/match/:id    # Predicciones de un partido
```

### Salas
```http
GET  /api/rooms                    # Listar salas
POST /api/rooms                    # Crear sala
GET  /api/rooms/:id                # Detalle + clasificación
POST /api/rooms/join/:code         # Unirse por código
DELETE /api/rooms/:id/leave        # Salir de sala
GET  /api/rooms/invite/:code       # Vista previa de invitación
```

### Clasificación
```http
GET /api/leaderboard/global        # Clasificación global
GET /api/leaderboard/room/:id      # Clasificación por sala
GET /api/leaderboard/stats         # Estadísticas generales
```

### IA (Estadísticas)
```http
GET /api/ai/match/:id    # Análisis IA de un partido
GET /api/ai/tips         # Consejos y guía de puntuación
```

---

## 📁 Estructura del Proyecto

```
LabSemana12/
├── docker-compose.yml           # Producción (3 backends)
├── docker-compose.dev.yml       # Desarrollo (solo infra)
├── stress_test.js               # Test de estrés con k6
├── .env.example                 # Template de variables
├── nginx/
│   └── nginx.conf               # Configuración NGINX load balancer
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── migrations/
│   │   └── 001_initial_schema.sql
│   └── src/
│       ├── index.js
│       ├── config/
│       │   ├── database.js       # Pool PostgreSQL
│       │   ├── redis.js          # Cache Redis + fallback
│       │   ├── migrate.js
│       │   └── seed.js           # Datos del Mundial 2026
│       ├── middleware/
│       │   ├── auth.js           # JWT middleware
│       │   └── errorHandler.js
│       ├── routes/
│       │   ├── auth.js
│       │   ├── matches.js
│       │   ├── predictions.js
│       │   ├── rooms.js
│       │   ├── leaderboard.js
│       │   └── ai.js
│       └── services/
│           └── scoringService.js  # Motor de puntuación (5 reglas)
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx              # Rutas + providers
        ├── index.css            # Design system
        ├── lib/api.js           # Axios API client
        ├── context/
        │   ├── AuthContext.jsx
        │   └── ToastContext.jsx
        ├── components/
        │   └── Layout.jsx
        └── pages/
            ├── Login.jsx
            ├── Register.jsx
            ├── Dashboard.jsx
            ├── Matches.jsx
            ├── Rooms.jsx
            ├── RoomDetail.jsx
            ├── Leaderboard.jsx
            ├── Profile.jsx
            └── JoinRoom.jsx
```

---

## 🐳 Comandos Docker Útiles

```bash
# Ver logs de todos los servicios
docker compose logs -f

# Ver logs solo del backend
docker compose logs -f backend1 backend2 backend3

# Ver estado de contenedores
docker compose ps

# Detener todo
docker compose down

# Detener y eliminar volúmenes (reset total)
docker compose down -v

# Rebuild de un servicio específico
docker compose up --build backend1 -d

# Ejecutar seed manualmente
docker compose exec backend1 node src/config/seed.js

# Conectarse a la base de datos
docker compose exec postgres psql -U postgres -d worldcup
```

---

## 🏟️ Datos del Mundial 2026

La aplicación viene precargada con:
- **48 equipos** en 12 grupos (A-L)
- **72 partidos** de fase de grupos
- Estadios reales de **USA, México y Canadá**
- Partidos con fechas reales del torneo (11 junio - 19 julio 2026)

---

## 📈 Características de la IA

El módulo de análisis inteligente provee:
- 🔍 Análisis histórico de equipos (títulos, participaciones, historial)
- 📊 Probabilidades de victoria basadas en historial
- 💡 Tips estratégicos de puntuación
- 🌍 Datos del Mundial 2026 (48 equipos, 104 partidos)
- ⚽ Consejos tácticos por partido

---

## 👨‍💻 Desarrollado Para

**Laboratorio Calificado — Semana 12**  
Desarrollo en la Nube  
Mundial de Fútbol 2026 — Prediction App
