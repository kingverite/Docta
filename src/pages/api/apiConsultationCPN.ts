import type {
  NextApiRequest,
  NextApiResponse,
} from "next";

import { db } from "@/lib/firebaseAdmin";
import { getAuth } from "firebase-admin/auth";
import { randomUUID } from "crypto";

// =====================================================
// TYPES
// =====================================================

type Trimestre = "Premier" | "Deuxième" | "Troisième";

interface FormDataCPN {
  trimeestre: Trimestre;
  grossesseId?: string;

  [key: string]: unknown;
}

const TRIMESTRES: Trimestre[] = [
  "Premier",
  "Deuxième",
  "Troisième",
];

// =====================================================
// DATE AFRICA/LUBUMBASHI
// =====================================================

const getDateLubumbashi = (): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lubumbashi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find(p => p.type === "year")?.value;
  const month = parts.find(p => p.type === "month")?.value;
  const day = parts.find(p => p.type === "day")?.value;

  return `${year}${month}${day}`;
};

// =====================================================
// VALIDATION GÉNÉRALE
// =====================================================

const validateRequiredFields = (
  data: Record<string, unknown>,
  requiredFields: string[]
): string | null => {

  for (const field of requiredFields) {
    const value = data[field];

    if (
      value === undefined ||
      value === null ||
      String(value).trim() === ""
    ) {
      return `Le champ ${field} est obligatoire.`;
    }
  }

  return null;
};

// =====================================================
// VALIDATION NUMÉRIQUE
// =====================================================

const validateNumericFields = (
  data: Record<string, unknown>,
  numericFields: string[]
): string | null => {

  for (const field of numericFields) {
    const value = Number(data[field]);

    if (!Number.isFinite(value) || value <= 0) {
      return `La valeur du champ ${field} est invalide.`;
    }
  }

  return null;
};

// =====================================================
// VALIDATION CPN1
// =====================================================

const validateCPN1 = (
  data: Record<string, unknown>
): string | null => {

  const requiredFields = [
    "age",
    "poids",
    "taille",
    "temperature",
    "pays",
    "ville",
    "profession",
    "teste",
    "dateregle",
    "grossesseRisque",
    "precisionRisque",
    "ecographie",
    "parlerEco",
    "maladiePrexistante",
    "detailMaladie",
    "autreMaladie",
    "autreMaladie2",
  ];

  const requiredError = validateRequiredFields(
    data,
    requiredFields
  );

  if (requiredError) return requiredError;

  return validateNumericFields(data, [
    "age",
    "poids",
    "taille",
    "temperature",
  ]);
};

// =====================================================
// VALIDATION CPN2
// =====================================================

const validateCPN2 = (
  data: Record<string, unknown>
): string | null => {

  const requiredFields = [
    "poids",
    "taille",
    "temperature",
    "interrogatoire",
    "interrogatoire2",
    "volumeVentr",
    "volumeVentre",
    "mvmventr",
    "mvmventre",
    "tension2",
    "tension",
    "autresymptome2",
    "autresymptome",
  ];

  const requiredError = validateRequiredFields(
    data,
    requiredFields
  );

  if (requiredError) return requiredError;

  return validateNumericFields(data, [
    "poids",
    "taille",
    "temperature",
  ]);
};

// =====================================================
// VALIDATION CPN3
// =====================================================

const validateCPN3 = (
  data: Record<string, unknown>
): string | null => {

  const requiredFields = [
    "poids",
    "taille",
    "temperature",
    "tension2",
    "tension",
    "diabete2",
    "diabete",
    "mvmventr",
    "mvmventre",
    "gonflementPied",
    "gonflementPieds",
    "autresymptome2",
    "autresymptome",
    "examen",
    "examens",
  ];

  const requiredError = validateRequiredFields(
    data,
    requiredFields
  );

  if (requiredError) return requiredError;

  return validateNumericFields(data, [
    "poids",
    "taille",
    "temperature",
  ]);
};

// =====================================================
// ERREURS MÉTIER
// =====================================================

class CPNError extends Error {
  constructor(
    public code: string,
    message: string
  ) {
    super(message);
    this.name = "CPNError";
  }
}

