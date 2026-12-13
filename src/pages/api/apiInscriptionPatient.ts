import type { NextApiRequest, NextApiResponse } from "next";
import { db, auth, admin } from "@/lib/firebaseAdmin";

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
    // 1. Authentification Firebase

    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentification nécessaire.",
      });
    }

    const token = authorization.substring(7);
    const decoded = await auth.verifyIdToken(token);

    const email = decoded.email?.trim().toLowerCase();

    if (!email || !decoded.email_verified) {
      return res.status(401).json({
        error: "Adresse e-mail non vérifiée.",
      });
    }

    // 2. Validation du nom d'utilisateur

    const { username } = req.body;

    if (
      typeof username !== "string" ||
      !username.trim() ||
      username.trim().length > 80
    ) {
      return res.status(400).json({
        error: "Nom d'utilisateur invalide.",
      });
    }

    // 3. Référence du compte

    const userRef = db
      .collection("utilisateurs")
      .doc(email);

    // 4. Création sans écraser un compte existant

    const resultat = await db.runTransaction(async (transaction) => {
      const userSnap = await transaction.get(userRef);

      if (userSnap.exists) {
        const existingUser = userSnap.data()!;

        const role = String(existingUser.statut || "")
          .trim()
          .toLowerCase();

        if (role !== "patient") {
          throw new Error("COMPTE_DEJA_EXISTANT");
        }

        return {
          username: existingUser.username || username.trim(),
          statut: "patient",
          nouveauCompte: false,
        };
      }

      transaction.create(userRef, {
        username: username.trim(),
        email,
        statut: "patient",
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      return {
        username: username.trim(),
        statut: "patient",
        nouveauCompte: true,
      };
    });

    return res.status(200).json({
      success: true,
      message: "Compte patient vérifié avec succès.",
      ...resultat,
    });

  } catch (error: any) {
    console.error("Erreur apiInscriptionPatient :", error);

    if (error.message === "COMPTE_DEJA_EXISTANT") {
      return res.status(409).json({
        error: "Cette adresse e-mail est déjà associée à un autre type de compte.",
      });
    }

    return res.status(500).json({
      error: "Erreur lors de la création du compte.",
    });
  }
}