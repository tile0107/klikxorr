🎮 MD-chan ROG Edition — Idle Clicker & Ranking Devów

Klikaj, ulepszaj sprzęt ASUS ROG, odblokowuj stroje na postaci SVG i zrzuć Linusa Torvaldsa z 1. miejsca w rankingu developerów!

MD-chan ROG Edition to lekka, przeglądarkowa gra typu Idle Clicker utrzymana w stylistyce GitHub Dark oraz gamingowej serii ASUS Republic of Gamers (ROG). Projekt nie wymaga żadnego budowania (zero-build) ani instalowania paczek — działa od razu po otwarciu w przeglądarce lub wrzuceniu na GitHub Pages.

✨ Główne funkcje gry

💖 Interaktywna postać MD-chan (Wektorowe SVG)

Dynamiczna mimika i cząsteczki: MD-chan reaguje na kliknięcia, trafienia krytyczne (CRIT! x3) oraz zakupy w garderobie.

Podświetlenie Aura Sync RGB: Animowane, płynnie zmieniające się podświetlenie LED na słuchawkach i laptopie ROG z możliwością przełączenia w tryb klasycznej czerwieni (ROG Crimson).

Syntezator dźwięków SFX (Tone.js): Lekkie efekty dźwiękowe generowane na żywo w przeglądarce (z opcją wyciszenia jednym kliknięciem).

30 spersonalizowanych tekstów: MD-chan zwraca się do gracza po imieniu/nicku (z automatyczną odmianą polskich imion przez wołacz!) i rzuca programistyczno-biurowymi memami.

📈 Progresja do Lv. 100 i Mechaniki Idle

100 poziomów i 16 rang: Od Nieznajomego z Terminala (Lv. 1) aż po Absolutnego Overlorda MD-chan ♥ [MAX] (Lv. 100).

System Combo i Krytyków: Szybkie klikanie buduje mnożnik Combo (do x3.0), a każde kliknięcie ma szansę na trafienie krytyczne (x3 MD i x3 EXP).

Losowe eventy GOLDEN PR!: Co jakiś czas na ekranie pojawia się złoty przycisk zapewniający natychmiastowy zastrzyk punktów MD i doświadczenia.

Prestiż (git push --force): Zresetuj bieżący postęp, aby zdobyć Gwiazdy Prestiżu — każda gwiazda daje stały bonus +25% do całej produkcji MD.

🛒 Sklep Ulepszeń i Garderoba SVG

12 ulepszeń sprzętu i automatyzacji: Od Klawiatury ROG Strix i Skryptu auto_pat.py, przez Klaster Kubernetes, aż po Serwerownię Sfery Dysona.

8 strojów (wybierz 1 aktywny): Zmieniają wygląd MD-chan bezpośrednio na grafice SVG (m.in. Cyber-Pokojówka ROG, Bluza Oversize </>, Cyber-Kimono Sakura ROG, Zbroja Walkirii ROG Astral) i dodają stały bonus procentowy.

8 gadżetów (łącz wszystkie naraz!): Kocie Uszka RGB, Okulary Blue-Light, Kubek Korpo Kawa 404, Wizjer Taktyczny HUD, Aureola Kodera Git, Mini-Dron Bit-Chan AI, Skrzydła Mecha-ROG oraz Orbita Kryształów RGB.

🏆 Ranking Devów, Osiągnięcia i Odznaka GitHub

Ranking 15 rywali (do Lv. 100): Rywalizuj z postaciami takimi jak Anonim z Wykopu, Marek (StackOverflow Copy), Sama MD-chan (Boss ROG) czy Linus Torvalds (Git).

16 osiągnięć (Trofeów): Wyzwania za kliknięcia, kolekcjonowanie garderoby, produkcję pasywną, poziomy i zdobycie 1. miejsca w rankingu.

Auto-zapis i zarobek offline: Postęp zapisuje się automatycznie w localStorage przeglądarki, a po powrocie do gry MD-chan nalicza punkty zdobyte podczas Twojej nieobecności.

Generator odznaki shields.io: Wygeneruj gotowy kod Markdown z Twoim nickiem, poziomem i miejscem w rankingu, aby wkleić go do swojego README.md na GitHubie.

Pełna responsywność (RWD): Układ dostosowany zarówno do monitorów desktopowych, jak i smartfonów (na mobile sklep ulepszeń znajduje się bezpośrednio pod MD-chan).

📁 Struktura projektu

Projekt składa się z 4 przejrzystych plików statycznych:

md-chan-rog-clicker/
├── index.html    # Struktura strony, modal powitalny, układ RWD oraz wektorowe SVG postaci MD-chan
├── style.css     # Animacje klatek kluczowych (lewitacja, cząsteczki) oraz customowy scrollbar
├── data.js       # Baza danych: 8 strojów, 8 gadżetów, 12 ulepszeń, 15 rywali, 16 rang i 30 dialogów
├── game.js       # Silnik gry, pętla idle, zapis localStorage, dźwięki Tone.js i generator odznak
└── README.md     # Dokumentacja projektu


🚀 Jak uruchomić i wdrożyć

Uruchomienie lokalne

Pobierz wszystkie pliki projektu do jednego folderu.

Otwórz plik index.html w dowolnej nowoczesnej przeglądarce (Chrome, Firefox, Edge, Safari).

Podaj swój nick w oknie powitalnym i zacznij klikać!

Publikacja na GitHub Pages (za darmo)

Utwórz nowe repozytorium na GitHubie i wrzuć do niego pliki index.html, style.css, data.js, game.js oraz README.md.

Wejdź w zakładkę Settings → Pages w swoim repozytorium.

W sekcji Build and deployment wybierz źródło Deploy from a branch, ustaw gałąź main (katalog /root) i kliknij Save.

Po około minucie Twoja gra będzie dostępna publicznie pod adresem https://<twoj-nick>.github.io/<nazwa-repozytorium>/.

🛠️ Wykorzystane technologie

HTML5 & Inline SVG - wektorowa, warstwowa ilustracja postaci MD-chan z dynamicznym przełączaniem ubioru i akcesoriów.

Tailwind CSS (CDN) - nowoczesny interfejs typu bento grid w palecie kolorów GitHub Dark (#0d1117, #161b22) i akcentach ROG (#ff003c).

Vanilla JavaScript (ES6+) - silnik gry działający w 10 FPS dla płynnego naliczania przyrostów, obsługi osiągnięć i zapisu stanu.

Tone.js — proceduralna synteza dźwięków bez potrzeby ładowania zewnętrznych plików .mp3/.wav.

Shields.io — dynamiczne generowanie odznak Markdown na podstawie aktualnych statystyk gracza.

📜 Licencja

Projekt udostępniany na licencji MIT - możesz go dowolnie modyfikować, rozbudowywać o własne stroje SVG i hostować na swoim profilu GitHub.
