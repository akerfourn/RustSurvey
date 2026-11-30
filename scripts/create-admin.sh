#!/usr/bin/env bash
set -euo pipefail

if [[ "$#" -gt 1 || ! -t 0 ]]; then
  printf 'Usage interactif : %s [identifiant]\n' "$0" >&2
  exit 1
fi

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
umask 077
IFS= read -rs -p 'Mot de passe administrateur : ' password
printf '\n' >&2
IFS= read -rs -p 'Confirmer le mot de passe : ' confirmation
printf '\n' >&2
if [[ "$password" != "$confirmation" ]]; then
  printf 'Les mots de passe diffèrent.\n' >&2
  exit 1
fi
printf '%s\n' "$password" | ./rustsurvey-server admin create "$@"
