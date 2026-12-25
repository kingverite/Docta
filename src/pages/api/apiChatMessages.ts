import type { NextApiRequest, NextApiResponse } from "next";
import { db } from "@/lib/firebaseAdmin";
import {
  verifierAccesChat,
  obtenirMessageErreur,
} from "@/lib/chatCPN";

// =====================================
// CONVERSION DE DATE EN ISO
// =====================================

function dateEnISO(value: unknown): string | null {
  if (!value) return null;

  try {
    if (
      typeof value === "object" &&
      value !== null &&
      "toDate" in value &&
      typeof (value as { toDate?: unknown }).toDate === "function"
    ) {
      return (
        value as { toDate: () => Date }
      ).toDate().toISOString();
    }

    if (value instanceof Date) {
      return value.toISOString();
    }

    return null;
  } catch {
    return null;
  }
}

// =====================================
// API MESSAGES DU CHAT
// =====================================

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  // =====================================
  // 1. MÉTHODE AUTORISÉE
  // =====================================

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Méthode non autorisée.",
    });
  }

  try {
    // =====================================
    // 2. VALIDATION DU NUMÉRO DE FICHE
    // =====================================

    const { ficheNumero } = req.query;

    if (
      typeof ficheNumero !== "string" ||
      !ficheNumero.trim() ||
      ficheNumero.includes("/")
    ) {
      return res.status(400).json({
        error: "Numéro de fiche invalide.",
      });
    }

    const numero = ficheNumero.trim();

    // =====================================
    // 3. VÉRIFICATION DES DROITS D'ACCÈS
    // =====================================

    const acces = await verifierAccesChat(req, numero);

    // =====================================
    // 4. RÉCUPÉRATION DE LA CONVERSATION
    // =====================================

    const conversationRef = db
      .collection("conversations")
      .doc(numero);

    const conversationSnap = await conversationRef.get();

    if (!conversationSnap.exists) {
      return res.status(404).json({
        error: "Conversation introuvable. Ouvrez d'abord le chat.",
      });
    }

    const conversation = conversationSnap.data();

    if (
      !conversation ||
      conversation.ficheNumero !== numero ||
      String(conversation.patientEmail || "").trim().toLowerCase() !==
        acces.fiche.email ||
      String(conversation.medecinEmail || "").trim().toLowerCase() !==
        acces.fiche.medecinResponsable
    ) {
      return res.status(409).json({
        error:
          "Les participants de cette conversation ne correspondent plus à la fiche.",
      });
    }

    // =====================================
    // 5. RÉCUPÉRATION DES 100 DERNIERS MESSAGES
    // =====================================

    const messagesSnapshot = await conversationRef
      .collection("messages")
      .orderBy("dateEnvoi", "asc")
      .limitToLast(100)
      .get();

    // =====================================
    // 6. MARQUER LES MESSAGES COMME LUS
    // =====================================

    const batch = db.batch();

    let modifications = 0;

    messagesSnapshot.docs.forEach((messageDoc) => {
      const message = messageDoc.data();

      if (
        message.auteurEmail !== acces.user.email &&
        message.lu !== true
      ) {
        batch.update(messageDoc.ref, {
          lu: true,
        });

        modifications++;
      }
    });

    if (modifications > 0) {
      await batch.commit();
    }

    // =====================================
    // 7. PRÉPARATION DES MESSAGES
    // =====================================

    const messages = messagesSnapshot.docs.map((messageDoc) => {
      const data = messageDoc.data();

      return {
        id: messageDoc.id,
        auteurEmail: data.auteurEmail || "",
        role: data.role || "",
        contenu: data.contenu || "",
        dateEnvoi: dateEnISO(data.dateEnvoi),
        lu:
          data.auteurEmail !== acces.user.email
            ? true
            : data.lu === true,
      };
    });

    // =====================================
    // 8. RÉPONSE API
    // =====================================

    return res.status(200).json({
      success: true,
      ficheNumero: numero,
      messages,
    });

  } catch (error: unknown) {
    console.error(
      "Erreur API apiChatMessages :",
      error
    );

    const code =
      error instanceof Error ? error.message : "";

    const erreur = obtenirMessageErreur(code);

    return res.status(erreur.status).json({
      error: erreur.message,
    });
  }
}