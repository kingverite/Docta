import type {
  NextApiRequest,
  NextApiResponse,
} from "next";

import { db } from "@/lib/firebaseAdmin";

import {
  verifierAccesLectureChat,
  obtenirMessageErreur,
} from "@/lib/chatCPN";

// =========================================
// TYPES
// =========================================

interface MessageChat {
  id: string;
  auteurEmail: string;
  role: "patient" | "medecin";
  contenu: string;
  dateEnvoi: string | null;
  lu: boolean;
}

// =========================================
// UTILITAIRES
// =========================================

function dateEnISO(value: unknown): string | null {
  if (!value) return null;

  let date: Date;

  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  ) {
    date = (value as { toDate: () => Date }).toDate();
  } else if (value instanceof Date) {
    date = value;
  } else {
    return null;
  }

  return Number.isNaN(date.getTime())
    ? null
    : date.toISOString();
}

// =========================================
// API
// =========================================

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);

    return res.status(405).json({
      message: "Méthode non autorisée.",
    });
  }

  try {
    const numero = String(
      req.query.ficheNumero || ""
    ).trim();

    if (!numero || numero.includes("/")) {
      return res.status(400).json({
        message: "Numéro de fiche invalide.",
      });
    }

    // =========================================
    // VÉRIFICATION DES DROITS DE LECTURE
    // =========================================

    const acces = await verifierAccesLectureChat(
      req,
      numero
    );

    const estMedecinResponsable =
      acces.user.role === "medecin" &&
      acces.fiche.medecinResponsable === acces.user.email;

    const estMedecinConsultant =
      acces.user.role === "medecin" &&
      !estMedecinResponsable;

    // =========================================
    // SI LA FICHE N'EST PAS ENCORE ATTRIBUÉE
    // =========================================

    // Le médecin peut consulter la fiche et son historique,
    // mais aucun chat n'est encore disponible.
    if (!acces.fiche.medecinResponsable) {
      return res.status(200).json({
        success: true,
        messages: [],
        lectureSeule: true,
        chatDisponible: false,
      });
    }

    // =========================================
    // RÉCUPÉRATION DE LA CONVERSATION
    // =========================================

    const conversationRef = db
      .collection("conversations")
      .doc(numero);

    const conversationSnap =
      await conversationRef.get();

    // Une fiche peut être attribuée sans que la conversation
    // ait encore été créée. On retourne alors une liste vide.
    if (!conversationSnap.exists) {
      return res.status(200).json({
        success: true,
        messages: [],
        lectureSeule: estMedecinConsultant,
        chatDisponible: false,
      });
    }

    const conversation = conversationSnap.data();

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation introuvable.",
      });
    }

    const emailPatient = String(
      conversation.patientEmail || ""
    )
      .trim()
      .toLowerCase();

    const emailMedecin = String(
      conversation.medecinEmail || ""
    )
      .trim()
      .toLowerCase();

    // =========================================
    // VÉRIFICATION DE COHÉRENCE
    // =========================================

    if (
      conversation.ficheNumero !== numero ||
      emailPatient !== acces.fiche.email ||
      emailMedecin !== acces.fiche.medecinResponsable
    ) {
      return res.status(403).json({
        message:
          "Accès à cette conversation refusé : les participants ne correspondent pas à la fiche.",
      });
    }

    // =========================================
    // RÉCUPÉRATION DES MESSAGES
    // =========================================

    const messagesSnap = await conversationRef
      .collection("messages")
      .orderBy("dateEnvoi", "asc")
      .limitToLast(100)
      .get();

    // =========================================
    // MARQUAGE COMME LU
    // =========================================

    // Seul le patient propriétaire ou le médecin responsable
    // peut modifier l'état de lecture des messages.
    // Le médecin consultant ne modifie rien dans Firestore.
    const peutMarquerCommeLu =
      acces.user.role === "patient" ||
      estMedecinResponsable;

    if (peutMarquerCommeLu) {
      const messagesNonLus = messagesSnap.docs.filter(
        (doc) => {
          const message = doc.data();

          const auteurEmail = String(
            message.auteurEmail || ""
          )
            .trim()
            .toLowerCase();

          return (
            auteurEmail !== acces.user.email &&
            message.lu !== true
          );
        }
      );

      if (messagesNonLus.length > 0) {
        const batch = db.batch();

        messagesNonLus.forEach((doc) => {
          batch.update(doc.ref, {
            lu: true,
          });
        });

        await batch.commit();
      }
    }

    // =========================================
    // FORMATAGE DES MESSAGES
    // =========================================

    const messages: MessageChat[] =
      messagesSnap.docs.map((doc) => {
        const message = doc.data();

        const auteurEmail = String(
          message.auteurEmail || ""
        )
          .trim()
          .toLowerCase();

        const estAutreAuteur =
          auteurEmail !== acces.user.email;

        return {
          id: doc.id,
          auteurEmail,

          role:
            message.role === "medecin"
              ? "medecin"
              : "patient",

          contenu: String(message.contenu || ""),

          dateEnvoi: dateEnISO(message.dateEnvoi),

          lu:
            peutMarquerCommeLu && estAutreAuteur
              ? true
              : message.lu === true,
        };
      });

    return res.status(200).json({
      success: true,
      messages,

      lectureSeule: estMedecinConsultant,

      chatDisponible: true,
    });

  } catch (error) {
    const code =
      error instanceof Error
        ? error.message
        : "UNKNOWN_ERROR";

    const erreur = obtenirMessageErreur(code);

    return res.status(erreur.status).json({
      message: erreur.message,
    });
  }
}