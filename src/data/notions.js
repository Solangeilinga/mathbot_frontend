// Notions clés affichées dans le panneau du tuteur, par chapitre.
// Toutes tirées du programme officiel de mathématiques de la 4e et de la 3e (Burkina Faso).
export const NOTIONS = {
  Algèbre: [
    { concept: "Rendre rationnel un dénominateur", steps: ["Multiplier par l'expression conjuguée", "(a + √b)(a − √b) = a² − b", "2/(1+√3) = 2(1−√3)/(1−3) = √3 − 1"] },
    { concept: "Identités remarquables", steps: ["(a + b)² = a² + 2ab + b²", "(a − b)² = a² − 2ab + b²", "x² − 9 = (x − 3)(x + 3)"] },
    { concept: "Système de deux équations", steps: ["Isoler une inconnue (substitution)", "La remplacer dans l'autre équation", "x + y = 5 et x − y = 1 → x = 3, y = 2"] },
    { concept: "Équation du premier degré", steps: ["Isoler x d'un côté", "Même opération des deux côtés", "2x + 3 = 7 → x = 2 ✓"] },
    { concept: "Valeur absolue et distance", steps: ["|x| est la distance de x à 0", "Distance de a à b : |a − b|", "Distance de 11 à −3 : |11 − (−3)| = 14"] },
    { concept: "Comparer deux réels", steps: ["Deux réels positifs : comparer leurs carrés", "3√5 = √45 et 2√11 = √44", "√45 > √44 donc 3√5 > 2√11"] },
  ],
  Fonctions: [
    { concept: "Application linéaire", steps: ["f(x) = ax", "Sa courbe est une droite passant par l'origine", "f(−2) = 1/2 → a = −1/4"] },
    { concept: "Application affine", steps: ["f(x) = ax + b, droite de coefficient directeur a", "a > 0 : croissante, a < 0 : décroissante", "Tracer 2 points pour construire la droite"] },
    { concept: "Fonction rationnelle", steps: ["q(x) = P(x)/Q(x) : le dénominateur doit être non nul", "On exclut les valeurs qui annulent Q(x)", "q(x) = 2x/(x + 1/2) → Dq = ℝ \\ {−1/2}"] },
    { concept: "Équation de droite", steps: ["ax + by + c = 0, coefficient directeur m = −a/b", "Droites parallèles : même coefficient directeur", "Droites perpendiculaires : m × m' = −1"] },
  ],
  Géométrie: [
    { concept: "Théorème de Pythagore", steps: ["BC² = AB² + AC²", "L'hypoténuse est opposée à l'angle droit", "Vérifier : plus grand côté = hypoténuse"] },
    { concept: "Théorème de Thalès", steps: ["(MN) // (BC), M sur (AB) et N sur (AC)", "AM/AB = AN/AC = MN/BC", "La réciproque permet de prouver le parallélisme"] },
    { concept: "Distance de deux points", steps: ["Dans un repère orthonormé", "AB = √((xB − xA)² + (yB − yA)²)", "A(3 ; −1), B(−1 ; 2) → AB = 5"] },
    { concept: "Angle inscrit", steps: ["Il vaut la moitié de l'angle au centre associé", "Même arc intercepté : angles inscrits égaux", "Angle au centre 60° → angle inscrit 30°"] },
    { concept: "Vecteurs et coordonnées", steps: ["AB a pour coordonnées (xB − xA ; yB − yA)", "Deux vecteurs égaux ont les mêmes coordonnées", "u(2 ; 3) et v(4 ; 6) sont colinéaires (v = 2u)"] },
    { concept: "Rapport de projection", steps: ["On projette une droite sur une autre", "k = longueur de l'image / longueur de l'original", "ABC rectangle en A : projection de [BC] sur (AB) → k = AB/BC"] },
  ],
  Trigonométrie: [
    { concept: "Sinus, cosinus et tangente", steps: ["sin α = côté opposé / hypoténuse", "cos α = côté adjacent / hypoténuse", "tan α = côté opposé / côté adjacent"] },
    { concept: "Relations entre sin, cos et tan", steps: ["cos² α + sin² α = 1", "tan α = sin α / cos α", "Valeurs remarquables : sin 30° = 1/2, cos 60° = 1/2"] },
  ],
  Statistiques: [
    { concept: "Moyenne d'une série", steps: ["Moyenne = Σ(xi × ni) / N", "N est l'effectif total", "Série en classes : on utilise le centre de chaque classe"] },
    { concept: "Mode et classe modale", steps: ["Mode : la valeur d'effectif le plus grand", "Série en classes : la classe modale", "C'est la classe qui a le plus grand effectif"] },
    { concept: "Effectifs et fréquences cumulés", steps: ["Effectif cumulé : on additionne les effectifs", "Fréquence = effectif / effectif total", "La dernière fréquence cumulée vaut 1 (100 %)"] },
    { concept: "Histogramme et diagrammes", steps: ["Histogramme : un rectangle par classe", "Classes de même amplitude : hauteur = effectif", "Diagramme circulaire : angle = fréquence × 360°"] },
  ],
};
