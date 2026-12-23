#!/bin/sh
# Takes the migrations over from oevDB, which has to be next to this repository. Never change them here.
set -e
from="${1:-../oevDB}/supabase/migrations"
[ -d "$from" ] || { echo "No $from. Clone oevDB next to this repository, or say where it is." >&2; exit 1; }
rm -f supabase/migrations/*.sql
cp "$from"/*.sql supabase/migrations/
