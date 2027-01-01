#!/usr/bin/env bash
# Publica el dataset granular de forma persistente (corre en GitHub Actions con GITHUB_TOKEN; nunca imprime credenciales).
#  - Rama huérfana `research-data`: manifiestos + core + features (accesible por git clone).
#  - Release `research-<datasetId>`: capas completas raw/ y norm/ (sin PII: puuid → playerKey).
set -euo pipefail
STORE="${1:-.cache/research}"
[ -f "$STORE/manifests/manifest.json" ] || { echo "No hay manifiesto en $STORE (ejecutá el pipeline primero)"; exit 1; }
ID=$(node -p "require('./$STORE/manifests/manifest.json').datasetId")
REPO="${GITHUB_REPOSITORY:?}"
echo "dataset $ID"
# 1) Rama research-data
TMP=$(mktemp -d)
git config user.name "github-actions[bot]"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
if git ls-remote --exit-code --heads origin research-data >/dev/null 2>&1; then git fetch origin research-data --depth=1 && git worktree add "$TMP/wt" FETCH_HEAD -B research-data; else git worktree add --detach "$TMP/wt" && (cd "$TMP/wt" && git checkout --orphan research-data && git rm -rf . >/dev/null 2>&1 || true); fi
rm -rf "$TMP/wt/core" "$TMP/wt/features" "$TMP/wt/manifests" "$TMP/wt/reference" "$TMP/wt/quality"
cp -r "$STORE/core" "$STORE/features" "$STORE/manifests" "$STORE/reference" "$STORE/quality" "$TMP/wt/" # timelines/ (estado del backfill) se conserva
cat > "$TMP/wt/README.md" <<EOT
# Dataset de investigación DraftMaster ($ID)
Generado por scripts/pipeline (schema draftmaster-research/1). Capas completas (raw/, norm/) en el Release research-$ID.
Capas: core = SOLO partidas competitivas válidas; reference = partidas de referencia (sin timeline completo / parciales); quality = una fila por partida (elegibilidad y motivos).
Pick order: NO disponible en Match-V5 (solo turno de bans). Ver manifests/validation.json para cobertura real por columna.
EOT
(cd "$TMP/wt" && git add -A && (git diff --cached --quiet && echo "rama sin cambios" || (git commit -m "Dataset de investigación $ID" && for i in 1 2 3 4; do git push origin HEAD:research-data && break || (git pull --rebase origin research-data && sleep 3); done)))
# 2) Release con capas completas
if gh release view "research-$ID" --repo "$REPO" >/dev/null 2>&1; then echo "release ya existe"; else
  gh release create "research-$ID" --repo "$REPO" --title "Dataset de investigación $ID" --notes "Capas raw/norm sin PII. Manifiesto en la rama research-data." --prerelease
  for f in "$STORE"/raw/*.jsonl.gz "$STORE"/norm/*.jsonl.gz "$STORE"/quality/*.jsonl.gz "$STORE"/manifests/*.json; do [ -f "$f" ] && gh release upload "research-$ID" "$f" --repo "$REPO" --clobber; done
fi
git worktree remove --force "$TMP/wt" || true
