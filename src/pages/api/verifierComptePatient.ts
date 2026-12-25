import type { NextApiRequest, NextApiResponse } from "next";
import { db } from "@/lib/firebaseAdmin";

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
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Adresse e-mail invalide.",
      });
    }

    const utilisateurRef = db
      .collection("utilisateurs")
      .doc(email);

    const utilisateurSnap = await utilisateurRef.get();

    return res.status(200).json({
      success: true,
      exists: utilisateurSnap.exists,
    });

  } catch (error: unknown) {
    console.error(
      "Erreur vérification du compte :",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Impossible de vérifier le compte. Réessayez.",
    });
  }
}