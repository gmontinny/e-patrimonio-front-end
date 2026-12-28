# Gera o pacote vetorial OpenStreetMap do Estado de Mato Grosso (mato-grosso.pmtiles)
# 100% gratuito usando Planetiler (OpenMapTiles schema) + Geofabrik Brazil Centro-Oeste
# Bounding Box MT (WGS 84 / SRID 4326): minLon=-61.64, minLat=-18.04, maxLon=-50.22, maxLat=-7.35

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$mapDataDir = Join-Path $projectRoot "map-data"

New-Item -ItemType Directory -Force -Path $mapDataDir | Out-Null

Write-Host "Gerando tiles vetoriais OpenStreetMap do Estado de Mato Grosso em: $mapDataDir\mato-grosso.pmtiles" -ForegroundColor Cyan
Write-Host "Fonte gratuita: Geofabrik (brazil/centro-oeste) recortado para o estado de MT..." -ForegroundColor Yellow

docker run --rm `
  -e JAVA_TOOL_OPTIONS="-Xmx2g" `
  -v "${mapDataDir}:/data" `
  ghcr.io/onthegomap/planetiler:latest `
  --download `
  --area=brazil/centro-oeste `
  --bounds=-61.64,-18.04,-50.22,-7.35 `
  --output=/data/mato-grosso.pmtiles `
  --force

Write-Host "Concluido! Suba o servidor vetorial com: docker compose up -d tiles-mt" -ForegroundColor Green
