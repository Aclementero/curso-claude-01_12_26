#!/usr/bin/env bash
# PreToolUse (Read): bloquea la lectura de constants.js (y de la variante con coma "constants,js").
# Código de salida 2 = Claude Code cancela la llamada y muestra el mensaje de stderr al agente.

input="$(cat)"
file_path="$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty')"

[ -z "$file_path" ] && exit 0

name="$(basename "$file_path")"
if [[ "$name" == "constants.js" || "$name" == "constants,js" ]]; then
  echo "Lectura bloqueada por hook: $name no se puede leer en este proyecto." >&2
  exit 2
fi

exit 0
