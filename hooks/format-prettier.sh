#!/usr/bin/env bash
# PostToolUse (Edit|Write|MultiEdit): formatea el fichero modificado con Prettier.
# Solo actúa si el fichero tiene una configuración de Prettier (.prettierrc) que le aplique,
# para no reformatear código de paquetes que tienen otro estilo (p. ej. packages/api).
# Nunca bloquea: si algo falla, termina con código 0.

input="$(cat)"
file_path="$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty')"
project_dir="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
prettier="$project_dir/node_modules/.bin/prettier"

[ -z "$file_path" ] && exit 0
[ -f "$file_path" ] || exit 0
[ -x "$prettier" ] || exit 0

case "$file_path" in
  *.ts|*.js|*.html|*.css|*.json|*.md|*.scss) ;;
  *) exit 0 ;;
esac

# ¿Hay configuración de Prettier para este fichero?
config="$("$prettier" --find-config-path "$file_path" 2>/dev/null)"
[ -z "$config" ] && exit 0

"$prettier" --write --log-level warn "$file_path" >/dev/null 2>&1
exit 0
