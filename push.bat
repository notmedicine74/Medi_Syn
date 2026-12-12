@echo off
rem Run once from this folder on Windows. Git asks for your GitHub username and a fresh token as the password.
git remote get-url origin >nul 2>&1 || git remote add origin https://github.com/notmedicine74/Medi_Syn.git
git push -u origin main
pause
