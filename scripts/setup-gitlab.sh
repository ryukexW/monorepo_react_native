#!/usr/bin/env bash
#
# setup-gitlab.sh
# Configures the GitLab project for Voir Ensemble:
#   - Fast-forward-only merge strategy
#   - Branch protection on dev and main
#   - Delete source branch after merge
#   - Pipeline must succeed before merge
#
# Prerequisites:
#   GITLAB_TOKEN    - personal access token with api scope
#   GITLAB_HOST     - GitLab host (default: git.volcanly.me)
#   PROJECT_PATH    - project path (default: voir-ensemble/monorepo)

set -euo pipefail

GITLAB_HOST="${GITLAB_HOST:-git.volcanly.me}"
PROJECT_PATH="${PROJECT_PATH:-voir-ensemble/monorepo}"
ENCODED_PATH=$(printf '%s' "$PROJECT_PATH" | sed 's/\//%2F/g')
API_BASE="https://${GITLAB_HOST}/api/v4"

if [ -z "${GITLAB_TOKEN:-}" ]; then
  echo "Error: GITLAB_TOKEN environment variable is required."
  echo "Create one at https://${GITLAB_HOST}/-/user_settings/personal_access_tokens"
  exit 1
fi

header="PRIVATE-TOKEN: ${GITLAB_TOKEN}"

echo "==> Configuring project: ${PROJECT_PATH} on ${GITLAB_HOST}"

# --------------------------------------------------------------------------
# 1. Update project settings
# --------------------------------------------------------------------------
echo "--> Setting merge method to fast-forward only"
echo "--> Enabling delete source branch after merge"
echo "--> Requiring pipeline to succeed before merge"

curl --fail --silent --show-error --request PUT \
  --header "${header}" \
  --header "Content-Type: application/json" \
  --data '{
    "merge_method": "ff",
    "remove_source_branch_after_merge": true,
    "only_allow_merge_if_pipeline_succeeds": true,
    "only_allow_merge_if_all_discussions_are_resolved": true,
    "squash_option": "default_off"
  }' \
  "${API_BASE}/projects/${ENCODED_PATH}" > /dev/null

echo "    Project settings updated."

# --------------------------------------------------------------------------
# 2. Protect branches: main
# --------------------------------------------------------------------------
echo "--> Protecting branch: main (push: maintainer, merge: maintainer)"

# Remove existing protection first (ignore errors if not protected)
curl --fail --silent --show-error --request DELETE \
  --header "${header}" \
  "${API_BASE}/projects/${ENCODED_PATH}/protected_branches/main" 2>/dev/null || true

curl --fail --silent --show-error --request POST \
  --header "${header}" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "main",
    "push_access_level": 40,
    "merge_access_level": 40,
    "unprotect_access_level": 40,
    "allow_force_push": false
  }' \
  "${API_BASE}/projects/${ENCODED_PATH}/protected_branches" > /dev/null

echo "    Branch 'main' protected."

# --------------------------------------------------------------------------
# 3. Protect branches: dev
# --------------------------------------------------------------------------
echo "--> Protecting branch: dev (push: developer, merge: developer)"

curl --fail --silent --show-error --request DELETE \
  --header "${header}" \
  "${API_BASE}/projects/${ENCODED_PATH}/protected_branches/dev" 2>/dev/null || true

curl --fail --silent --show-error --request POST \
  --header "${header}" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "dev",
    "push_access_level": 30,
    "merge_access_level": 30,
    "unprotect_access_level": 40,
    "allow_force_push": false
  }' \
  "${API_BASE}/projects/${ENCODED_PATH}/protected_branches" > /dev/null

echo "    Branch 'dev' protected."

# --------------------------------------------------------------------------
# 4. Set default branch
# --------------------------------------------------------------------------
echo "--> Setting default branch to 'dev'"

curl --fail --silent --show-error --request PUT \
  --header "${header}" \
  --header "Content-Type: application/json" \
  --data '{"default_branch": "dev"}' \
  "${API_BASE}/projects/${ENCODED_PATH}" > /dev/null

echo "    Default branch set to 'dev'."

echo ""
echo "==> GitLab project configured successfully."
echo "    Host:    ${GITLAB_HOST}"
echo "    Project: ${PROJECT_PATH}"
echo "    Merge:   fast-forward only"
echo "    Protected branches: main (maintainer), dev (developer)"
