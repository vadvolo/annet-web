# План работ: Frontend для annet-oil

> Веб-интерфейс к [annet-oil](https://github.com/vadvolo/annet-oil) — Go REST API/оркестратору `annet`
> для управления сетевыми устройствами (генерация конфигов, diff, деплой, операционное состояние, проверки).

## 1. Стек

| Слой | Решение |
|------|---------|
| Сборка | **Vite** + **React 18** + **TypeScript** |
| Роутинг | react-router-dom v6 |
| Данные/кэш | **TanStack Query** (React Query) v5 |
| Стили | **Tailwind CSS** (тёмная ops-тема) + собственные компоненты |
| HTTP | нативный `fetch`-клиент с Bearer-токеном |
| Доставка | Docker (multi-stage) → nginx, `docker-compose`, `Makefile` |

Режим API: **только реальный** annet-oil (без моков). База и токен задаются в UI (Login) и/или через `VITE_API_BASE`.

## 2. Модель API (сверено с исходниками annet-oil, ветка `main`)

- База: `/api/v0`, порт `8080`. **Все** маршруты требуют `Authorization: Bearer <token>` (включая `/health`).
- Конфиг-команды `gen` / `diff` / `patch` / `deploy` — общий `CommandRequest`
  (`filters: []hostname`, `container`, `generators`, `exclude_generators`, `dry_run`, `parallel`, `timeout`, `quiet`, `extra_args`, `environment`)
  → `CommandResponse` (`success`, `results{host→{container,exit_code,stdout,stderr,error,duration}}`, счётчики).
  Таргетинг только по списку hostname + опц. `container`. Фильтры vendor/platform/pattern — на `/inventory`.
- `POST /execute` — выполнение **read-only** команд на устройстве (`host`, `command`, `device?`) → `{output,error,status}`.
- `GET/POST /state` — норм. опер. состояние (`facts,interfaces,lldp,mac,arp,routes,all`).
- `GET/POST /check` — доступность/порты/SSH-логин.
- `GET/POST /featureset` — матрица поддержки фич по vendor/model/version.
- `GET /inventory` (фильтры `vendor,platform,pattern`), `POST /inventory/reload`.
- `GET /containers`, `GET/POST/DELETE /routing`.
- `GET /health`, `GET /health/extended` (gnetcli/status).

## 3. Карта экранов (из TASK.md + расширения)

- **Login** — ввод базового URL API и токена, валидация через `/health`, хранение в localStorage.
- **Index / Dashboard** — здоровье сервиса (`/health/extended`), статусы контейнеров (`/containers`),
  сводка инвентаря, быстрые действия.
- **Inventory** — таблица устройств (`/inventory`) с фильтрами (vendor / platform / поиск по hostname),
  hot-reload (`/inventory/reload`), переход в карточку устройства.
- **Device** (карточка устройства, вкладки):
  - **Operational State** (`/state`) — facts, interfaces, LLDP, MAC, ARP, routes; выбор секций + force.
  - **Diff → Deploy** (`/diff` для хоста → `/deploy`) — просмотр diff, деплой (с dry-run).
  - **Exec Commands** (`/execute`) — раннер read-only команд, история в сессии.
  - **Check** (`/check`) — проба доступности (порты, логин, таймаут).
- **Diff** (самостоятельный) — *Calculate Diff*: набор целей по hostname / выборке из инвентаря
  (vendor / role / pattern) / контейнеру → `/diff` → **Deploy** (`/deploy`, dry-run).
- **Дополнительно (качество)**:
  - **Featureset** — поиск поддержки фич по vendor/model/version.
  - **Containers** — статусы оркестрируемых контейнеров.
  - **Routing** — управление маппингом hostname → container.

## 4. Архитектура фронтенда

```
frontend/src/
  lib/         api.ts (fetch+Bearer, ApiError), types.ts (все типы API), queryClient.ts
  auth/        AuthContext, Login, ProtectedRoute
  components/  Layout, Sidebar, Topbar, ui/* (Button, Card, Badge, Input, Select,
               Table, Tabs, Modal, Spinner, Toast, DiffViewer, CodeBlock, StatCard,
               EmptyState, CommandResult, PageHeader …)
  pages/       Dashboard, Inventory, DeviceDetail, Diff, Featureset, Containers,
               Routing, Login, NotFound
  hooks/       React Query-хуки на каждый эндпоинт
```

Принципы: типобезопасность (типы = контракт API), единый fetch-клиент, обработка ошибок
(401 → logout, тосты), состояния loading/empty/error на всех экранах, доступность и адаптив.

## 5. Обвязка сборки

- `frontend/Dockerfile` — multi-stage (node build → nginx), `nginx.conf` с SPA-fallback и прокси `/api` на backend.
- `docker-compose.yaml` — сервис `frontend` (+ опц. подключение к annet-oil).
- `Makefile` — `build`, `run`, `stop`, `restart` (+ `logs`, `dev`).
- `.env.example`, `.env`, `.gitignore`.

## 6. Порядок выполнения

1. Плейн + скелет проекта (Vite/TS/Tailwind/конфиги). ← сейчас
2. Ядро: api-клиент, типы, auth, layout, ui-кит.
3. Экраны по списку TASK.md (Dashboard → Inventory → Device → Diff) + доп. экраны.
4. Docker/compose/Makefile/env.
5. Прогон сборки, smoke-проверка UI.
