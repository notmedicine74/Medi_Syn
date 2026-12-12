#!/bin/sh
# Run once from this folder on your laptop. Git asks for your GitHub username,
# and for the password paste a fresh personal access token (repo scope).
set -e
git remote get-url origin >/dev/null 2>&1 || git remote add origin https://github.com/notmedicine74/Medi_Syn.git
git push -u origin main
