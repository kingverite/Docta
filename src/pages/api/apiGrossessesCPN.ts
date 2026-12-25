import type { NextApiRequest, NextApiResponse } from "next";
import { getAuth } from "firebase-admin/auth";
import { db } from "@/lib/firebaseAdmin";

// =========================================
// TYPES
// =========================================

type Trimestre = "Premier" | "Deuxième" | "Troisième";

interface GrossesseCPN {
  grossesseId: string;
  email: string;
  cpn1Enregistre: boolean;
  cpn2Enregistre: boolean;
  cpn3Enregistre: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

interface ApiResponse {
  success: boolean;
  message?: string;
  grossesseEnCours?: GrossesseCPN | null;
  prochainTrimestre?: Trimestre;
  nouvelleGrossesseAutorisee?: boolean;
  grossesses?: GrossesseCPN[];
}

// =========================================
// CONVERSION DES DATES
// =========================================

const convertirDateEnMillisecondes = (date: unknown): number => {
  if (!date) return 0;

  if (date instanceof Date) {
    return date.getTime();
  }

  if (typeof date === "string" || typeof date === "number") {
    const timestamp = new Date(date).getTime();
    return Number.isFinite(timestamp) ? timestamp : 0;
  }

  if (typeof date === "object" && date !== null) {
    const valeur = date as Record<string, unknown>;

    if (typeof valeur.toMillis === "function") {
      try {
        const resultat = (valeur.toMillis as () => number)();
        return Number.isFinite(resultat) ? resultat : 0;
      } catch {
        return 0;
      }
    }

    if (typeof valeur.toDate === "function") {
      try {
        const resultat = (valeur.toDate as () => Date)();
        return resultat instanceof Date ? resultat.getTime() : 0;
      } catch {
        return 0;
      }
    }

    if (typeof valeur.seconds === "number") {
      return valeur.seconds * 1000;
    }

    if (typeof valeur._seconds === "number") {
      return valeur._seconds * 1000;
    }
  }

  return 0;
};

// =========================================
// DÉTERMINER LE PROCHAIN TRIMESTRE
// =========================================

const determinerProchainTrimestre = (
  grossesse: GrossesseCPN
): Trimestre | null => {
  if (!grossesse.cpn1Enregistre) {
    return "Premier";
  }

  if (!grossesse.cpn2Enregistre) {
    return "Deuxième";
  }

  if (!grossesse.cpn3Enregistre) {
    return "Troisième";
  }

  return null;
};

// =========================================
// API
// =========================================

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ApiResponse>
) {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      message: "Méthode non autorisée.",
    });
  }

  try {
    // =====================================
    // AUTHENTIFICATION
    // =====================================

    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentification requise.",
      });
    }

    const token = authorization.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Token manquant.",
      });
    }

    const decodedToken = await getAuth().verifyIdToken(token);

    const email = decodedToken.email?.trim().toLowerCase();

    if (!email) {
      return res.status(401).json({
        success: false,
        message: "Impossible de récupérer l'adresse email du compte.",
      });
    }

    // =====================================
    // VÉRIFICATION DU COMPTE PATIENT
    // =====================================

    const utilisateurRef = db.collection("utilisateurs").doc(email);
    const utilisateurSnapshot = await utilisateurRef.get();

    if (!utilisateurSnapshot.exists) {
      return res.status(403).json({
        success: false,
        message: "Utilisateur introuvable.",
      });
    }

    const utilisateur = utilisateurSnapshot.data();

    if (utilisateur?.statut !== "patient") {
      return res.status(403).json({
        success: false,
        message: "Accès réservé aux patients.",
      });
    }

    // =====================================
    // RÉCUPÉRATION DES GROSSESSES
    // =====================================

    const snapshot = await db
      .collection("controleGrossessesCPN")
      .where("email", "==", email)
      .get();

    const grossesses: GrossesseCPN[] = snapshot.docs.map((doc) => {
      const data = doc.data();

      return {
        grossesseId: data.grossesseId || doc.id,
        email: data.email || email,

        cpn1Enregistre: data.cpn1Enregistre === true,
        cpn2Enregistre: data.cpn2Enregistre === true,
        cpn3Enregistre: data.cpn3Enregistre === true,

        createdAt: data.createdAt ?? null,
        updatedAt: data.updatedAt ?? null,
      };
    });

    // =====================================
    // TRI CHRONOLOGIQUE
    // =====================================

    grossesses.sort((a, b) => {
      const dateA = convertirDateEnMillisecondes(a.createdAt);
      const dateB = convertirDateEnMillisecondes(b.createdAt);

      return dateA - dateB;
    });

    // =====================================
    // RECHERCHE DE LA GROSSESSE INCOMPLÈTE
    // =====================================

    const grossesseIncomplete =
      grossesses.find((grossesse) => {
        return determinerProchainTrimestre(grossesse) !== null;
      }) ?? null;

    // =====================================
    // AUCUNE GROSSESSE INCOMPLÈTE
    // =====================================

    if (!grossesseIncomplete) {
      return res.status(200).json({
        success: true,
        message:
          grossesses.length === 0
            ? "Aucune grossesse enregistrée. Vous pouvez commencer par la CPN1."
            : "La grossesse précédente est terminée. Une nouvelle grossesse peut commencer.",

        grossesseEnCours: null,
        prochainTrimestre: "Premier",
        nouvelleGrossesseAutorisee: true,
        grossesses,
      });
    }

    // =====================================
    // DÉTERMINATION DU PROCHAIN TRIMESTRE
    // =====================================

    const prochainTrimestre = determinerProchainTrimestre(
      grossesseIncomplete
    );

    if (!prochainTrimestre) {
      return res.status(200).json({
        success: true,
        message: "La grossesse précédente est terminée.",
        grossesseEnCours: null,
        prochainTrimestre: "Premier",
        nouvelleGrossesseAutorisee: true,
        grossesses,
      });
    }

    // =====================================
    // RÉPONSE AVEC GROSSESSE EN COURS
    // =====================================

    return res.status(200).json({
      success: true,
      message: `La prochaine consultation autorisée est la CPN ${prochainTrimestre}.`,

      grossesseEnCours: grossesseIncomplete,
      prochainTrimestre,
      nouvelleGrossesseAutorisee: false,
      grossesses,
    });
  } catch (error) {
    console.error("Erreur API Grossesses CPN :", error);

    return res.status(500).json({
      success: false,
      message:
        "Une erreur est survenue lors de la récupération des grossesses.",
    });
  }
}