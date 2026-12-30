#!/usr/bin/env bash
# Goby mon — تشغيل بنقرة (لينكس/ماك)
set -e
cd "$(dirname "$0")"
if command -v python3 >/dev/null 2>&1; then PY=python3
elif command -v python >/dev/null 2>&1; then PY=python
else
  echo "محتاج Python 3 عشان تشغل البرنامج. نزّله من https://www.python.org/downloads/ وشغّل الملف تاني."
  exit 1
fi
PORT=$("$PY" - <<'EOF'
import socket
s = socket.socket(); s.bind(('127.0.0.1', 0))
print(s.getsockname()[1]); s.close()
EOF
)
URL="http://127.0.0.1:$PORT/index.html"
echo "Goby mon شغال على: $URL"
echo "سيب الترمنال مفتوح وانت بتستخدم البرنامج. لما تقفله البرنامج بيقف."
( sleep 1
  if command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL" >/dev/null 2>&1 || true
  elif command -v open >/dev/null 2>&1; then open "$URL" >/dev/null 2>&1 || true
  else echo "افتح المتصفح بنفسك على: $URL"; fi
) &
exec "$PY" -m http.server "$PORT" --bind 127.0.0.1 --directory app