// =====================================================
// API
// =====================================================

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {

  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Méthode non autorisée.",
    });
  }

  try {

    // =================================================
    // 1. AUTHENTIFICATION
    // =================================================

    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentification requise.",
      });
    }

    const token = authorization.substring(7);

    const decodedToken = await getAuth().verifyIdToken(token);

    const email = decodedToken.email
      ?.trim()
      .toLowerCase();

    if (!email) {
      return res.status(401).json({
        success: false,
        message: "Adresse e-mail introuvable.",
      });
    }

    // =================================================
    // 2. VÉRIFICATION DU PATIENT
    // =================================================

    const utilisateurRef = db
      .collection("utilisateurs")
      .doc(email);

    const utilisateurSnap = await utilisateurRef.get();

    if (!utilisateurSnap.exists) {
      return res.status(403).json({
        success: false,
        message: "Compte utilisateur introuvable.",
      });
    }

    const utilisateur = utilisateurSnap.data();

    if (!utilisateur) {
      return res.status(404).json({
        success: false,
        message: "Données utilisateur introuvables.",
      });
    }

    if (
      String(utilisateur.statut || "").toLowerCase() !== "patient"
    ) {
      return res.status(403).json({
        success: false,
        message: "Seuls les patients peuvent effectuer cette consultation.",
      });
    }

    // =================================================
    // 3. VALIDATION DU FORMULAIRE
    // =================================================

    const formData = req.body as FormDataCPN;

    if (
      !formData ||
      typeof formData !== "object" ||
      Array.isArray(formData)
    ) {
      return res.status(400).json({
        success: false,
        message: "Données du formulaire invalides.",
      });
    }

    const trimeestre = formData.trimeestre;

    if (!TRIMESTRES.includes(trimeestre)) {
      return res.status(400).json({
        success: false,
        message: "Trimestre CPN invalide.",
      });
    }

    let validationError: string | null = null;

    switch (trimeestre) {

      case "Premier":
        validationError = validateCPN1(formData);
        break;

      case "Deuxième":
        validationError = validateCPN2(formData);
        break;

      case "Troisième":
        validationError = validateCPN3(formData);
        break;
    }

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    // =================================================
    // 4. IDENTIFICATION DE LA GROSSESSE
    // =================================================

    const grossesseId =
      trimeestre === "Premier"
        ? `GROSSESSE-${randomUUID()}`
        : String(formData.grossesseId || "").trim();

    if (
      trimeestre !== "Premier" &&
      !grossesseId
    ) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de grossesse manquant.",
      });
    }

    // =================================================
    // 5. PRÉPARATION FIRESTORE
    // =================================================

    const dateCode = getDateLubumbashi();

    const compteurId = `CPN-${dateCode}`;

    const compteurRef = db
      .collection("compteursFiches")
      .doc(compteurId);

    const consultationsRef = db.collection("consultation");

    const consultationRef = consultationsRef.doc();

    // Document de contrôle permettant de sérialiser
    // les enregistrements d'une même grossesse.
    const grossesseControlRef = db
      .collection("controleGrossessesCPN")
      .doc(grossesseId);

    // =================================================
    // 6. NETTOYAGE DES DONNÉES CLIENT
    // =================================================

    const {
      grossesseId: ignoredGrossesseId,
      ficheNumero: ignoredFicheNumero,
      email: ignoredEmail,
      username: ignoredUsername,
      statut: ignoredStatut,
      specialite: ignoredSpecialite,
      historique: ignoredHistorique,
      id: ignoredId,
      ...medicalData
    } = formData;

    // =================================================
    // 7. TRANSACTION FIRESTORE
    // =================================================

    const result = await db.runTransaction(async (transaction) => {

      // -----------------------------------------------
      // Lecture du document de contrôle
      // -----------------------------------------------

      const controlSnap = await transaction.get(
        grossesseControlRef
      );

      let consultations: Array<{
        trimeestre?: string;
      }> = [];

      if (trimeestre !== "Premier") {

        // ---------------------------------------------
        // Vérification de propriété de la grossesse
        // ---------------------------------------------

        const grossesseQuery = consultationsRef
          .where("email", "==", email)
          .where("specialite", "==", "CPN")
          .where("grossesseId", "==", grossesseId);

        const grossesseSnap = await transaction.get(
          grossesseQuery
        );

        if (grossesseSnap.empty) {
          throw new CPNError(
            "GROSSESSE_INTROUVABLE",
            "Cette grossesse est introuvable ou ne vous appartient pas."
          );
        }

        consultations = grossesseSnap.docs.map(doc => {
          const data = doc.data();

          return {
            trimeestre: data.trimeestre,
          };
        });

        // ---------------------------------------------
        // Vérification du verrou et des doublons
        // ---------------------------------------------

        if (
          controlSnap.exists &&
          controlSnap.data()?.email !== email
        ) {
          throw new CPNError(
            "GROSSESSE_NON_AUTORISEE",
            "Cette grossesse ne vous appartient pas."
          );
        }

        const trimestreDejaEnregistre = consultations.some(
          consultation => consultation.trimeestre === trimeestre
        );

        if (trimestreDejaEnregistre) {
          throw new CPNError(
            "TRIMESTRE_DEJA_ENREGISTRE",
            "Ce trimestre a déjà été enregistré pour cette grossesse."
          );
        }

        // ---------------------------------------------
        // Ordre obligatoire des trimestres
        // ---------------------------------------------

        if (trimeestre === "Deuxième") {

          if (
            !consultations.some(c => c.trimeestre === "Premier")
          ) {
            throw new CPNError(
              "CPN1_MANQUANT",
              "Le CPN1 doit être enregistré avant le CPN2."
            );
          }
        }

        if (trimeestre === "Troisième") {

          const cpn1Existe = consultations.some(
            c => c.trimeestre === "Premier"
          );

          const cpn2Existe = consultations.some(
            c => c.trimeestre === "Deuxième"
          );

          if (!cpn1Existe) {
            throw new CPNError(
              "CPN1_MANQUANT",
              "Le CPN1 doit être enregistré avant le CPN3."
            );
          }

          if (!cpn2Existe) {
            throw new CPNError(
              "CPN2_MANQUANT",
              "Le CPN2 doit être enregistré avant le CPN3."
            );
          }
        }

      } else {

        // ---------------------------------------------
        // Une nouvelle grossesse reçoit un nouveau
        // document de contrôle.
        // ---------------------------------------------

        if (controlSnap.exists) {
          throw new CPNError(
            "GROSSESSE_DEJA_EXISTANTE",
            "Cette grossesse possède déjà un document de contrôle."
          );
        }
      }

      // -----------------------------------------------
      // Lecture du compteur
      // -----------------------------------------------

      const compteurSnap = await transaction.get(
        compteurRef
      );

      const sequence = compteurSnap.exists
        ? Number(compteurSnap.data()?.sequence || 0) + 1
        : 1;

      const ficheNumero =
        `CPN-${dateCode}-${String(sequence).padStart(6, "0")}`;

      // -----------------------------------------------
      // Construction du document
      // -----------------------------------------------

      const now = new Date().toISOString();

      const finalData = {
        ...medicalData,

        email,

        username:
          utilisateur.username ||
          utilisateur.nom ||
          "",

        statut: "NON",

        specialite: "CPN",

        trimeestre,

        grossesseId,

        ficheNumero,

        historique: [],

        dateEnregistrement: now,

        createdAt: now,
      };

      // -----------------------------------------------
      // Enregistrement du compteur
      // -----------------------------------------------

      transaction.set(compteurRef, {
        sequence,
        updatedAt: now,
      });

      // -----------------------------------------------
      // Création / mise à jour du document de contrôle
      // -----------------------------------------------

      if (trimeestre === "Premier") {

        transaction.set(grossesseControlRef, {
          grossesseId,
          email,
          cpn1Enregistre: true,
          cpn2Enregistre: false,
          cpn3Enregistre: false,
          createdAt: now,
          updatedAt: now,
        });

      } else {

        // Correction du typage Firestore
        const updateData: {
          updatedAt: string;
          cpn2Enregistre?: boolean;
          cpn3Enregistre?: boolean;
        } = {
          updatedAt: now,
        };

        if (trimeestre === "Deuxième") {
          updateData.cpn2Enregistre = true;
        }

        if (trimeestre === "Troisième") {
          updateData.cpn3Enregistre = true;
        }

        transaction.update(
          grossesseControlRef,
          updateData
        );
      }

      // -----------------------------------------------
      // Enregistrement de la consultation indépendante
      // -----------------------------------------------

      transaction.set(consultationRef, finalData);

      return {
        id: consultationRef.id,
        ficheNumero,
        grossesseId,
      };
    });

    // =================================================
    // 8. RÉPONSE
    // =================================================

    return res.status(201).json({
      success: true,

      message: "Consultation prénatale enregistrée avec succès.",

      id: result.id,

      ficheNumero: result.ficheNumero,

      grossesseId: result.grossesseId,

      trimeestre,

      specialite: "CPN",
    });

  } catch (error: unknown) {

    console.error("Erreur API CPN :", error);

    if (error instanceof CPNError) {

      const statusCodes: Record<string, number> = {
        GROSSESSE_INTROUVABLE: 404,
        GROSSESSE_NON_AUTORISEE: 403,
        GROSSESSE_DEJA_EXISTANTE: 409,
        TRIMESTRE_DEJA_ENREGISTRE: 409,
        CPN1_MANQUANT: 400,
        CPN2_MANQUANT: 400,
      };

      return res.status(
        statusCodes[error.code] || 400
      ).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Erreur serveur lors de l'enregistrement de la consultation.",
    });
  }
}