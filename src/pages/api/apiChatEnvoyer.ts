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
    const { ficheNumero, contenu } = req.body || {};

    if (
      typeof ficheNumero !== "string" ||
      !ficheNumero.trim() ||
      ficheNumero.includes("/")
    ) {
      return res.status(400).json({
        error: "Numéro de fiche invalide.",
      });
    }

    if (
      typeof contenu !== "string" ||
      !contenu.trim() ||
      contenu.trim().length > 3000
    ) {
      return res.status(400).json({
        error:
          "Le message doit contenir entre 1 et 3000 caractères.",
      });
    }

    const numero = ficheNumero.trim();
    const acces = await verifierAccesChat(req, numero);

    const conversationRef = db
      .collection("conversations")
      .doc(numero);

    const messagesRef = conversationRef.collection("messages");
    const nouveauMessageRef = messagesRef.doc();

    await db.runTransaction(async (transaction) => {
      const conversationSnap = await transaction.get(
        conversationRef
      );

      if (!conversationSnap.exists) {
        throw new Error("CONVERSATION_NOT_FOUND");
      }

      const conversation = conversationSnap.data();

      if (
        !conversation ||
        conversation.ficheNumero !== numero ||
        String(conversation.patientEmail || "").toLowerCase() !==
          acces.fiche.email ||
        String(conversation.medecinEmail || "").toLowerCase() !==
          acces.fiche.medecinResponsable
      ) {
        throw new Error("CONVERSATION_CONFLICT");
      }

      transaction.create(nouveauMessageRef, {
        auteurEmail: acces.user.email,
        role: acces.user.role,
        contenu: contenu.trim(),
        dateEnvoi: admin.firestore.FieldValue.serverTimestamp(),
        lu: false,
      });

      transaction.update(conversationRef, {
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        dernierMessage: contenu.trim().slice(0, 120),
        dernierAuteurEmail: acces.user.email,
      });
    });

    return res.status(201).json({
      success: true,
      message: "Message envoyé.",
      messageId: nouveauMessageRef.id,
    });
  } catch (error: unknown) {
    console.error("Erreur apiChatEnvoyer :", error);

    const code =
      error instanceof Error ? error.message : "";

    if (code === "CONVERSATION_NOT_FOUND") {
      return res.status(404).json({
        error: "Conversation introuvable. Ouvrez d'abord le chat.",
      });
    }

    if (code === "CONVERSATION_CONFLICT") {
      return res.status(409).json({
        error: "Les participants de cette conversation ne correspondent plus à la fiche.",
      });
    }

    const erreur = obtenirMessageErreur(code);

    return res.status(erreur.status).json({
      error: erreur.message,
    });
  }
}