# Matematik
Grunderna från åk 4 till åk 9: räknesätt, bråk och procent, geometri, algebra och statistik, med formler du kan slå upp.

## Räkneordning och negativa tal
När ett uttryck har flera räknesätt räknar man i fast ordning:
1. Parenteser
2. Potenser och rötter
3. Multiplikation och division (från vänster till höger)
4. Addition och subtraktion (från vänster till höger)

Exempel: `2 + 3 · 4 = 2 + 12 = 14` och `(2 + 3) · 4 = 5 · 4 = 20`.
| Regel | Exempel |
|---|---|
| Plus och minus ger minus | 5 + (−3) = 2 och 5 − (+3) = 2 |
| Två minus ger plus | 5 − (−3) = 8 |
| Minus gånger minus är plus | (−4) · (−3) = 12 |
| Plus gånger minus är minus | 4 · (−3) = −12 |
| Division följer samma teckenregler | (−12) / (−3) = 4 |
@diagram {"type": "number_line", "min": -6, "max": 6, "step": 1, "label_step": 1, "marks": [{"value": -3, "label": "−3"}, {"value": 2, "label": "2"}]}
> På en tallinje ligger större tal längre åt höger. Därför är −2 större än −5.

## Delbarhet och primtal
| Talet är delbart med | om |
|---|---|
| 2 | sista siffran är jämn (0, 2, 4, 6, 8) |
| 3 | siffersumman är delbar med 3 |
| 4 | de två sista siffrorna bildar ett tal delbart med 4 |
| 5 | sista siffran är 0 eller 5 |
| 9 | siffersumman är delbar med 9 |
| 10 | sista siffran är 0 |

Ett **primtal** har exakt två delare: 1 och sig självt. Primtalen under 50 är 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43 och 47. Talet 1 är inget primtal, och 2 är det enda jämna primtalet.

Att **primtalsfaktorisera** är att skriva ett tal som en produkt av primtal: `60 = 2 · 2 · 3 · 5`.

### Perfekta tal
Ett tal är **perfekt** om summan av dess delare, utom talet självt, är lika med talet. De minsta är 6 och 28:
= 6 | 1 + 2 + 3 = 6
= 28 | 1 + 2 + 4 + 7 + 14 = 28
Är summan större än talet kallas det ett *ymnigt tal* (12: 1 + 2 + 3 + 4 + 6 = 16), och är den mindre ett *defekt tal* (8: 1 + 2 + 4 = 7). De flesta tal är defekta.

Redan Euklides visste hur man bygger perfekta tal: om `2ᵖ − 1` är ett primtal så är `2ᵖ⁻¹ · (2ᵖ − 1)` perfekt. Primtal av formen `2ᵖ − 1` kallas **Mersenneprimtal**.
| p | 2ᵖ − 1 | Perfekt tal |
|---|---|---|
| 2 | 3 | 2 · 3 = 6 |
| 3 | 7 | 4 · 7 = 28 |
| 5 | 31 | 16 · 31 = 496 |
| 7 | 127 | 64 · 127 = 8 128 |
Det fungerar inte för alla p: `2¹¹ − 1 = 2047 = 23 · 89` är inget primtal. Bara 52 Mersenneprimtal är kända, så det finns 52 kända perfekta tal. Det största har över 82 miljoner siffror.
> Ingen vet om det finns något **udda** perfekt tal, eller om det finns oändligt många perfekta tal. Det är några av matematikens äldsta olösta gåtor. Prova själv under *Matteverktyg → Perfekta tal*.

## Bråk, decimaltal och procent
Ett bråk består av en **täljare** (överst) och en **nämnare** (underst). Nämnaren säger hur många lika stora delar helheten delats i.
@diagram {"type": "fraction", "shape": "circle", "parts": 8, "shaded": 3}
| Bråk | Decimaltal | Procent |
|---|---|---|
| 1/2 | 0,5 | 50 % |
| 1/4 | 0,25 | 25 % |
| 3/4 | 0,75 | 75 % |
| 1/5 | 0,2 | 20 % |
| 1/10 | 0,1 | 10 % |
| 1/3 | 0,333… | cirka 33 % |
| 1/8 | 0,125 | 12,5 % |
= Förlänga eller förkorta | Multiplicera eller dividera täljare och nämnare med samma tal. 2/4 = 1/2.
= Addera och subtrahera | Gör nämnarna lika först: 1/2 + 1/3 = 3/6 + 2/6 = 5/6
= Multiplicera | Täljare gånger täljare och nämnare gånger nämnare: 2/3 · 3/4 = 6/12 = 1/2
= Dividera | Multiplicera med det omvända bråket: 2/3 / (4/5) = 2/3 · 5/4 = 10/12 = 5/6
= Blandad form | 7/3 = 2 1/3 (2 hela och 1/3)

