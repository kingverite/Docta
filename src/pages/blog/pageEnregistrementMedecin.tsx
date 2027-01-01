import React, { useState } from "react";
import { useRouter } from "next/router";

import styles from "@/styles/Form.module.css";
import { db, getClientAuth } from "@/lib/firebase";

import {
doc,
runTransaction,
serverTimestamp,
} from "firebase/firestore";

import {
sendSignInLinkToEmail,
} from "firebase/auth";

const RegisterForm: React.FC = () => {
const router = useRouter();

const [form, setForm] = useState({
email: "",
specialite: "",
});

const [message, setMessage] = useState("");
const [loading, setLoading] = useState(false);

// Gestion des champs
const handleChange = (
e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
) => {
const { name, value } = e.target;

setForm((prev) => ({
  ...prev,
  [name]: value,
}));

};

// Enregistrement du médecin
const handleRegister = async (
e: React.FormEvent<HTMLFormElement>
) => {
e.preventDefault();

setMessage("");

const email = form.email.trim().toLowerCase();
const specialite = form.specialite;

// Vérification des champs
if (!email || !specialite) {
  setMessage("Veuillez remplir tous les champs.");
  return;
}

// Vérification du format de l'adresse e-mail
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

if (!emailRegex.test(email)) {
  setMessage("Veuillez saisir une adresse e-mail valide.");
  return;
}

setLoading(true);

try {
  const auth = getClientAuth();

  // Référence du document utilisateur
  const userRef = doc(db, "utilisateurs", email);

  // Vérifier si l'adresse existe déjà
  const registered = await runTransaction(db, async (transaction) => {
    const userDoc = await transaction.get(userRef);

    if (userDoc.exists()) {
      return false;
    }

    // Enregistrement du médecin
    transaction.set(userRef, {
      email: email,

      // Le statut représente désormais le rôle
      statut: "medecin",

      // Les spécialités sont indépendantes du rôle
      specialites: [specialite],

      accountStatus: "pending",
      emailVerified: false,

      createdAt: serverTimestamp(),
    });

    return true;
  });

  if (!registered) {
    setMessage("Cette adresse e-mail est déjà enregistrée.");
    return;
  }

  // Configuration du lien de vérification
  const actionCodeSettings = {
    url: `${window.location.origin}/blog/finishLogin`,
    handleCodeInApp: true,
  };

  // Envoyer le lien au médecin
  await sendSignInLinkToEmail(
    auth,
    email,
    actionCodeSettings
  );

  // Conserver l'adresse pour terminer la connexion
  window.localStorage.setItem("emailForSignIn", email);

  setMessage(
    "Médecin enregistré avec succès. Un lien de vérification vient d'être envoyé à son adresse e-mail."
  );

  // Réinitialiser le formulaire
  setForm({
    email: "",
    specialite: "",
  });

} catch (error) {
  console.error("Erreur lors de l'inscription :", error);

  setMessage(
    "Une erreur est survenue pendant l'enregistrement ou l'envoi du lien."
  );

} finally {
  setLoading(false);
}

};

return (
<div className={styles.page}>
<div className={styles.containerL}>

    <h1 className={styles.title}>
      Enregistrer un médecin
    </h1>

    <form
      className={styles.form}
      onSubmit={handleRegister}
    >

      {/* Adresse e-mail */}
      <input
        type="email"
        name="email"
        placeholder="Adresse e-mail du médecin"
        value={form.email}
        onChange={handleChange}
        className={styles.input}
        required
        autoComplete="email"
      />

      {/* Spécialité */}
      <select
        name="specialite"
        value={form.specialite}
        onChange={handleChange}
        className={styles.input}
        required
      >
        <option value="">
          Choisir une spécialité
        </option>

        <option value="generaliste">
          Généraliste
        </option>

        <option value="Urgence">
          Urgence
        </option>

        <option value="pediatre">
          Pédiatre
        </option>

        <option value="Gynecologue">
          Gynécologue
        </option>

        <option value="Chirurgien">
          Chirurgien
        </option>

        <option value="Ophtalmologue">
          Ophtalmologue
        </option>

        <option value="ORL">
          ORL
        </option>

        <option value="Dermologue">
          Dermatologue
        </option>

        <option value="Psychiatre">
          Psychiatre
        </option>

        <option value="Neurologue">
          Neurologue
        </option>

        <option value="Infectionlogue">
          Infectionlogue
        </option>

<option value="Pneumologue">
          Pneumologue
        </option>

        <option value="Cardiologue">
          Cardiologue
        </option>

        <option value="GastroEnterologue">
          GastroEnterologue
        </option>
        <option value="Nephologue">
          Nephologue
        </option>
        <option value="Obstetricien">
          Obstétricien
        </option>

         <option value="Autres">
          Autre
        </option>

      </select>

      

      {/* Bouton d'enregistrement */}
      <button
        type="submit"
        className={styles.button}
        disabled={loading}
      >
        {loading
          ? "Enregistrement..."
          : "Enregistrer le médecin"}
      </button>

    </form>

    {/* Message de confirmation ou d'erreur */}
    {message && (
      <p className={styles.message}>
        {message}
      </p>
    )}

  </div>
</div>

);
};

export default RegisterForm;
