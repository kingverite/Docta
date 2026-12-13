import styles from "@/styles/Form.module.css";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";

import React from "react";
import axios from "axios";
import { useRouter } from "next/router";

import {
  FaSearch,
  FaPaperPlane,
  FaSpinner,
  FaLock,
  FaFilePdf,
  FaEye,
  FaTimes,
} from "react-icons/fa";

import { getClientAuth, db } from "@/lib/firebase";

import {
  doc,
  getDoc,
} from "firebase/firestore";

import {
  onAuthStateChanged,
} from "firebase/auth";

import { jsPDF } from "jspdf";

// ==========================================
// INTERFACES
// ==========================================

interface Consultation {
  username: string;
  email: string;
  ficheNumero: string;
  id: string;
  age: number;
  specialite: string;
  allergies: string;
  antecedant1: string;
  antecedant2: string;
  calendrierVaccinal: string;
  conseil: string;
  evolutionMaladie: string;
  examensImagerie: string;
  examensInstrumentaux: string;
  examensLaboratoire: string;
  frequenceCardiaque: number;
  pays: string;
  poids: number;
  probleme: string;
  saturationOxygene: number;
  sexe: string;
  taille: number;
  temperature: number;
  ville: string;

  medecinResponsable?: string;
  dateAttribution?: any;
}

interface Reponse {
  reponse: string;
  ordonnance: string;
  date: string;
  medecinEmail?: string;
  dateModification?: string;
}

// ==========================================
// LIBELLÉS
// ==========================================

const fieldLabels: Record<string, string> = {
  poids: "Poids",
  taille: "Taille",
  temperature: "Température",
  examensLaboratoire: "Examens de laboratoire",
  saturationOxygene: "Saturation en oxygène",
  frequenceCardiaque: "Fréquence cardiaque",
  examensInstrumentaux: "Examens instrumentaux",
  examensImagerie: "Examens d'imagerie",
  evolutionMaladie: "Évolution de la maladie",
  calendrierVaccinal: "Calendrier vaccinal",
  antecedant1: "Antécédent famille restreinte",
  antecedant2: "Antécédent famille élargie",
  specialite: "Spécialité",
  probleme: "Problème",
  age: "Âge",
  allergies: "Allergies",
  conseil: "Conseils",
  sexe: "Sexe",
  ville: "Ville",
  pays: "Pays",
};

// ==========================================
// COMPOSANT PRINCIPAL
// ==========================================