## Procent
Procent betyder hundradelar. 25 % = 25/100 = 0,25.
= Del av helhet | del = procent · helhet (25 % av 80 = 0,25 · 80 = 20)
= Hur många procent | procent = del / helhet (20 av 80 = 20 / 80 = 0,25 = 25 %)
= Hela talet | helhet = del / procent (20 är 25 % av hur mycket? 20 / 0,25 = 80)
= Ökning med p % | nytt = gammalt · (1 + p/100) (öka 200 med 10 %: 200 · 1,10 = 220)
= Minskning med p % | nytt = gammalt · (1 − p/100) (sänk 200 med 10 %: 200 · 0,90 = 180)
> **Förändringsfaktorn** är det tal man multiplicerar med. Ökning med 10 % har faktorn 1,10 och minskning med 10 % har faktorn 0,90. Två förändringar efter varandra: multiplicera faktorerna.
> **Procentenheter** är skillnaden mellan två procenttal. Går räntan från 2 % till 3 % har den ökat med 1 procentenhet, men med 50 procent.

## Potenser och rötter
En potens är upprepad multiplikation: `3⁴ = 3 · 3 · 3 · 3 = 81`. Talet 3 är **basen** och 4 är **exponenten**.
= a⁰ = 1 | allt upphöjt till noll är 1
= aⁿ · aᵐ = aⁿ⁺ᵐ | 2³ · 2² = 2⁵ = 32
= aⁿ / aᵐ = aⁿ⁻ᵐ | 2⁵ / 2² = 2³ = 8
= (aⁿ)ᵐ = aⁿ·ᵐ | (2³)² = 2⁶ = 64
= a⁻ⁿ = 1 / aⁿ | 2⁻³ = 1/8
= Kvadratrot | √a är det tal som gånger sig självt blir a: √49 = 7
| Tal | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Kvadrat | 1 | 4 | 9 | 16 | 25 | 36 | 49 | 64 | 81 | 100 | 121 | 144 | 169 | 196 | 225 |

**Tiopotenser** gör stora och små tal lättare att skriva: 1 000 = 10³, 0,001 = 10⁻³. **Grundpotensform** skriver man som ett tal mellan 1 och 10 gånger en tiopotens: 45 000 = 4,5 · 10⁴ och 0,0032 = 3,2 · 10⁻³.

## Enheter och omvandling
| Storhet | Samband |
|---|---|
| Längd | 1 km = 1 000 m · 1 m = 10 dm = 100 cm = 1 000 mm |
| Massa | 1 ton = 1 000 kg · 1 kg = 1 000 g · 1 g = 1 000 mg |
| Volym | 1 l = 10 dl = 100 cl = 1 000 ml · 1 dm³ = 1 l · 1 m³ = 1 000 l |
| Area | 1 m² = 100 dm² = 10 000 cm² · 1 ha = 10 000 m² · 1 km² = 100 ha |
| Tid | 1 h = 60 min · 1 min = 60 s · 1 dygn = 24 h |
| Hastighet | 1 m/s = 3,6 km/h (dela med 3,6 för att gå från km/h till m/s) |
> Vid areaenheter är det **100 gånger** mellan varje steg (inte 10), och vid volymenheter 1 000 gånger i kubikmått.

## Omkrets och area
@diagram {"type": "rectangle", "w": 8, "h": 5, "unit": "cm", "center_label": "A = b · h"}
Omkrets är sträckan runt en figur och area är ytans storlek.
= Rektangel | omkrets O = 2 · (b + h), area A = b · h
= Kvadrat | omkrets O = 4 · s, area A = s · s = s²
= Parallellogram | area A = b · h (h är höjden vinkelrätt mot basen)
= Triangel | area A = b · h / 2
= Trapets | area A = (a + b) · h / 2 (a och b är de parallella sidorna)
= Cirkel | omkrets O = 2 · π · r = π · d, area A = π · r²
> Talet **π** (pi) är ungefär 3,14. Radien r är halva diametern d.

