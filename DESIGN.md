---
name: "orașul în grijă"
description: "SaaS civic pentru sesizări, intervenții și analiză urbană în timp real."
colors:
  canvas: "#eef2f6"
  nav: "#0f172a"
  nav-raised: "#16213a"
  surface: "#ffffff"
  surface-subtle: "#f1f5f9"
  text: "#0f172a"
  text-muted: "#475569"
  border: "#e2e8f0"
  primary: "#2563eb"
  primary-hover: "#1d4ed8"
  primary-soft: "#eff6ff"
  success: "#059669"
  success-soft: "#ecfdf5"
  warning: "#d97706"
  warning-soft: "#fffbeb"
  progress: "#4f46e5"
  progress-soft: "#eef2ff"
  critical: "#e11d48"
  critical-soft: "#fff1f2"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.875rem, 3vw, 2.75rem)"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.035em"
  body:
    fontFamily: "Plus Jakarta Sans, Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.6
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  control: "10px"
  card: "14px"
  panel: "18px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  page: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "20px"
---

# Design System: orașul în grijă

## Overview

**Creative North Star: "Civic Signal Grid"**

Aceasta este o identitate nouă pentru un produs civic de operare din 2026: luminoasă în spațiul de lucru și ancorată de un header midnight pentru orientare instantă. Ea înlocuiește complet tema editorială verde-coral. Suprafețele albe ies dintr-un canvas cool-slate, iar albastrul civic indică navigația, selecția și acțiunea principală. Semnalele de risc rămân semantice și explicite, nu decorative.

Interfața se organizează în jurul unui topbar aerisit și al unor zone de lucru cu conținut real, nu în jurul unei bare laterale dominante. Harta este o suprafață de lucru cu panou flotant, iar lista și dashboard-ul favorizează scanarea, filtrele segmentate și progresul clar. Sans-ul modern face sarcinile cotidiene rapide; mono este rezervat strict pentru identificatori, coordonate, date și scoruri.

**Key Characteristics:**

- Luminos, cu suprafețe curate și separatoare fine
- Accent indigo/cobalt concentrat pe acțiune și selecție
- Semantici de status explicite, accesibile și consistente
- Ierarhie operațională, cu text de minimum 13px pentru date

## Colors

`nav` și `nav-raised` construiesc stratul de navigație midnight, cu text alb și conexiune live luminoasă. `canvas`, `surface` și `surface-subtle` construiesc spațiul de lucru cool-slate. `primary` este singura culoare de acțiune; stările operaționale folosesc `success`, `warning`, `progress` și `critical`, mereu împreună cu etichete și iconuri. Domeniile municipale au propriile semnale: amber pentru infrastructură, teal pentru mediu, indigo pentru iluminat și emerald pentru parcuri.

**The Action-Not-Decoration Rule.** Albastrul primar este pentru intenția utilizatorului, focus și selecție. Nu îl împrăștiați în elemente ornamentale.

## Typography

**Display Font:** Plus Jakarta Sans (cu Inter și sistem sans-serif ca fallback)

**Body Font:** Plus Jakarta Sans (cu Inter și sistem sans-serif ca fallback)

**Label/Mono Font:** JetBrains Mono (cu fallback monospace)

Tipografia este compactă fără a deveni microscopică. Titlurile folosesc greutate și spațiu; textul de interfață, tabelele și controalele au minimum 13px. Mono identifică datele verificabile fără să devină voce decorativă.

**The Evidence Mono Rule.** Folosiți mono numai pentru `#INC-001`, `#INT-001`, coordonate, date, SLA și scoruri, nu pentru titluri ori copy conversațional.

## Layout

Topbar-ul rămâne fix, într-un strat midnight cu navigație, stare live și acțiunea principală. Conținutul se află într-o zonă centrală largă, cu titluri directe, bandă de accent la nivelul paginii și filtre bine delimitate. Pe desktop, dashboard-ul folosește un grid asimetric pentru decizie; pe tabletă și mobil, grupurile se curg într-o singură coloană, iar acțiunile se împachetează fără să comprime textul.

Harta este excepția intenționată: folosește lățimea disponibilă, cu legendă și panou de insight flotant. Nu încadrați harta într-un mozaic de carduri.

## Elevation & Depth

Profunzimea este profesională și controlată: bordurile fine separă suprafețele, iar umbrele scurte cu offset confirmă cardurile de decizie, filtrele, modalele, hover-urile și panoul flotant al hărții. Nu folosiți halo-uri decorative.

## Shapes

Controalele au muchii clare, ușor rotunjite; panourile și cardurile folosesc colțuri mai generoase; pill-urile sunt rezervate stărilor și filtrelor segmentate.

## Components

### Buttons

Butonul primar albastru are minimum 44px înălțime și este rezervat unei singure acțiuni dominante pe context. Secundarul este o suprafață albă cu contur; acțiunile destructive sau de risc au etichetă și semnal semantic, nu doar o nuanță.

### Chips

Filtrele sunt controale segmentate clare, cu stare selectată albastră. Statusurile rămân pill-uri compacte cu punct și text: amber pentru deschis, indigo pentru în lucru, emerald pentru rezolvat și rose pentru alerte spațiale critice.

### Cards / Containers

Cardurile expun o singură unitate de decizie: sesizare, departament, hotspot ori indicator. Ele nu devin scheletul universal al paginii. Metadatele folosesc mono și pot fi scanate fără a domina titlul.

### Inputs / Fields

Câmpurile au fundal alb, contur fin și focus cobalt. Etichetele sunt explicite, erorile descriu recuperarea, iar inputurile mobile păstrează minimum 16px pentru a evita zoom-ul automat.

### Navigation

 Navigația este o bară superioară luminoasă. Ruta activă are indicator albastru și fundal moale; pe mobil, rutele se deschid dintr-un meniu accesibil, fără a pierde denumirile. Companionul nativ folosește un header și o bară de tab-uri `nav` midnight, cu selecția cobalt/luminată pentru citire sigură pe fundal închis.

## Do's and Don'ts

### Do:

- **Do** folosiți `primary` pentru o intenție dominantă și focus.
- **Do** păstrați corpul și tabelele la 13–14px sau mai mult.
- **Do** folosiți mono pentru identificatori, date, GPS și scoruri verificabile.
- **Do** lăsați harta să fie un spațiu de lucru complet, cu insight-uri suprapuse doar când ajută decizia.
- **Do** redați încărcarea, erorile, lipsa de date și indisponibilitatea AI cu text clar și acțiune de recuperare.
- **Do** păstrați amber, teal, indigo și emerald ca semnale stabile pentru domeniile municipale, însoțite de iconuri Lucide relevante.

### Don't:

- **Don't** reintroduceți sidebar-ul verde-închis, coralul ca acțiune primară sau DM Serif Display.
- **Don't** coborâți textul funcțional sub 13px ori inputurile sub 16px pe mobil.
- **Don't** transmiteți un status doar prin culoare.
- **Don't** îngropa harta într-un grid de carduri sau în panouri decorative.
- **Don't** prezentați o recomandare AI drept decizie definitivă.
