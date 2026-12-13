import React, { useState } from "react";
import styles from "@/styles/Form.module.css";
import { getClientAuth, provider } from "@/lib/firebase";
import { signInWithPopup } from "firebase/auth";
import { useRouter } from "next/router";
import Cookies from "js-cookie";
import axios from "axios";

const SignupForm: React.FC = () => {
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();

  const handleSignup = async () => {
    if (!username.trim()) {
      setMessage("Veuillez saisir votre adresse email.");
      return;
    }

    if (loading) return;

    setLoading(true);
    setMessage("");

    try {
      const auth = getClientAuth();

      // 1. Connexion Google

      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      if (!user.email) {
        throw new Error("Adresse e-mail introuvable.");
      }

      // 2. Récupération du token Firebase

      const token = await user.getIdToken();

      // 3. Vérification et création du compte côté serveur

      const response = await axios.post(
        "/api/apiInscriptionPatient",
        {
          username: username.trim(),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // 4. Cookies pour compatibilité avec les anciennes pages

      Cookies.set("username", response.data.username, {
        expires: 7,
        sameSite: "strict",
      });

      Cookies.set("statut", "patient", {
        expires: 7,
        sameSite: "strict",
      });

      // 5. Redirection

      router.push("/blog/loginForm");

    } catch (error: any) {
      console.error("Erreur inscription :", error);

      setMessage(
        error.response?.data?.error ||
          error.message ||
          "Erreur lors de l'inscription avec Google."
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.containerL}>

        <h1 className={styles.title}>
          S'inscrire
        </h1>

        <input
          type="text"
          placeholder="Email"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className={styles.input}
          maxLength={80}
          required
        />

        <button
          className={styles.button}
          onClick={handleSignup}
          disabled={loading}
        >
          {loading
            ? "Inscription en cours..."
            : "S'inscrire avec Google"}
        </button>

        {message && (
          <p className={styles.message}>
            {message}
          </p>
        )}

      </div>
    </div>
  );
};

export default SignupForm;