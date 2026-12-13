import type { NextApiRequest, NextApiResponse } from "next";
import { auth, db } from "@/lib/firebaseAdmin";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Méthode non autorisée",
    });
  }

  try {

    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentification nécessaire",
      });
    }

    const token = authorization.substring(7);

    const decoded = await auth.verifyIdToken(token);

    const email = decoded.email?.toLowerCase();

    if (!email) {
      return res.status(401).json({
        error: "Adresse e-mail introuvable",
      });
    }

    const userDoc = await db
      .collection("utilisateurs")
      .doc(email)
      .get();

    if (!userDoc.exists) {
      return res.status(404).json({
        error: "Utilisateur introuvable",
      });
    }

    const user = userDoc.data()!;

    return res.status(200).json({

      email,

      username: user.username || "",

      statut: user.statut || "",

    });

  } catch (error) {

    console.error("Erreur profil médecin :", error);

    return res.status(401).json({
      error: "Authentification invalide",
    });

  }

}