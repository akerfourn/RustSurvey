#!/usr/bin/env bash
set -euo pipefail

if [[ "$#" -ne 2 || "$EUID" -ne 0 ]]; then
  printf 'Dans une VM Ubuntu jetable : sudo bash %s paquet.deb mise-a-jour.deb\n' "$0" >&2
  exit 1
fi
if [[ -e /etc/rustsurvey || -e /var/lib/rustsurvey ]]; then
  printf 'La VM contient déjà une installation RustSurvey.\n' >&2
  exit 1
fi

initial=$(realpath -- "$1")
upgrade=$(realpath -- "$2")
dpkg --compare-versions "$(dpkg-deb -f "$initial" Version)" lt "$(dpkg-deb -f "$upgrade" Version)"
configuration=/etc/rustsurvey/.env
database=/var/lib/rustsurvey/rustsurvey.db
apt_command=(apt-get -o Dpkg::Use-Pty=0 -q -y)

check_http() {
  local base=$1
  for attempt in {1..20}; do
    if [[ $(curl -fs --max-time 2 "$base/api/health") == ok ]]; then
      curl -fsS --max-time 5 "$base/admin" >/dev/null
      return
    fi
    sleep 1
  done
  journalctl -u rustsurvey -n 20 --no-pager >&2
  return 1
}

"${apt_command[@]}" install "$initial"
systemctl is-enabled rustsurvey
systemctl is-active rustsurvey
systemd-analyze verify /usr/lib/systemd/system/rustsurvey.service
check_http http://127.0.0.1:3000
test "$(stat -c '%U:%G:%a' "$configuration")" = root:rustsurvey:640
test "$(stat -c '%U:%G:%a' "$database")" = rustsurvey:rustsurvey:600
test -d /var/lib/rustsurvey/media

python3 - <<'PY'
import json
import os
import pty
import select
from urllib.request import urlopen

url = "http://127.0.0.1:3000/api/admin/session"
with urlopen(url, timeout=5) as response:
    assert json.load(response)["configured"] is False

password = b"synthetic-deb-test-password"
pid, terminal = pty.fork()
if pid == 0:
    os.environ["DATABASE_URL"] = "sqlite::memory:"
    os.execv("/usr/sbin/rustsurvey-admin", ["rustsurvey-admin", "create", "test-pilote"])


def expect_prompt(prompt):
    output = b""
    while prompt not in output:
        readable, _, _ = select.select([terminal], [], [], 10)
        assert readable, "Timed out waiting for the admin CLI prompt"
        chunk = os.read(terminal, 4096)
        assert chunk, "The admin CLI exited before the prompt"
        output += chunk
    assert password not in output, "The admin CLI echoed the password"


expect_prompt(b"Mot de passe administrateur : ")
os.write(terminal, password + b"\n")
expect_prompt(b"Confirmer le mot de passe : ")
os.write(terminal, password + b"\n")
expect_prompt("Compte administrateur créé.".encode())
_, status = os.waitpid(pid, 0)
os.close(terminal)
assert os.waitstatus_to_exitcode(status) == 0
with urlopen(url, timeout=5) as response:
    assert json.load(response)["configured"] is True
PY

sed -i 's/^BIND_ADDRESS=127\.0\.0\.1:3000$/BIND_ADDRESS=127.0.0.1:3100/' "$configuration"
"${apt_command[@]}" install "$upgrade"
systemctl is-enabled rustsurvey
check_http http://127.0.0.1:3100
grep -qx 'BIND_ADDRESS=127.0.0.1:3100' "$configuration"
curl -fsS --max-time 5 http://127.0.0.1:3100/api/admin/session | grep -q '"configured":true'

"${apt_command[@]}" remove rustsurvey
if systemctl is-active --quiet rustsurvey; then
  printf 'Le service est encore actif après suppression.\n' >&2
  exit 1
fi
test -f "$configuration"
test -s "$database"

"${apt_command[@]}" purge rustsurvey
test ! -e "$configuration"
test -s "$database"
printf 'Installation, CLI, mise à jour et désinstallation vérifiées.\n'
