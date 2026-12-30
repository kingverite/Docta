import type { NextApiRequest, NextApiResponse } from "next";
import { db, auth } from "@/lib/firebaseAdmin";

// =====================================================
// SPÉCIALITÉS AUTORISÉES ET PRÉFIXES
// =====================================================

const SPECIALITES: Record<string, string> = {
  "Urgence": "URG",
  "general": "GENER",
  "Pediatrie generale": "PEDGN",
  "Neonatologie": "NEO",
  "Cardiopediatre": "CARDPED",
  "Neuropediatrie": "NEUROPED",
  "infectiologie": "INFEC",
  "pneumologie": "PNEU",
  "cardiologie": "CARDIO",
  "gastroEnterino": "GASTRO",
  "nephologie": "NEPHO",
  "gynecologie": "GYNE",
  "autre": "AUT",
};

// =====================================================
// HANDLER
// =====================================================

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
    // =====================================
    // 1. AUTHENTIFICATION FIREBASE
    // =====================================

    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        error: "Votre session a expiré. Veuillez vous reconnecter.",
      });
    }

    const token = authorization.substring(7);

    let decoded;

    try {
      decoded = await auth.verifyIdToken(token);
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

    // =====================================
    // 2. VÉRIFICATION DU COMPTE PATIENT
    // =====================================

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
        error:
          "Accès refusé : ce formulaire est réservé aux patients. Veuillez vous connecter avec un compte patient.",
      });
    }

    // =====================================
    // 3. RÉCUPÉRATION DES DONNÉES
    // =====================================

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

    // =====================================
    // 4. VÉRIFICATION DE LA SPÉCIALITÉ
    // =====================================

    const specialite = String(formData.specialite || "").trim();

    const prefixe = SPECIALITES[specialite];

    if (!prefixe) {
      return res.status(400).json({
        success: false,
        error: "Spécialité médicale non autorisée.",
      });
    }

    // =====================================
    // 5. VALIDATION DES CHAMPS OBLIGATOIRES
    // =====================================

    const champsObligatoires = [
      "sexe",
      "age",
      "poids",
      "taille",
      "temperature",
      "pays",
      "ville",
      "probleme",
      "evolutionMaladie",
    ];

    // La pression artérielle est obligatoire pour Urgence
    if (specialite === "Urgence") {
      champsObligatoires.push("PressionArterielle");
    }

    for (const champ of champsObligatoires) {
      if (
        typeof formData[champ] !== "string" ||
        !formData[champ].trim()
      ) {
        return res.status(400).json({
          success: false,
          error: `Le champ ${champ} est obligatoire.`,
        });
      }
    }

    // =====================================
    // 6. VALIDATION DU SEXE
    // =====================================

    if (!["Masculin", "Féminin"].includes(formData.sexe)) {
      return res.status(400).json({
        success: false,
        error: "Sexe invalide.",
      });
    }

    // =====================================
    // 7. VALIDATION NUMÉRIQUE
    // =====================================

    const champsNumeriques = [
      "age",
      "poids",
      "taille",
      "temperature",
    ];

    for (const champ of champsNumeriques) {
      const valeur = Number(formData[champ]);

      if (!Number.isFinite(valeur) || valeur < 0) {
        return res.status(400).json({
          success: false,
          error: `Valeur invalide pour ${champ}.`,
        });
      }
    }

    // =====================================
    // 8. VALIDATION DES CHAMPS FACULTATIFS
    // =====================================

    const champsFacultatifs = [
      "frequenceCardiaque",
      "saturationOxygene",
    ];

    for (const champ of champsFacultatifs) {
      const valeur = formData[champ];

      if (valeur !== "" && valeur !== undefined && valeur !== null) {
        if (
          !Number.isFinite(Number(valeur)) ||
          Number(valeur) < 0
        ) {
          return res.status(400).json({
            success: false,
            error: `Valeur invalide pour ${champ}.`,
          });
        }
      }
    }

    // =====================================
    // 9. CONSTRUCTION DES DONNÉES
    // =====================================

    const consultation: Record<string, any> = {
      sexe: formData.sexe,
      age: formData.age,
      poids: formData.poids,
      taille: formData.taille,
      temperature: formData.temperature,

      pays: formData.pays.trim(),
      ville: formData.ville.trim(),

      frequenceCardiaque: formData.frequenceCardiaque || "",
      saturationOxygene: formData.saturationOxygene || "",

      PressionArterielle:
        typeof formData.PressionArterielle === "string"
          ? formData.PressionArterielle.trim()
          : "",

      probleme: formData.probleme.trim(),
      conseil: formData.conseil || "",
      allergies: formData.allergies || "",

      calendrierVaccinal: formData.calendrierVaccinal || "",
      antecedent1: formData.antecedent1 || "",
      antecedent2: formData.antecedent2 || "",

      evolutionMaladie: formData.evolutionMaladie.trim(),

      examensLaboratoire: formData.examensLaboratoire || "",
      examensImagerie: formData.examensImagerie || "",
      examensInstrumentaux: formData.examensInstrumentaux || "",

      username: String(utilisateur.username || ""),
      email,

      statut: "NON",
      specialite,

      historique: [],

      createdAt: new Date().toISOString(),
    };

    // =====================================
    // 10. DATE LOCALE DE LA RDC
    // =====================================

    const dateLocale = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Lubumbashi",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .format(new Date())
      .replace(/-/g, "");

    // =====================================
    // 11. COMPTEUR INDÉPENDANT
    // =====================================

    const compteurRef = db
      .collection("compteursFiches")
      .doc(`${prefixe}-${dateLocale}`);

    const docRef = db.collection("consultation").doc();

    let ficheNumero = "";

    await db.runTransaction(async (transaction) => {
      const compteurSnap = await transaction.get(compteurRef);

      const dernierNumero = compteurSnap.exists
        ? Number(compteurSnap.data()?.numero || 0)
        : 0;

      const prochainNumero = dernierNumero + 1;

      ficheNumero =
        `${prefixe}-${dateLocale}-${String(prochainNumero).padStart(6, "0")}`;

      transaction.set(compteurRef, {
        numero: prochainNumero,
        date: dateLocale,
        specialite,
      });

      transaction.set(docRef, {
        ...consultation,
        ficheNumero,
      });
    });

    // =====================================
    // 12. RÉPONSE
    // =====================================

    return res.status(201).json({
      success: true,
      message: "Consultation enregistrée avec succès.",
      id: docRef.id,
      ficheNumero,
      specialite,
    });

  } catch (error) {
    console.error("Erreur API apiConsultation :", error);

    return res.status(500).json({
      success: false,
      error: "Une erreur est survenue lors de l'enregistrement.",
    });
  }
}