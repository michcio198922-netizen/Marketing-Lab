# Marketing Lab v1.0 — aplikacja na Windows

**Viral Decoder + Hook Master + Content Analyzer** dla TikToka i Instagrama. Aplikacja działa lokalnie i nie wymaga logowania, API ani subskrypcji.

## Co działa

- **Viral Decoder:** wklej link do TikToka lub Reelsa, otwórz go w przeglądarce albo wybierz MP4 z dysku; odpowiedz na 5 pytań, zapisz analizę, obejrzyj wnioski i przenieś jej mechanizm do Hook Mastera.
- **Hook Master:** odpowiedz na pytania o produkt, odbiorcę, problem, korzyść, styl i CTA. Program przygotuje 3 warianty hooka i 5-/10-/15-sekundowy scenariusz do edycji. Możesz go zapisać lub skopiować.
- **Content Analyzer:** wpisuj statystyki filmów TikTok / Instagram; licz retencję, wskaźnik zaangażowania, zapisania, wejścia na profil; porównuj dwa filmy i dostawaj hipotezy do przetestowania.
- **Biblioteka:** zapisane scenariusze i analizy; edycja, usuwanie.
- **Pulpit:** podsumowanie zapisanych projektów i statystyk.
- **Backup:** eksport i import JSON. **CSV:** eksport statystyk w formacie otwieranym w Excelu.

**Ważne:** to program offline **bez AI**. Wklejenie linku nie oznacza, że aplikacja samodzielnie obejrzy lub zrozumie film. Pomaga analizować go poprzez pytania i dopasowuje przygotowane zasady/szablony do Twoich odpowiedzi. Dane statystyczne wpisujesz ręcznie.

## Jak otrzymać plik EXE — GitHub Actions

1. Rozpakuj `Marketing_Lab_Windows_v1_0.zip` na komputerze.
2. Utwórz na GitHubie nowe repozytorium (np. `Marketing-Lab`).
3. W repozytorium wybierz **Add file → Upload files**. Prześlij **zawartość rozpakowanego folderu**, tak by w głównym katalogu repo były `package.json`, `main.js`, `preload.js`, `index.html`, `styles.css`, `app.js`, `logic.js`, folder `assets` i `tests`.
4. **Upewnij się, że plik `.github/workflows/build-windows.yml` jest w repo.** Folder `.github` bywa ukryty i często nie wgrywa się przy przeciąganiu. Jeśli go brakuje: **Add file → Create new file**, wpisz nazwę `.github/workflows/build-windows.yml`, a zawartość skopiuj z `BUILD_WINDOWS_YAML.txt`.
5. Kliknij **Commit changes**.
6. Otwórz zakładkę **Actions → Marketing Lab - Windows EXE → Run workflow** (lub wejdź w automatyczny build po commicie).
7. Gdy build będzie zielony, na dole strony wejdź do **Artifacts → Marketing-Lab-Windows-EXE**. Pobierze się ZIP; rozpakuj go.
8. Uruchom `Marketing-Lab-Setup-1.0.0.exe` na Windows.

Nie trzeba konfigurować żadnych sekretów GitHub. Ze względu na brak płatnego certyfikatu podpisu Windows SmartScreen może pokazać ostrzeżenie o nieznanym wydawcy — to typowe dla prywatnych instalatorów. Instaluj tylko artefakt z własnego, zaufanego repo.

### Gdzie są Twoje dane?

W katalogu użytkownika Windows: `%APPDATA%/marketing-lab-desktop/marketing-lab-data.json` (lokalny plik danych Electron). Możesz go nie dotykać; w aplikacji jest **Eksportuj backup**. Dane nie są wysyłane do serwerów.

**Uwaga dotycząca MP4:** aplikacja pamięta lokalizację wybranego pliku wideo, ale nie kopiuje go do backupu. Jeśli przeniesiesz/usuniesz MP4, podgląd w analizie może przestać działać.

### Jak rozwijać projekt lokalnie

Wymagany Node.js 22:

```bash
npm install
npm start
npm run check
```

Aby zbudować instalator na Windows:

```bash
npm run dist
```

Instalator powstanie w `dist/`.
