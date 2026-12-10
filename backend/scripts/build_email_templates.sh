#!/usr/bin/env bash
# Compile the MJML email sources (app/email-templates/src/*.mjml) into the
# HTML templates the backend renders (app/email-templates/build/*.html).
# Shared partials live in src/partials/ and are pulled in with <mj-include>.
set -euo pipefail

MJML_VERSION="4.18.0"
cd "$(dirname "$0")/../app/email-templates"

for source in src/*.mjml; do
    name="$(basename "${source%.mjml}")"
    npx --yes "mjml@${MJML_VERSION}" "$source" -o "build/${name}.html"
done
