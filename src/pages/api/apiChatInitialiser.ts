import type { NextApiRequest, NextApiResponse } from "next";
import { db, admin } from "@/lib/firebaseAdmin";
import {
  verifierAccesChat,
  obtenirMessageErreur,
} from "@/lib/chatCPN";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Méthode non autorisée.",
    });
  }

  try {
    const { ficheNumero } = req.body || {};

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

    const acces = await verifierAccesChat(req, numero);

    const conversationRef = db
      .collection("conversations")
      .doc(numero);

    const conversation = await db.runTransaction(
      async (transaction) => {
        const existante = await transaction.get(conversationRef);

        if (existante.exists) {
          const data = existante.data();

          if (
            !data ||
            data.ficheNumero !== numero ||
            String(data.patientEmail || "").toLowerCase() !==
              acces.fiche.email ||
            String(data.medecinEmail || "").toLowerCase() !==
              acces.fiche.medecinResponsable
          ) {
            throw new Error("CONVERSATION_CONFLICT");
          }

          return data;
        }

        const nouvelleConversation = {
          ficheNumero: numero,
          patientEmail: acces.fiche.email,
          medecinEmail: acces.fiche.medecinResponsable,
          specialite: acces.fiche.specialite,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };

        transaction.create(
          conversationRef,
          nouvelleConversation
        );

        return nouvelleConversation;
      }
    );

    return res.status(200).json({
      success: true,
      conversation: {
        ficheNumero: numero,
        patientEmail: conversation.patientEmail,
        medecinEmail: conversation.medecinEmail,
        specialite: conversation.specialite,
      },
    });
  } catch (error: unknown) {
    console.error("Erreur apiChatInitialiser :", error);

    const code =
      error instanceof Error ? error.message : "";

    if (code === "CONVERSATION_CONFLICT") {
      return res.status(409).json({
        error:
          "Cette conversation est associée à des participants différents. Contactez l'administrateur.",
      });
    }

    const erreur = obtenirMessageErreur(code);

    return res.status(erreur.status).json({
      error: erreur.message,
    });
  }
}