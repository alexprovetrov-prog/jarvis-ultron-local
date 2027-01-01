#!/bin/zsh
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo "Установите Node.js 20+ с https://nodejs.org/ и повторите запуск."
  read -r '?Нажмите Enter для выхода. '
  exit 1
fi
echo "Откройте http://127.0.0.1:3210 в браузере. Ctrl+C — остановить."
exec node cli.mjs serve
