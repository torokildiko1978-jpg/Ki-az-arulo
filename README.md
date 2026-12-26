# KI AZ ÁRULÓ?
3–12 játékos, helyi és online mód, magyar / német / olasz.

## Futtatás
Node 20+: `npm install`, majd `npm run dev` (http://localhost:5173). Éles mód: `npm run build && npm start` (3000-es port).

## Telepítés iPhone-ról
Töltsd fel az összes fájlt a GitHub-repó gyökerébe (Add file → Upload files), majd a Renderen: New → Blueprint → repó → Apply.

## Az élő oldal tesztje
Három eszközön (vagy külön böngészőben): egyik létrehoz egy szobát, a többiek a kóddal csatlakoznak. Játsszatok le egy kört mindhárom nyelven.

## Korlátok
- A szobák a memóriában élnek: szerver-újraindításkor elvesznek.
- Az ingyenes Render-példány tétlenség után elalszik, az első betöltés lassú.
