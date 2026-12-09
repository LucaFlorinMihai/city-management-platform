# Product

<!-- impeccable:product-schema 1 -->

> **Bază de evidență.** Acest document este derivat din implementarea existentă din `demo/`, `spatial-ai-service/` și `frontend/src/`. Nu au fost furnizate răspunsuri de produs separate; formulările marcate **[inferență din cod]** trebuie confirmate înainte de a deveni cerințe de produs.

## Platform

web

## Users

- Cetățeni din Cluj-Napoca care vor să raporteze, să localizeze, să urmărească și să susțină sesizări civice.
- Operatori și administratori municipali care clasifică, alocă, actualizează și auditează sesizările.
- Lucrători de teren cărora li se alocă intervenții și care pot avansa sau finaliza lucrările.

## Product Purpose

„orașul în grijă” este un registru civic pentru probleme urbane: cetățenii înregistrează sesizări cu descriere și poziție pe hartă, iar administrația le clasifică, le repartizează și le urmărește până la rezolvare. Produsul face vizibile atât starea individuală a unei sesizări, cât și imaginea operațională a întregului oraș.

Succesul observabil în implementare este ca o problemă raportată să poată fi localizată, atribuită unui departament, urmărită prin status și intervenție, iar comunitatea și echipele interne să aibă o sursă comună de adevăr.

## Positioning

Diferențiatorul implementat este un flux civic–operațional într-un singur registru: combină susținerea comunitară, starea intervențiilor și auditul cu două automatizări complementare — triere administrativă asistată de AI și analiză spațială/semantică pentru duplicate, hotspot-uri și prioritate.

## Operating Context

- Aplicația este localizată în română și este etichetată pentru Cluj-Napoca.
- Utilizatorii autentificați prin Auth0 pot trimite sesizări, vota impactul și comenta; rolurile `OPERATOR` și `ADMIN` deblochează fluxuri de lucru operaționale și raportare AI.
- Registrul se actualizează prin WebSocket/STOMP; interfața arată atât starea conexiunii, cât și notificări despre schimbări.
- Harta Leaflet permite selectarea locului la raportare, consultarea sesizărilor și afișarea clusterelor spațiale.
- Backend-ul Spring Boot persistă datele în SQLite; serviciul Python este apelat de backend pentru analiza spațială și semantică.

## Capabilities and Constraints

- Sesizările au titlu, descriere, status, categorie, departament, poziție, autor, dată și susțineri; stările expuse sunt `OPEN`, `IN_PROGRESS`, `RESOLVED`, `REJECTED` și `CLOSED`.
- Formularul de raportare acceptă o categorie opțională și coordonate de hartă. Dacă lipsesc categoria sau departamentul, backend-ul poate porni o clasificare AI asincronă, când cheia OpenAI este configurată.
- Analiza Python compară TF–IDF și distanța Haversine pentru a semnala posibile duplicate, clustere pe o rază de 350 m, scor de prioritate și SLA recomandat. Backend-ul păstrează un răspuns de rezervă când serviciul nu este disponibil.
- Fiecare cetățean are un singur vot de impact per sesizare, actualizabil pe o scară de 1–5. Pagina de prioritate ridicată agregă aceste voturi pentru sesizările active.
- Comentariile pot fi publice; rolurile operaționale pot marca note interne. Schimbările de status sunt înregistrate în jurnalul de audit.
- Intervențiile pot fi alocate utilizatorilor cu rol `ADMIN` sau `OPERATOR`, avansate între stări și finalizate cu note de rezolvare; finalizarea marchează sesizarea ca rezolvată.
- Endpointurile publice permit citirea registrului, hărții, departamentelor, categoriilor și istoricului; acțiunile de scriere și funcțiile AI cer autentificare. Politica exactă de autorizare pe rol este **[inferență din cod; necesită validare de securitate]**.
- Serviciul AI administrativ depinde de `OPENAI_API_KEY`; fără aceasta, endpointurile AI răspund controlat cu indisponibilitate de serviciu.

## Brand Commitments

- Numele și logotipul textual existente sunt „orașul în grijă”, cu descriptorul „CLUJ-NAPOCA · 2026”.
- Vocea existentă este civică, calmă și clară: „sesizare”, „registru municipal”, „intervenție”, „impact în comunitate” și explicații concrete despre status, SLA și responsabilitate.
- Nu au fost găsite ghiduri de marcă, logo-uri oficiale, afirmații publice aprobate sau reguli editoriale externe. **[neconfirmat]**

## Evidence on Hand

- Interfața React/Vite actuală: `frontend/src/App.tsx`, `frontend/src/AdminAiReportPanel.tsx`, `frontend/src/styles.css`.
- API și fluxuri de domeniu: `demo/src/main/java/citymanagement/com/demo/`.
- Analiză de duplicate și hotspot-uri: `spatial-ai-service/main.py`.
- Date inițiale de demonstrație pentru patru departamente și categorii: `demo/src/main/java/citymanagement/com/demo/config/DataInitializer.java`.
- Nu au fost găsite teste de utilizator, conținut editorial aprobat, testimoniale, standarde de accesibilitate declarate sau dovezi de producție. Nu le fabricați în ecrane ori documentație viitoare.

## Product Principles

1. **O sesizare trebuie să poată fi urmărită.** Păstrați contextul, statusul, proprietarul operațional și auditul împreună.
2. **Locul contează.** Când informația este disponibilă, poziția geografică trebuie să poată susține raportarea, harta și detectarea concentrărilor.
3. **Automatizarea asistă, nu ascunde.** Rezultatele AI trebuie prezentate ca analiză, alertă sau recomandare, cu stări degradate inteligibile când serviciul lipsește.
4. **Impactul comunitar informează prioritatea.** Susținerea cetățenilor este un semnal de decizie, distinct de statusul operațional.
5. **Datele operaționale rămân explicabile.** Statusurile, alocările, intervențiile și modificările necesită termeni clari și traseu de audit.

## Accessibility & Inclusion

- Implementarea curentă include controale native, etichete de formular, focus vizibil, mesaje de eroare, acțiuni cu nume accesibile și un layout responsive.
- Nu este declarat un standard de conformitate și nu există o auditare documentată. **[neconfirmat]** Orice afirmație de conformitate WCAG trebuie verificată separat.
