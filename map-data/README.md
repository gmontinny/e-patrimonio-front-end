# Base Vetorial OpenStreetMap — Estado de Mato Grosso

Esta pasta é montada como volume somente leitura no serviço `tiles-mt` (`ghcr.io/maplibre/martin`) do `docker-compose.yml`.

Para gerar localmente o arquivo `mato-grosso.pmtiles` (100% gratuito via Planetiler + Geofabrik, recortado para o bounding box de MT `[-61.64, -18.04, -50.22, -7.35]`):

```powershell
.\scripts\build-mt-vector-tiles.ps1
docker compose up -d tiles-mt
```

Enquanto `mato-grosso.pmtiles` não estiver presente, o Front-End alterna automaticamente para o estilo vetorial gratuito **OpenFreeMap** (`MAP_FALLBACK_STYLE_URL`).