## Volym och ytor i rymden
= Rätblock | V = b · l · h
= Kub | V = s³ (alla sidor lika långa)
= Prisma eller cylinder | V = basytan · höjden (cylinder: V = π · r² · h)
= Kon och pyramid | V = basytan · höjden / 3
= Klot | V = 4 · π · r³ / 3 och ytan A = 4 · π · r²
= Cylinderns mantelarea | A = 2 · π · r · h
> Volymenheten 1 dm³ är lika med 1 liter. En kub som är 10 cm på varje kant rymmer alltså exakt 1 liter.

## Vinklar och trianglar
@diagram {"type": "angle", "degrees": 60}
= Vinkelsumma i en triangel | 180°
= Vinkelsumma i en fyrhörning | 360°
= Sidovinklar | ger tillsammans 180° (en rak vinkel)
= Vertikalvinklar | är lika stora
= Likbent triangel | två lika långa sidor och två lika stora basvinklar
= Liksidig triangel | tre lika sidor och tre vinklar på 60°
Vinklar mäts i grader: en **rät vinkel** är 90°, en **spetsig** är under 90° och en **trubbig** är mellan 90° och 180°.

### Pythagoras sats
I en rätvinklig triangel är kvadraten på hypotenusan (den längsta sidan) lika med summan av kvadraterna på kateterna.
@diagram {"type": "right_triangle", "a": 4, "b": 3, "bottom_label": "a = 4", "left_label": "b = 3", "hyp_label": "c = 5"}
= Pythagoras sats | a² + b² = c²
= Hypotenusan | c = √(a² + b²)
= En katet | a = √(c² − b²)
Kända tripplar: 3-4-5, 5-12-13 och 8-15-17 (och alla multipler, till exempel 6-8-10).

## Algebra och ekvationer
Ett **uttryck** innehåller tal och bokstäver (variabler), till exempel `3x + 5`. En **ekvation** har ett likhetstecken och går att lösa.
Lös ekvationer med balansmetoden: gör **samma sak på båda sidor**.
1. `3x + 5 = 20`
2. Subtrahera 5 på båda sidor: `3x = 15`
3. Dividera med 3 på båda sidor: `x = 5`
4. Kontrollera: 3 · 5 + 5 = 20. Stämmer!

= Parenteser | a(b + c) = ab + ac
= Kvadreringsreglerna | (a + b)² = a² + 2ab + b² och (a − b)² = a² − 2ab + b²
= Konjugatregeln | (a + b)(a − b) = a² − b²
= pq-formeln | x² + px + q = 0 har lösningarna x = −p/2 ± √((p/2)² − q)
> Se upp med minustecken framför en parentes: `−(x − 3) = −x + 3`.

## Funktioner och grafer
En **linjär funktion** ritas som en rak linje och skrivs `y = kx + m`.
@diagram {"type": "coordinate", "xmin": -2, "xmax": 6, "ymin": -2, "ymax": 8, "line": {"k": 2, "m": 1}, "points": [{"x": 0, "y": 1, "label": "m"}, {"x": 2, "y": 5}]}
= k, riktningskoefficienten | hur mycket y ändras när x ökar med 1: k = (y₂ − y₁) / (x₂ − x₁)
= m, startvärdet | där linjen skär y-axeln (när x = 0)
= Proportionalitet | y = k · x (linjen går genom origo, m = 0)
Linjen i bilden har k = 2 och m = 1: `y = 2x + 1`. Positivt k ger en stigande linje och negativt k en fallande.

## Statistik och sannolikhet
= Medelvärde | summan av alla värden / antalet värden
= Median | det mittersta värdet när man sorterat (vid jämnt antal: medelvärdet av de två i mitten)
= Typvärde | det värde som förekommer flest gånger
= Variationsbredd | största värdet − minsta värdet
= Sannolikhet | P = antalet gynnsamma utfall / antalet möjliga utfall
= Två oberoende händelser | multiplicera sannolikheterna: P(A och B) = P(A) · P(B)
= Komplementhändelse | P(inte A) = 1 − P(A)
Exempel: ett tärningskast ger 6 med sannolikheten 1/6, och inte 6 med 5/6.
> Sannolikhet skrivs som bråk, decimaltal eller procent. Den ligger alltid mellan 0 (omöjligt) och 1 (säkert).
**Antal kombinationer:** har du 3 tröjor och 4 byxor kan du klä dig på 3 · 4 = 12 sätt. Antal sätt att ordna n olika saker är n! (n fakultet), till exempel 4! = 4 · 3 · 2 · 1 = 24.
