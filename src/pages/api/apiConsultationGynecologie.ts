import type { NextApiRequest, NextApiResponse } from "next";
import { db, auth } from "@/lib/firebaseAdmin";

const SPECIALITE = "gynecologie";
const PREFIXE = "GYNE";

const CHAMPS_GYNECOLOGIE = [
  "antecedentsCancer",
  "detailsCancer",
  "diabete",
  "detailsDiabete",
  "hypertension",
  "detailsHypertension",
  "jaunisseGrossesse",
  "detailsJaunisse",
  "thrombophlebite",
  "detailsThrombophlebite",
  "enfants",
  "detailsEnfants",
  "avortement",
  "detailsAvortement",
  "interventionChirurgicale",
  "detailsIntervention",
  "contraception",
  "detailsContraception",
  "masseSein",
  "detailsMasseSein",
  "douleurSein",
  "detailsDouleurSein",
  "douleurBasVentre",
  "detailsDouleurBasVentre",
  "saignementsAnormaux",
  "detailsSaignements",
  "pertesVaginales",
  "detailsPertesVaginales",
  "troublesSexuels",
  "detailsTroublesSexuels",
  "troublesUrinaires",
  "detailsTroublesUrinaires",
] as const;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Méthode non autorisée.",
    });
  }

  try {
    // 1. AUTHENTIFICATION FIREBASE
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        error: "Votre session a expiré. Veuillez vous reconnecter.",
      });
    }

    let decoded;

    try {
      decoded = await auth.verifyIdToken(authorization.substring(7));
    } catch {
      return res.status(401).json({
        success: false,
        error: "Session invalide. Veuillez vous reconnecter.",
      });
    }

    const email = decoded.email?.trim().toLowerCase();

    if (!email) {
      return res.status(401).json({
        success: false,
        error: "Adresse e-mail introuvable.",
      });
    }

    // 2. VÉRIFICATION DU PATIENT
    const utilisateurSnap = await db
      .collection("utilisateurs")
      .doc(email)
      .get();

    if (!utilisateurSnap.exists) {
      return res.status(403).json({
        success: false,
        error: "Votre compte utilisateur est introuvable.",
      });
    }

    const utilisateur = utilisateurSnap.data()!;

    const role = String(utilisateur.statut || "")
      .trim()
      .toLowerCase();

    if (role !== "patient") {
      return res.status(403).json({
        success: false,
        error: "Ce formulaire est réservé aux patients.",
      });
    }

    // 3. VALIDATION DU CORPS DE LA REQUÊTE
    const formData = req.body;

    if (
      !formData ||
      typeof formData !== "object" ||
      Array.isArray(formData)
    ) {
      return res.status(400).json({
        success: false,
        error: "Données du formulaire invalides.",
      });
    }

    if (formData.specialite !== SPECIALITE) {
      return res.status(400).json({
        success: false,
        error: "Spécialité médicale non autorisée.",
      });
    }

    // 4. CHAMPS OBLIGATOIRES
    const champsObligatoires = [
      "age",
      "taille",
      "poids",
      "temperature",
      "tensionArterielle",
      "probleme",
    ];

    for (const champ of champsObligatoires) {
      const valeur = formData[champ];

      if (
        typeof valeur !== "string" ||
        !valeur.trim()
      ) {
        return res.status(400).json({
          success: false,
          error: `Le champ ${champ} est obligatoire.`,
        });
      }
    }

    // 5. VALIDATION NUMÉRIQUE
    const champsNumeriques = [
      "age",
      "taille",
      "poids",
      "temperature",
    ];

    for (const champ of champsNumeriques) {
      const valeur = Number(formData[champ]);

      if (!Number.isFinite(valeur) || valeur <= 0) {
        return res.status(400).json({
          success: false,
          error: `Valeur invalide pour ${champ}.`,
        });
      }
    }

    // 6. CONSTRUCTION DE LA CONSULTATION
    const consultation: Record<string, any> = {
      sexe: "Féminin",

      age: formData.age.trim(),
      taille: formData.taille.trim(),
      poids: formData.poids.trim(),
      temperature: formData.temperature.trim(),

      PressionArterielle: formData.tensionArterielle.trim(),
      tensionArterielle: formData.tensionArterielle.trim(),

      probleme: formData.probleme.trim(),
      evolutionMaladie: formData.probleme.trim(),

      // Compatibilité avec les champs communs
      pays: String(formData.pays || ""),
      ville: String(formData.ville || ""),

      frequenceCardiaque: "",
      saturationOxygene: "",
      conseil: "",
      allergies: "",
      calendrierVaccinal: "",
      antecedent1: "",
      antecedent2: "",
      examensLaboratoire: "",
      examensImagerie: "",
      examensInstrumentaux: "",

      // Informations propres à la gynécologie
      ...Object.fromEntries(
        CHAMPS_GYNECOLOGIE.map((champ) => [
          champ,
          typeof formData[champ] === "string"
            ? formData[champ].trim()
            : "",
        ])
      ),

      username: String(utilisateur.username || ""),
      email,

      statut: "NON",
      specialite: SPECIALITE,
      historique: [],
      createdAt: new Date().toISOString(),
    };

    // 7. DATE LOCALE RDC
    const dateLocale = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Lubumbashi",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .format(new Date())
      .replace(/-/g, "");

    // 8. COMPTEUR GYNÉCOLOGIE INDÉPENDANT
    const compteurRef = db
      .collection("compteursFiches")
      .doc(`${PREFIXE}-${dateLocale}`);

    const docRef = db.collection("consultation").doc();

    let ficheNumero = "";

    await db.runTransaction(async (transaction) => {
      const compteurSnap = await transaction.get(compteurRef);

      const dernierNumero = compteurSnap.exists
        ? Number(compteurSnap.data()?.numero || 0)
        : 0;

      const prochainNumero = dernierNumero + 1;

      ficheNumero =
        `${PREFIXE}-${dateLocale}-${String(prochainNumero).padStart(6, "0")}`;

      transaction.set(compteurRef, {
        numero: prochainNumero,
        date: dateLocale,
        specialite: SPECIALITE,
      });

      transaction.set(docRef, {
        ...consultation,
        ficheNumero,
      });
    });

    return res.status(201).json({
      success: true,
      message: "Consultation gynécologique enregistrée avec succès.",
      id: docRef.id,
      ficheNumero,
      specialite: SPECIALITE,
    });
  } catch (error) {
    console.error(
      "Erreur API apiConsultationGynecologie :",
      error
    );

    return res.status(500).json({
      success: false,
      error: "Une erreur est survenue lors de l'enregistrement.",
    });
  }
}