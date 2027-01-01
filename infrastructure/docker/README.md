# Infraestructura local

Docker Compose define los servicios de infraestructura:

- **PostgreSQL 17** (`localhost:5432`): base de datos principal.
- **Redis 7** (`localhost:6379`): cache y cola de trabajos (BullMQ).

El archivo principal esta en la raiz del monorepo: `docker-compose.yml`.

```bash
docker compose up -d
docker compose ps
docker compose down
```

Los datos se conservan en los volumenes `postgres_data` y `redis_data`.
Para reiniciar desde cero: `docker compose down -v` (elimina datos locales).

La configuracion inicial de PostgreSQL vive en `infrastructure/postgres/init/`
y la de Redis en `infrastructure/redis/redis.conf`. Ambas son solo para
desarrollo local.