export default function Urgence2() {

  const router = useRouter();

  const [consultations, setConsultations] =
    useState<Consultation[]>([]);

  const [selectedConsultation, setSelectedConsultation] =
    useState<Consultation | null>(null);

  const [reponse, setReponse] = useState("");
  const [ordonnance, setOrdonnance] = useState("");

  const [historique, setHistorique] =
    useState<Reponse[]>([]);

  const [selectedReponse, setSelectedReponse] =
    useState<Reponse | null>(null);

  const [rechercheFicheNumero, setRechercheFicheNumero] =
    useState("");

  const [loading, setLoading] = useState(false);
  const [loadingPage, setLoadingPage] = useState(true);
  const [loadingHistorique, setLoadingHistorique] =
    useState(false);

  const [message, setMessage] = useState("");

  const [medecinEmail, setMedecinEmail] = useState("");
  const [roleUtilisateur, setRoleUtilisateur] = useState("");

  const [specialitesMedecin, setSpecialitesMedecin] =
    useState<string[]>([]);

  const [modifIndex, setModifIndex] =
    useState<number | null>(null);

  const formRef = useRef<HTMLDivElement>(null);
  const reponseRef = useRef<HTMLDivElement>(null);

  const statut = "consultation";

  const estAdmin = roleUtilisateur === "admin";

  // ==========================================
  // RÉCUPÉRATION DU TOKEN FIREBASE
  // ==========================================

  const getToken = async (): Promise<string> => {

    const auth = getClientAuth();
    const user = auth.currentUser;

    if (!user) {
      throw new Error("Utilisateur non connecté.");
    }

    return await user.getIdToken();
  };

  // ==========================================
  // RÉCUPÉRATION DES CONSULTATIONS
  // ==========================================

  const chargerConsultations = useCallback(async () => {

    try {

      const token = await getToken();

      const response = await axios.get<Consultation[]>(
        "/api/apiAffichage",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setConsultations(response.data);

    } catch (error: any) {

      console.error(
        "Erreur chargement consultations :",
        error
      );

      setMessage(
        error.response?.data?.error ||
        "Erreur lors de la récupération des consultations."
      );

    }

  }, []);

  // ==========================================
  // AUTHENTIFICATION ET IDENTIFICATION
  // ==========================================

  useEffect(() => {

    const auth = getClientAuth();

    let actif = true;

    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {

        if (!actif) return;

        // Utilisateur non connecté

        if (!user || !user.email) {

          router.replace("/login");

          return;
        }

        try {

          const email = user.email.toLowerCase();

          const userRef = doc(
            db,
            "utilisateurs",
            email
          );

          const userSnap = await getDoc(userRef);

          if (!userSnap.exists()) {

            setMessage(
              "Compte utilisateur introuvable."
            );

            return;
          }

          const userData = userSnap.data();

          const role = userData.statut;

          // Vérification du rôle

          if (
            role !== "admin" &&
            role !== "medecin"
          ) {

            setMessage(
              "Vous n'avez pas accès à cette page."
            );

            return;
          }

          // Vérification du statut médecin

          if (
            role === "medecin" &&
            userData.accountStatus !== "active"
          ) {

            if (
              userData.accountStatus === "suspended"
            ) {

              setMessage(
                "Votre compte médecin a été suspendu par l'administrateur."
              );

            } else {

              setMessage(
                "Votre compte médecin est en attente d'activation par l'administrateur."
              );

            }

            return;
          }

          if (!actif) return;

          setMedecinEmail(email);
          setRoleUtilisateur(role);

          // Récupération des spécialités

          if (role === "medecin") {

            const specialites = Array.isArray(
              userData.specialites
            )
              ? userData.specialites
              : [];

            setSpecialitesMedecin(specialites);

            if (specialites.length === 0) {

              setMessage(
                "Aucune spécialité n'est associée à votre compte."
              );

              return;
            }
          }

          await chargerConsultations();

        } catch (error) {

          console.error(
            "Erreur d'identification :",
            error
          );

          setMessage(
            "Impossible de charger votre compte."
          );

        } finally {

          if (actif) {
            setLoadingPage(false);
          }

        }

      }
    );

    return () => {

      actif = false;
      unsubscribe();

    };

  }, [router, chargerConsultations]);

  // ==========================================
  // RECHERCHE D'UNE FICHE
  // ==========================================

  const fetchConsultations = async () => {

    if (!rechercheFicheNumero.trim()) {

      setMessage(
        "Veuillez entrer le numéro de fiche."
      );

      return;
    }

    try {

      setLoading(true);
      setMessage("");

      const token = await getToken();

      const response = await axios.get<Consultation[]>(
        "/api/apiSearchFiche",
        {
          params: {
            ficheNumero: rechercheFicheNumero.trim(),
          },

          headers: {
            Authorization: `Bearer ${token}`,
          },

          validateStatus: () => true,
        }
      );

      setSelectedConsultation(null);
      setHistorique([]);
      setSelectedReponse(null);

      if (response.status === 404) {

        setConsultations([]);

        setMessage(
          "Aucune fiche médicale ne correspond à ce numéro."
        );

        return;
      }

      if (response.status === 403) {

        setConsultations([]);

        setMessage(
          "Cette fiche n'est pas accessible avec vos autorisations."
        );

        return;
      }

      if (response.status === 401) {

        setConsultations([]);

        setMessage(
          "Votre session a expiré. Veuillez vous reconnecter."
        );

        router.replace("/loginForm");

        return;
      }

      if (
        response.status < 200 ||
        response.status >= 300
      ) {

        setConsultations([]);

        setMessage(
          "Une erreur est survenue pendant la recherche."
        );

        return;
      }

      setConsultations(response.data);

      if (response.data.length === 0) {

        setMessage(
          "Aucune consultation disponible pour ce numéro."
        );

      }

    } catch (error) {

      console.error(
        "Erreur recherche fiche :",
        error
      );

      setConsultations([]);

      setMessage(
        "Impossible d'effectuer la recherche. Vérifiez votre connexion."
      );

    } finally {

      setLoading(false);

    }

  };

  // ==========================================
  // RÉINITIALISER LA LISTE
  // ==========================================

  const reinitialiserListe = async () => {

    setRechercheFicheNumero("");
    setSelectedConsultation(null);
    setHistorique([]);
    setSelectedReponse(null);
    setReponse("");
    setOrdonnance("");
    setModifIndex(null);
    setMessage("");

    await chargerConsultations();

  };

  // ==========================================
  // RÉCUPÉRATION DE L'HISTORIQUE
  // ==========================================

  const fetchHistorique = async (
    ficheNumero: string
  ) => {

    try {

      setLoadingHistorique(true);

      setHistorique([]);
      setSelectedReponse(null);

      const token = await getToken();

      const response = await axios.get<Reponse[]>(
        "/api/apiHistorique",
        {
          params: {
            statut,
            ficheNumero,
          },

          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setHistorique(response.data);

    } catch (error: any) {

      console.error(
        "Erreur récupération historique :",
        error
      );

      setHistorique([]);

      setMessage(
        error.response?.data?.error ||
        "Impossible de récupérer l'historique."
      );

    } finally {

      setLoadingHistorique(false);

    }

  };

  // ==========================================
  // SÉLECTION D'UNE CONSULTATION
  // ==========================================

  const handleSelectConsultation = async (
    consultation: Consultation
  ) => {

    setSelectedConsultation(consultation);

    setReponse("");
    setOrdonnance("");
    setModifIndex(null);

    setMessage("");
    setHistorique([]);
    setSelectedReponse(null);

    await fetchHistorique(
      consultation.ficheNumero
    );

  };

  // ==========================================
  // VÉRIFICATION DU MÉDECIN RESPONSABLE
  // ==========================================

  const estResponsable = Boolean(
    selectedConsultation?.medecinResponsable &&
    medecinEmail &&
    selectedConsultation.medecinResponsable.toLowerCase() ===
    medecinEmail
  );

  const ficheAttribuee = Boolean(
    selectedConsultation?.medecinResponsable
  );

  const specialiteAutorisee = Boolean(
    selectedConsultation &&
    specialitesMedecin.some(
      (specialite) =>
        specialite.toLowerCase() ===
        selectedConsultation.specialite?.trim().toLowerCase()
    )
  );

  const peutRepondre = Boolean(
    roleUtilisateur === "medecin" &&
    specialiteAutorisee &&
    (!ficheAttribuee || estResponsable)
  );

  // ==========================================
  // ENVOI OU MODIFICATION D'UNE RÉPONSE
  // ==========================================

  const handleSubmit = async () => {

    if (!selectedConsultation) return;

    if (roleUtilisateur !== "medecin") {

      alert(
        "Seul un médecin peut répondre à une consultation."
      );

      return;
    }

    if (!peutRepondre) {

      alert(
        "Vous n'êtes pas autorisé à répondre à cette fiche."
      );

      return;
    }

    if (
      !reponse.trim() ||
      !ordonnance.trim()
    ) {

      alert(
        "Veuillez remplir la réponse et l'ordonnance."
      );

      return;
    }

    try {

      setLoading(true);
      setMessage("");

      const token = await getToken();

      const donnees = {

        statut,

        ficheNumero:
          selectedConsultation.ficheNumero,

        reponse,
        ordonnance,

        ...(modifIndex !== null
          ? { index: modifIndex }
          : {}),

      };

      const response =
        modifIndex !== null

          ? await axios.put(
              "/api/apiRepondre",
              donnees,
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              }
            )

          : await axios.post(
              "/api/apiRepondre",
              donnees,
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              }
            );

      setMessage(
        response.data.message ||
        "Réponse enregistrée avec succès."
      );

      setReponse("");
      setOrdonnance("");
      setModifIndex(null);

      // Actualiser l'historique

      await fetchHistorique(
        selectedConsultation.ficheNumero
      );

      // Actualiser la liste

      await chargerConsultations();

      // Actualiser le médecin responsable

      const responsable =
        response.data.medecinResponsable ||
        medecinEmail;

      setSelectedConsultation((previous) =>
        previous
          ? {
              ...previous,
              medecinResponsable: responsable,
            }
          : null
      );

    } catch (error: any) {

      console.error(
        "Erreur lors de l'envoi :",
        error
      );

      setMessage(
        error.response?.data?.error ||
        "Erreur lors de l'enregistrement."
      );

    } finally {

      setLoading(false);

    }

  };

  // ==========================================
  // SÉLECTION D'UNE RÉPONSE À MODIFIER
  // ==========================================

  const handleEditClick = (index: number) => {

    const entry = historique[index];

    if (!entry) return;

    if (!estResponsable) {

      alert(
        "Seul le médecin responsable peut modifier cette réponse."
      );

      return;
    }

    setReponse(entry.reponse);
    setOrdonnance(entry.ordonnance);

    setModifIndex(index);
    setMessage("");

    formRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });

  };

  // ==========================================
  // ANNULER LA MODIFICATION
  // ==========================================

  const handleAnnulerModification = () => {

    setReponse("");
    setOrdonnance("");
    setModifIndex(null);
    setMessage("");

  };

  // ==========================================
  // SÉLECTION D'UNE RÉPONSE
  // ==========================================

  const selectionnerReponse = (
    entry: Reponse
  ) => {

    setSelectedReponse(entry);

    setTimeout(() => {

      reponseRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });

    }, 150);

  };

  // ==========================================
  // FORMATAGE DES DATES
  // ==========================================

  const formaterDate = (date: string) => {

    if (!date) return "Date inconnue";

    const parsedDate = new Date(date);

    if (isNaN(parsedDate.getTime())) {
      return date;
    }

    return parsedDate.toLocaleString("fr-FR");

  };

  // ==========================================
  // GÉNÉRATION DU PDF
  // ==========================================

  const telechargerOrdonnance = async (
    entry: Reponse
  ) => {

    if (!selectedConsultation) return;

    if (!entry.ordonnance?.trim()) {

      setMessage(
        "Aucune ordonnance disponible."
      );

      return;
    }

    try {

      const pdf = new jsPDF("p", "mm", "a4");

      const marge = 20;
      const largeur = 170;

      let y = 22;

      // En-tête

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(19);
      pdf.setTextColor(18, 98, 157);

      pdf.text(
        "MEDICALCOUNCIL ONLINE",
        105,
        y,
        { align: "center" }
      );

      y += 9;

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.setTextColor(80, 80, 80);

      pdf.text(
        "Plateforme de consultation médicale en ligne",
        105,
        y,
        { align: "center" }
      );

      y += 10;

      pdf.setDrawColor(22, 114, 184);

      pdf.line(
        marge,
        y,
        190,
        y
      );

      y += 16;

      // Titre

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(17);
      pdf.setTextColor(24, 60, 90);

      pdf.text(
        "ORDONNANCE MEDICALE",
        105,
        y,
        { align: "center" }
      );

      y += 17;

      // Informations patient

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.setTextColor(30, 30, 30);

      const informations = [
        `Patient : ${selectedConsultation.username || "Non renseigné"}`,
        `E-mail : ${selectedConsultation.email || "Non renseigné"}`,
        `Numéro de fiche : ${selectedConsultation.ficheNumero}`,
        `Spécialité : ${selectedConsultation.specialite || "Non renseignée"}`,
        `Date : ${formaterDate(entry.date)}`,
      ];

      informations.forEach((information) => {

        const lignes = pdf.splitTextToSize(
          information,
          largeur
        );

        pdf.text(
          lignes,
          marge,
          y
        );

        y += lignes.length * 7 + 2;

      });

      y += 10;

      // Prescription

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(13);
      pdf.setTextColor(24, 60, 90);

      pdf.text(
        "PRESCRIPTION MEDICALE",
        marge,
        y
      );

      y += 10;

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(12);
      pdf.setTextColor(30, 30, 30);

      const lignesPrescription =
        pdf.splitTextToSize(
          entry.ordonnance,
          largeur
        );

      lignesPrescription.forEach((ligne: string) => {

        if (y > 250) {

          pdf.addPage();

          y = 25;

        }

        pdf.text(ligne, marge, y);

        y += 7;

      });

      // Signature

      if (y > 245) {

        pdf.addPage();

        y = 25;

      } else {

        y += 25;

      }

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10);

      pdf.text(
        "Prescripteur :",
        130,
        y
      );

      y += 8;

      pdf.setFont("helvetica", "normal");

      pdf.text(
        entry.medecinEmail || "Médecin traitant",
        130,
        y
      );

      y += 22;

      pdf.setDrawColor(100, 100, 100);

      pdf.line(
        130,
        y,
        185,
        y
      );

      y += 7;

      pdf.setFontSize(9);

      pdf.text(
        "Signature et cachet du médecin",
        157,
        y,
        { align: "center" }
      );

      // Logo facultatif

      try {

        const logoResponse = await fetch(
          "/imagee/logoo.png"
        );

        if (logoResponse.ok) {

          const blob = await logoResponse.blob();

          const image = await new Promise<string>(
            (resolve, reject) => {

              const reader = new FileReader();

              reader.onload = () => {
                resolve(reader.result as string);
              };

              reader.onerror = reject;

              reader.readAsDataURL(blob);

            }
          );

          const nombrePages = pdf.getNumberOfPages();

          for (
            let page = 1;
            page <= nombrePages;
            page++
          ) {

            pdf.setPage(page);

            pdf.addImage(
              image,
              "PNG",
              85,
              270,
              40,
              18
            );

            pdf.setFontSize(9);

            pdf.text(
              "medicalcouncil online",
              105,
              292,
              { align: "center" }
            );

          }

        }

      } catch (logoError) {

        console.warn(
          "Logo non chargé :",
          logoError
        );

      }

      // Télécharger

      const nomFichier =
        `Ordonnance_${selectedConsultation.ficheNumero}.pdf`;

      pdf.save(nomFichier);

    } catch (error) {

      console.error(
        "Erreur génération PDF :",
        error
      );

      setMessage(
        "Impossible de générer le PDF de l'ordonnance."
      );

    }

  };

  // ==========================================
  // CHARGEMENT DE LA PAGE
  // ==========================================

  if (loadingPage) {

    return (

      <div className={styles.container2}>

        <div className={styles.blackBox}>

          <h2 className={styles.title2}>
            Chargement des consultations...
          </h2>

        </div>

      </div>

    );

  }

  // ==========================================
  // INTERFACE PRINCIPALE
  // ==========================================

  return (

    <div className={styles.container2}>

      {/* =====================================
          LISTE DES CONSULTATIONS
      ===================================== */}

      <div className={styles.blackBox}>

        <h1 className={styles.title2}>

          {estAdmin
            ? "Toutes les consultations"
            : "Liste des consultations"}

        </h1>

        {/* IDENTITÉ */}

        <p style={{ color: "#003366", marginBottom: 15 }}>

          {estAdmin ? "Administrateur" : "Médecin"}
          {" : "}
          {medecinEmail}

        </p>

        {!estAdmin && (

          <p style={{ color: "#003366", marginBottom: 15 }}>

            Mes spécialités :
            {" "}
            {specialitesMedecin.join(", ")}

          </p>

        )}

        {/* RECHERCHE */}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            marginBottom: 20,
          }}
        >

          <input
            type="text"
            placeholder="Entrer le numéro de fiche..."
            value={rechercheFicheNumero}
            onChange={(e) =>
              setRechercheFicheNumero(e.target.value)
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                fetchConsultations();
              }
            }}
            style={{
              padding: 10,
              fontSize: 16,
              flex: 1,
              color: "black",
              border: "1px solid #ccc",
              borderRadius: "5px 0 0 5px",
            }}
          />

          <button
            onClick={fetchConsultations}
            disabled={loading}
            style={{
              padding: "10px 15px",
              backgroundColor: "#007bff",
              color: "white",
              border: "none",
              borderRadius: "0 5px 5px 0",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >

            {loading ? (
              <FaSpinner />
            ) : (
              <FaSearch />
            )}

          </button>

        </div>

        {/* RÉINITIALISATION */}

        <button
          onClick={reinitialiserListe}
          style={{
            padding: 10,
            marginBottom: 15,
            background: "#444",
            color: "white",
            border: "none",
            borderRadius: 5,
            cursor: "pointer",
          }}
        >

          Afficher toutes les consultations autorisées

        </button>

        {/* MESSAGE */}

        {message && (

          <p
            style={{
              color: "#003366",
              marginBottom: 15,
              padding: 10,
              background: "rgba(255,255,255,0.08)",
              borderRadius: 6,
            }}
          >

            {message}

          </p>

        )}

        {/* LISTE */}

        <ul className={styles.list2}>

          {consultations.map((consultation) => (

            <li
              key={consultation.id}
              className={styles.listItem2}
              onClick={() =>
                handleSelectConsultation(consultation)
              }
              style={{
                cursor: "pointer",
                backgroundColor:
                  consultation.medecinResponsable
                    ? "#176B45"
                    : "#2D5DFA",
                color: "white",
                marginBottom: 5,
              }}
            >

              {consultation.ficheNumero}

              {" - "}

              {consultation.specialite}

              {consultation.medecinResponsable && (

                <span style={{ fontSize: 12 }}>

                  {" (Attribuée à "}
                  {consultation.medecinResponsable}
                  {")"}

                </span>

              )}

            </li>

          ))}

          {consultations.length === 0 && (

            <p style={{ color: "#003366" }}>
              Aucune consultation disponible.
            </p>

          )}

        </ul>

      </div>

      {/* =====================================
          FICHE MÉDICALE
      ===================================== */}

      {selectedConsultation && (

        <div className={styles.card2}>

          <h2 className={styles.cardTitle2}>

            Fiche Médicale Numéro :
            {" "}
            {selectedConsultation.ficheNumero}

          </h2>

          {/* MÉDECIN RESPONSABLE */}

          <div
            style={{
              background: "#eef5ff",
              padding: 15,
              borderRadius: 8,
              marginBottom: 20,
              color: "#123",
            }}
          >

            <strong>
              Médecin responsable :
            </strong>

            <p>

              {selectedConsultation.medecinResponsable ||
                "Aucun médecin attribué."}

            </p>

          </div>

          {/* INFORMATIONS MÉDICALES */}

          <h3>Informations médicales</h3>

          <table className={styles.table2}>

            <thead>

              <tr>
                <th>Observations</th>
                <th>Données</th>
              </tr>

            </thead>

            <tbody>

              {Object.entries(selectedConsultation).map(
                ([key, value]) => {

                  if (
                    [
                      "id",
                      "username",
                      "email",
                      "ficheNumero",
                      "statutCollection",
                      "statut",
                      "historique",
                      "medecinResponsable",
                      "dateAttribution",
                    ].includes(key) ||
                    value === undefined ||
                    value === null ||
                    value === ""
                  ) {
                    return null;
                  }

                  return (

                    <tr key={key}>

                      <td>
                        {fieldLabels[key] || key}
                      </td>

                      <td>
                        {String(value)}
                      </td>

                    </tr>

                  );

                }
              )}

            </tbody>

          </table>

          {/* =====================================
              FORMULAIRE DE RÉPONSE
          ===================================== */}

          <div
            ref={formRef}
            className={styles.reponseForm}
            style={{
              marginTop: 25,
              padding: 20,
              borderRadius: 12,
              background: "#f7f9fc",
              scrollMarginTop: 20,
            }}
          >

            <h3>

              {modifIndex !== null
                ? `Modification de la réponse #${modifIndex + 1}`
                : "Répondre à cette fiche"}

            </h3>

            {!peutRepondre && (

              <div
                style={{
                  padding: 15,
                  background: "#fff0f0",
                  color: "#b42318",
                  borderRadius: 8,
                  marginBottom: 15,
                }}
              >

                <FaLock />

                {" "}

                {estAdmin
                  ? "L'administrateur peut consulter les fiches, mais ne répond pas en tant que médecin."
                  : ficheAttribuee
                  ? "Cette fiche est déjà attribuée à un autre médecin."
                  : "Votre spécialité ne correspond pas à cette consultation."}

              </div>

            )}

            <textarea
              placeholder="Réponse médicale..."
              value={reponse}
              onChange={(e) =>
                setReponse(e.target.value)
              }
              disabled={!peutRepondre || loading}
              style={{
                width: "100%",
                minHeight: 130,
                padding: 15,
                borderRadius: 8,
                border: "1px solid #ddd",
                marginBottom: 12,
                color: "#222",
              }}
            />

            <textarea
              placeholder="Ordonnance..."
              value={ordonnance}
              onChange={(e) =>
                setOrdonnance(e.target.value)
              }
              disabled={!peutRepondre || loading}
              style={{
                width: "100%",
                minHeight: 110,
                padding: 15,
                borderRadius: 8,
                border: "1px solid #ddd",
                marginBottom: 15,
                color: "#222",
              }}
            />

            {/* ENVOYER */}

            <button
              onClick={handleSubmit}
              disabled={!peutRepondre || loading}
              style={{
                width: "100%",
                padding: "15px 20px",
                border: "none",
                borderRadius: 10,
                background: loading
                  ? "#718096"
                  : "linear-gradient(135deg, #0066ff, #00a6ff)",
                color: "white",
                fontSize: 16,
                fontWeight: "bold",
                cursor:
                  !peutRepondre || loading
                    ? "not-allowed"
                    : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                boxShadow:
                  "0 4px 12px rgba(0,102,255,0.25)",
                opacity: !peutRepondre ? 0.5 : 1,
              }}
            >

              {loading ? (

                <>
                  <FaSpinner />
                  Envoi en cours...
                </>

              ) : (

                <>
                  <FaPaperPlane />

                  {modifIndex !== null
                    ? "Enregistrer les modifications"
                    : "Envoyer la réponse"}

                </>

              )}

            </button>

            {modifIndex !== null && (

              <button
                onClick={handleAnnulerModification}
                style={{
                  width: "100%",
                  marginTop: 10,
                  padding: 12,
                  border: "1px solid #ccc",
                  borderRadius: 8,
                  background: "#fff",
                  cursor: "pointer",
                }}
              >

                Annuler la modification

              </button>

            )}

            {message && (

              <p
                style={{
                  marginTop: 15,
                  padding: 12,
                  borderRadius: 8,
                  background:
                    message.toLowerCase().includes("succès") ||
                    message.toLowerCase().includes("enregistrée")
                      ? "#e6f7ed"
                      : "#fff0f0",
                  color:
                    message.toLowerCase().includes("succès") ||
                    message.toLowerCase().includes("enregistrée")
                      ? "#176B45"
                      : "#b42318",
                }}
              >

                {message}

              </p>

            )}

          </div>

          {/* =====================================
              HISTORIQUE DES RÉPONSES
          ===================================== */}

          <div style={{ marginTop: 30 }}>

            <h3>
              Historique des réponses
            </h3>

            {loadingHistorique ? (

              <p>Chargement de l'historique...</p>

            ) : historique.length === 0 ? (

              <p>Aucune réponse pour le moment.</p>

            ) : (

              <div style={{ overflowX: "auto" }}>

                <table
                  className={styles.table2}
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                  }}
                >

                  <thead>

                    <tr>
                      <th>#</th>
                      <th>Date</th>
                      <th>Réponse</th>
                      <th>Ordonnance</th>
                      <th>Actions</th>
                    </tr>

                  </thead>

                  <tbody>

                    {historique.map((entry, index) => (

                      <tr
                        key={index}
                        onClick={() =>
                          selectionnerReponse(entry)
                        }
                        style={{
                          borderBottom: "1px solid #ccc",
                          cursor: "pointer",
                          backgroundColor:
                            selectedReponse === entry
                              ? "#e8f2ff"
                              : "transparent",
                        }}
                      >

                        <td>
                          {index + 1}
                        </td>

                        <td>
                          {formaterDate(entry.date)}
                        </td>

                        <td>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              selectionnerReponse(entry);
                            }}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 7,
                              padding: "8px 12px",
                              border: "none",
                              borderRadius: 6,
                              background: "#1672b8",
                              color: "white",
                              cursor: "pointer",
                            }}
                          >

                            <FaEye />
                            Consulter

                          </button>

                        </td>

                        <td>

                          {entry.ordonnance?.trim() ? (

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                telechargerOrdonnance(entry);
                              }}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 7,
                                padding: "8px 12px",
                                border: "none",
                                borderRadius: 6,
                                background: "#198754",
                                color: "white",
                                cursor: "pointer",
                              }}
                            >

                              <FaFilePdf />
                              Télécharger PDF

                            </button>

                          ) : (

                            "Aucune ordonnance"

                          )}

                        </td>

                        {/* MODIFICATION */}

                        <td>

                          {estResponsable && (

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditClick(index);
                              }}
                              style={{
                                padding: "8px 12px",
                                border: "none",
                                borderRadius: 6,
                                background: "#f0a500",
                                color: "white",
                                cursor: "pointer",
                              }}
                            >

                              Modifier

                            </button>

                          )}

                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

            )}

          </div>

          {/* =====================================
              DÉTAIL DE LA RÉPONSE SÉLECTIONNÉE
          ===================================== */}

          {selectedReponse && (

            <div
              ref={reponseRef}
              style={{
                marginTop: 30,
                padding: 20,
                borderRadius: 12,
                background: "#f1f5f9",
                scrollMarginTop: 20,
              }}
            >

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 20,
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >

                <h3 style={{ margin: 0 }}>
                  Détails de la réponse médicale
                </h3>

                <button
                  type="button"
                  onClick={() => setSelectedReponse(null)}
                  style={{
                    border: "none",
                    background: "#dc3545",
                    color: "white",
                    borderRadius: 6,
                    padding: "8px 12px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                  }}
                >

                  <FaTimes />
                  Fermer

                </button>

              </div>

              <p>
                <strong>Date :</strong>
                {" "}
                {formaterDate(selectedReponse.date)}
              </p>

              <p>
                <strong>Médecin :</strong>
                {" "}
                {selectedReponse.medecinEmail ||
                  "Médecin traitant"}
              </p>

              {/* PANNEAUX CÔTE À CÔTE */}

              <div
                style={{
                  display: "flex",
                  gap: 20,
                  alignItems: "stretch",
                  flexWrap: "wrap",
                  marginTop: 20,
                }}
              >

                {/* RÉPONSE MÉDICALE */}

                <div
                  style={{
                    flex: "1 1 300px",
                    minWidth: 0,
                    background: "white",
                    padding: 20,
                    borderRadius: 10,
                    border: "1px solid #ddd",
                  }}
                >

                  <h3
                    style={{
                      color: "#1672b8",
                      borderBottom: "2px solid #1672b8",
                      paddingBottom: 10,
                    }}
                  >

                    Réponse médicale

                  </h3>

                  <div
                    style={{
                      whiteSpace: "pre-wrap",
                      lineHeight: 1.8,
                      color: "#222",
                      overflowWrap: "anywhere",
                    }}
                  >

                    {selectedReponse.reponse}

                  </div>

                </div>

                {/* ORDONNANCE */}

                <div
                  style={{
                    flex: "1 1 300px",
                    minWidth: 0,
                    background: "white",
                    padding: 20,
                    borderRadius: 10,
                    border: "1px solid #ddd",
                  }}
                >

                  <h3
                    style={{
                      color: "#198754",
                      borderBottom: "2px solid #198754",
                      paddingBottom: 10,
                    }}
                  >

                    Ordonnance médicale

                  </h3>

                  {selectedReponse.ordonnance?.trim() ? (

                    <>

                      <div
                        style={{
                          whiteSpace: "pre-wrap",
                          lineHeight: 1.8,
                          color: "#222",
                          overflowWrap: "anywhere",
                        }}
                      >

                        {selectedReponse.ordonnance}

                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          telechargerOrdonnance(selectedReponse)
                        }
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 10,
                          width: "100%",
                          marginTop: 25,
                          padding: 13,
                          border: "none",
                          borderRadius: 8,
                          background: "#198754",
                          color: "white",
                          fontWeight: "bold",
                          cursor: "pointer",
                        }}
                      >

                        <FaFilePdf />

                        Télécharger l'ordonnance en PDF

                      </button>

                    </>

                  ) : (

                    <p>
                      Aucune ordonnance disponible.
                    </p>

                  )}

                </div>

              </div>

            </div>

          )}

        </div>

      )}

    </div>

  );

}