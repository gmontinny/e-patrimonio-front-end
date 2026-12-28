#!/bin/sh
set -eu

API_URL="${API_URL:-/api/v1}"
MAP_STYLE_URL="${MAP_STYLE_URL:-/assets/map/mt-local-style.json}"
MAP_FALLBACK_STYLE_URL="${MAP_FALLBACK_STYLE_URL:-https://tiles.openfreemap.org/styles/liberty}"
MAP_LOCAL_CATALOG_URL="${MAP_LOCAL_CATALOG_URL:-/tiles/catalog}"
MAP_LOCAL_SOURCE_NAME="${MAP_LOCAL_SOURCE_NAME:-mato-grosso}"
MAP_DEFAULT_LNG="${MAP_DEFAULT_LNG:--56.0979}"
MAP_DEFAULT_LAT="${MAP_DEFAULT_LAT:--15.6014}"
MAP_DEFAULT_ZOOM="${MAP_DEFAULT_ZOOM:-12}"

cat <<EOF > /usr/share/nginx/html/env.js
window.__EPATRIMONIO_CONFIG__ = {
  apiUrl: '${API_URL}',
  map: {
    localStyleUrl: '${MAP_STYLE_URL}',
    fallbackStyleUrl: '${MAP_FALLBACK_STYLE_URL}',
    localCatalogUrl: '${MAP_LOCAL_CATALOG_URL}',
    localSourceName: '${MAP_LOCAL_SOURCE_NAME}',
    defaultCenter: [${MAP_DEFAULT_LNG}, ${MAP_DEFAULT_LAT}],
    defaultZoom: ${MAP_DEFAULT_ZOOM},
  },
};
EOF
