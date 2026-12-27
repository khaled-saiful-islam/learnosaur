#!/bin/sh
# Make a copy of the project, with unfinished work, for an agent to check or build in.
# It gets its own ports and Docker name, so it can't disturb the running app.
set -eu

if [ $# -ne 3 ]; then
  echo "Use: sh scripts/copy_for_agent.sh <name> <first of 3 free ports> <folder to put it in>"
  echo "For example: sh scripts/copy_for_agent.sh qa-task3 1051 /tmp"
  exit 2
fi
name="learnosaur-$1"
port="$2"
copy="$3/$name"
cd "$(dirname "$0")/.."

if [ -e "$copy" ]; then
  echo "$copy exists already. Choose another name."
  exit 1
fi
mkdir -p "$copy"

# Everything git knows or would add. So no .env, no installed packages and no reports.
files="$(git ls-files --cached --others --exclude-standard | while IFS= read -r file; do
  if [ -e "$file" ]; then echo "$file"; fi
done)"
echo "$files" | tar -cf - -T - | tar -xf - -C "$copy"

sed -e "s/^WEB_PORT=.*/WEB_PORT=$port/" \
  -e "s/^API_PORT=.*/API_PORT=$((port + 1))/" \
  -e "s/^DB_PORT=.*/DB_PORT=$((port + 2))/" .env.example >"$copy/.env"
echo "COMPOSE_PROJECT_NAME=$name" >>"$copy/.env"

# Look before anyone starts: the files are the same, and Docker uses the new name.
echo "$files" | while IFS= read -r file; do
  cmp -s "$file" "$copy/$file" || {
    echo "Changed while copying: $file. Try again under another name."
    exit 1
  }
done
cd "$copy"
docker compose config | grep -qx "name: $name" || {
  echo "Docker doesn't use the name $name."
  exit 1
}

# A starting point, so the lead can see and merge what the agent changes.
git init -q
git add -A
git -c user.name=copy -c user.email=copy@localhost commit -qm "Starting point"
echo "Ready: $copy, at http://localhost:$port"
