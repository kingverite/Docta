import styles from "@/styles/Form.module.css";

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";

import axios from "axios";

import { useRouter } from "next/router";

import { getClientAuth } from "@/lib/firebase";

import {
  onAuthStateChanged,
  User,
} from "firebase/auth";

import {
  FaSearch,
  FaSpinner,
  FaFilePdf,
  FaBaby,
  FaPlus,
  FaCheckCircle,
  FaClock,
  FaComments,
} from "react-icons/fa";

import { jsPDF } from "jspdf";

// =====================================================
// TYPES
// =====================================================

type Trimestre = "Premier" | "Deuxième" | "Troisième";

type PaymentStatus =
  | "AUTHORIZED"
  | "PENDING"
  | "FAILED"
  | "EXPIRED"
  | "NO_PAYMENT";

interface PaymentAuthorization {
  authorized: boolean;
  status: PaymentStatus;
  message: string;
  transactionId?: string;
  expirationDate?: string;
}

interface Consultation {
  username?: string;
  email?: string;

  ficheNumero: string;
  id: string;

  age?: number;
  specialite: string;
  statut?: string;
  medecinResponsable?: string;

  grossesseId?: string;
  trimeestre?: Trimestre;

  dateEnregistrement?: string;

  allergies?: string;
  antecedant1?: string;
  antecedant2?: string;
  calendrierVaccinal?: string;
  conseil?: string;
  evolutionMaladie?: string;
  examensImagerie?: string;
  examensInstrumentaux?: string;
  examensLaboratoire?: string;
  frequenceCardiaque?: number;
  pays?: string;
  poids?: number;
  probleme?: string;
  saturationOxygene?: number;
  sexe?: string;
  taille?: number;
  temperature?: number;
  ville?: string;

  [key: string]: unknown;
}

interface Suivi {
  date: string;
  resultat1: string;
  resultat2: string;
  commentaire: string;
}

interface Reponse {
  reponse: string;
  ordonnance: string;
  date: string;
  medecinEmail?: string;
  dateModification?: string;
  suivi?: Suivi[];
}

interface ChatMessage {
  id: string;
  auteurEmail: string;
  role: "patient" | "medecin";
  contenu: string;
  dateEnvoi: string | null;
  lu: boolean;
}

interface Grossesse {
  grossesseId: string;
  consultations: Consultation[];
}

// =====================================================
// LABELS DES CHAMPS
// =====================================================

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

  antecedant1: "Antécédents familiaux restreints",
  antecedant2: "Antécédents familiaux élargis",

  specialite: "Spécialité",
  probleme: "Problème",
  age: "Âge",
  allergies: "Allergies",
  conseil: "Conseils",
  sexe: "Sexe",
  ville: "Ville",
  pays: "Pays",

  grossesseId: "Identifiant de grossesse",
  trimeestre: "Trimestre",
  dateregle: "Date des dernières règles",
  grossesseRisque: "Grossesse à risque",
  precisionRisque: "Précisions sur le risque",
  ecographie: "Échographie",
  parlerEco: "Informations échographiques",
  maladiePrexistante: "Maladie préexistante",
  detailMaladie: "Détails de la maladie",

  interrogatoire: "Interrogatoire",
  interrogatoire2: "Précisions de l'interrogatoire",

  volumeVentr: "Volume abdominal",
  volumeVentre: "Précisions sur le volume abdominal",

  mvmventr: "Mouvements du bébé",
  mvmventre: "Précisions sur les mouvements du bébé",

  tension2: "Tension artérielle",
  tension: "Précisions sur la tension",

  autresymptome2: "Autres symptômes",
  autresymptome: "Précisions sur les symptômes",

  diabete2: "Diabète",
  diabete: "Précisions sur le diabète",

  gonflementPied: "Gonflement des pieds",
  gonflementPieds: "Précisions sur le gonflement",

  examen: "Examens médicaux",
  examens: "Précisions sur les examens",
};

// =====================================================
// ORDRE DES TRIMESTRES
// =====================================================

const TRIMESTRES: Trimestre[] = [
  "Premier",
  "Deuxième",
  "Troisième",
];

const getTrimestreLabel = (trimestre?: Trimestre) => {
  switch (trimestre) {
    case "Premier":
      return "Premier trimestre";

    case "Deuxième":
      return "Deuxième trimestre";

    case "Troisième":
      return "Troisième trimestre";

    default:
      return "Trimestre inconnu";
  }
};

// =====================================================
// COMPOSANT
// =====================================================

export default function ConsultationsList() {

  const router = useRouter();

  // ===================================================
  // 1. ÉTATS
  // ===================================================

  const [consultations, setConsultations] = useState<Consultation[]>([]);

  const [resultatsRecherche, setResultatsRecherche] =
    useState<Consultation[] | null>(null);

  const [selectedConsultation, setSelectedConsultation] =
    useState<Consultation | null>(null);

  const [historique, setHistorique] = useState<Reponse[]>([]);

  const [selectedReponse, setSelectedReponse] =
    useState<Reponse | null>(null);

  const [rechercheFicheNumero, setRechercheFicheNumero] =
    useState("");

  const [user, setUser] = useState<User | null>(null);

  const [authLoading, setAuthLoading] = useState(true);

  const [loading, setLoading] = useState(false);

  const [historiqueLoading, setHistoriqueLoading] =
    useState(false);

  const [message, setMessage] = useState<string | null>(null);

  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [sectionActive, setSectionActive] = useState<
    "consultations" | "cpn"
  >("consultations");

  const [grossesseSelectionnee, setGrossesseSelectionnee] =
    useState<string | null>(null);

  const reponseRef = useRef<HTMLDivElement>(null);

  // États de vérification de l'abonnement
  const [paymentLoading, setPaymentLoading] = useState(true);
  const [paymentAuthorization, setPaymentAuthorization] =
    useState<PaymentAuthorization | null>(null);

  // États de la messagerie patient-médecin
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatContenu, setChatContenu] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatEnvoi, setChatEnvoi] = useState(false);
  const [chatErreur, setChatErreur] = useState("");

  // ===================================================
  // 2. AUTHENTIFICATION FIREBASE
  // ===================================================

  useEffect(() => {

    const auth = getClientAuth();

    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {

        setUser(currentUser);

        setAuthLoading(false);

      }
    );

    return () => unsubscribe();

  }, []);

  // ===================================================
  // 3. TOKEN FIREBASE
  // ===================================================

  const getToken = useCallback(async () => {

    if (!user) {
      throw new Error("Utilisateur non authentifié.");
    }

    return await user.getIdToken();

  }, [user]);

  // ===================================================
  // 4. VÉRIFICATION DE L'ABONNEMENT
  // ===================================================

  const verifierAbonnement = useCallback(async () => {
    if (!user) return;

    setPaymentLoading(true);
    setPaymentAuthorization(null);

    try {
      const token = await getToken();
      const response = await axios.get<PaymentAuthorization>(
        "/api/apiAutorisationPaiement",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setPaymentAuthorization(response.data);
    } catch (error: unknown) {
      console.error("Erreur de vérification de l'abonnement :", error);

      let messageErreur =
        "Impossible de vérifier votre abonnement. Veuillez réessayer.";

      if (axios.isAxiosError(error)) {
        messageErreur = error.response?.data?.error || messageErreur;
      }

      setPaymentAuthorization({
        authorized: false,
        status: "FAILED",
        message: messageErreur,
      });
    } finally {
      setPaymentLoading(false);
    }
  }, [user, getToken]);

  useEffect(() => {
    if (!user) {
      setPaymentLoading(false);
      setPaymentAuthorization(null);
      return;
    }
    verifierAbonnement();
  }, [user, verifierAbonnement]);

  // ===================================================
  // 5. CHARGEMENT DES CONSULTATIONS
  // ===================================================

  const fetchConsultations = useCallback(async () => {

    if (!user) return;

    setLoading(true);

    setMessage(null);

    try {

      const token = await getToken();

      const response = await axios.get<Consultation[]>(
        "/api/apiResutats",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setConsultations(response.data);

      setResultatsRecherche(null);

    } catch (error: unknown) {

      console.error(
        "Erreur récupération consultations :",
        error
      );

      if (axios.isAxiosError(error)) {
        setMessage(
          error.response?.data?.error ||
          "Impossible de récupérer vos fiches médicales."
        );
      } else {
        setMessage(
          "Impossible de récupérer vos fiches médicales."
        );
      }

    } finally {

      setLoading(false);

    }

  }, [user, getToken]);

  useEffect(() => {
    if (
      user &&
      !paymentLoading &&
      paymentAuthorization?.authorized === true
    ) {
      fetchConsultations();
    }
  }, [user, paymentLoading, paymentAuthorization, fetchConsultations]);

  // ===================================================
  // 5. RECHERCHE D'UNE FICHE
  // ===================================================

  const rechercherFiche = async () => {

    if (!rechercheFicheNumero.trim()) {

      setMessage("Veuillez entrer un numéro de fiche.");

      return;
    }

    if (!user) return;

    if (paymentAuthorization?.authorized !== true) {
      setMessage("Votre abonnement ne vous permet pas d'accéder à cette fiche.");
      return;
    }

    setLoading(true);

    setMessage(null);

    setSelectedConsultation(null);

    setHistorique([]);

    setSelectedReponse(null);

    try {

      const token = await getToken();

      const response = await axios.get<Consultation[]>(
        "/api/apiSearchFiche2",
        {
          params: {
            ficheNumero: rechercheFicheNumero.trim(),
          },

          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setResultatsRecherche(response.data);

      if (response.data.length === 0) {

        setMessage("Aucune fiche trouvée.");

      }

    } catch (error: unknown) {

      console.error(
        "Erreur recherche fiche :",
        error
      );

      if (axios.isAxiosError(error)) {

        setMessage(
          error.response?.data?.error ||
          "Impossible de rechercher cette fiche."
        );

      } else {

        setMessage(
          "Impossible de rechercher cette fiche."
        );

      }

    } finally {

      setLoading(false);

    }

  };

  // ===================================================
  // 6. RÉCUPÉRATION DE L'HISTORIQUE
  // ===================================================

  const fetchHistorique = async (
    ficheNumero: string
  ) => {

    if (!user || paymentAuthorization?.authorized !== true) return;

    setHistoriqueLoading(true);

    setHistorique([]);

    setSelectedReponse(null);

    setMessage(null);

    try {

      const token = await getToken();

      const response = await axios.get<Reponse[]>(
        "/api/apiHistorique",
        {
          params: {
            ficheNumero,
          },

          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setHistorique(response.data);

    } catch (error: unknown) {

      console.error(
        "Erreur récupération historique :",
        error
      );

      if (axios.isAxiosError(error)) {

        setMessage(
          error.response?.data?.error ||
          "Impossible de récupérer les réponses du médecin."
        );

      } else {

        setMessage(
          "Impossible de récupérer les réponses du médecin."
        );

      }

    } finally {

      setHistoriqueLoading(false);

    }

  };

  // ===================================================
  // MESSAGERIE PATIENT-MÉDECIN
  // ===================================================

  // On utilise des valeurs primitives pour éviter de recréer
  // la fonction à chaque changement sans rapport avec la fiche.
  const ficheNumeroChat = selectedConsultation?.ficheNumero;
  const medecinResponsableChat = selectedConsultation?.medecinResponsable;

  const chargerMessagesChat = useCallback(async () => {
    if (
      !user ||
      !ficheNumeroChat ||
      !medecinResponsableChat ||
      paymentAuthorization?.authorized !== true
    ) {
      return;
    }

    try {
      setChatErreur("");

      const token = await getToken();
      const response = await axios.get<{ messages: ChatMessage[] }>(
        "/api/apiChatMessages",
        {
          params: { ficheNumero: ficheNumeroChat },
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setChatMessages(
        Array.isArray(response.data.messages)
          ? response.data.messages
          : []
      );
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setChatErreur(
          error.response?.data?.error ||
          "La conversation n'est pas encore disponible. Réessayez dans quelques instants."
        );
      } else {
        setChatErreur("Impossible de charger la conversation.");
      }
    } finally {
      setChatLoading(false);
    }
  }, [
    user,
    ficheNumeroChat,
    medecinResponsableChat,
    paymentAuthorization?.authorized,
    getToken,
  ]);

  useEffect(() => {
    setChatMessages([]);
    setChatContenu("");
    setChatErreur("");

    if (
      !ficheNumeroChat ||
      !medecinResponsableChat ||
      paymentAuthorization?.authorized !== true
    ) {
      setChatLoading(false);
      return;
    }

    // Indicateur affiché uniquement au chargement initial de cette fiche.
    setChatLoading(true);
    void chargerMessagesChat();

    const intervalle = window.setInterval(() => {
      void chargerMessagesChat();
    }, 5000);

    return () => window.clearInterval(intervalle);
  }, [
    ficheNumeroChat,
    medecinResponsableChat,
    paymentAuthorization?.authorized,
    chargerMessagesChat,
  ]);

  const envoyerMessageChat = async () => {
    if (
      !user ||
      !selectedConsultation ||
      !selectedConsultation.medecinResponsable ||
      !chatContenu.trim() ||
      chatEnvoi ||
      paymentAuthorization?.authorized !== true
    ) {
      return;
    }

    try {
      setChatEnvoi(true);
      setChatErreur("");
      const token = await getToken();

      await axios.post(
        "/api/apiChatEnvoyer",
        {
          ficheNumero: selectedConsultation.ficheNumero,
          contenu: chatContenu.trim(),
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setChatContenu("");
      await chargerMessagesChat();
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setChatErreur(
          error.response?.data?.error ||
          "Impossible d'envoyer votre message."
        );
      } else {
        setChatErreur("Impossible d'envoyer votre message.");
      }
    } finally {
      setChatEnvoi(false);
    }
  };

  // ===================================================
  // 7. SÉLECTION D'UNE FICHE
  // ===================================================

  const selectionnerConsultation = (
    consultation: Consultation
  ) => {

    setSelectedConsultation(consultation);

    setHistorique([]);

    setSelectedReponse(null);

    fetchHistorique(consultation.ficheNumero);

  };

  // ===================================================
  // 8. SÉLECTION D'UNE RÉPONSE
  // ===================================================

  const selectionnerReponse = (entry: Reponse) => {

    setSelectedReponse(entry);

    setTimeout(() => {

      reponseRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });

    }, 150);

  };

  // ===================================================
  // 9. GROUPER LES GROSSESSES
  // ===================================================

  const grossesses = useMemo< Grossesse[] >(() => {

    const cpnConsultations = consultations.filter(
      consultation =>
        consultation.specialite?.trim().toLowerCase() === "cpn" &&
        Boolean(consultation.grossesseId)
    );

    const groupes = new Map<string, Consultation[]>();

    cpnConsultations.forEach(consultation => {

      const grossesseId = consultation.grossesseId!;

      if (!groupes.has(grossesseId)) {
        groupes.set(grossesseId, []);
      }

      groupes.get(grossesseId)!.push(consultation);

    });

    return Array.from(groupes.entries())
      .map(([grossesseId, consultations]) => {

        consultations.sort((a, b) => {

          const indexA = TRIMESTRES.indexOf(
            a.trimeestre as Trimestre
          );

          const indexB = TRIMESTRES.indexOf(
            b.trimeestre as Trimestre
          );

          return indexA - indexB;

        });

        return {
          grossesseId,
          consultations,
        };

      })
      .sort((a, b) => {

        const dateA = Math.max(
          ...a.consultations.map(c =>
            c.dateEnregistrement
              ? new Date(c.dateEnregistrement).getTime()
              : 0
          )
        );

        const dateB = Math.max(
          ...b.consultations.map(c =>
            c.dateEnregistrement
              ? new Date(c.dateEnregistrement).getTime()
              : 0
          )
        );

        return dateB - dateA;

      });

  }, [consultations]);

  // ===================================================
  // 10. CONSULTATIONS ORDINAIRES
  // ===================================================

  const consultationsOrdinaires = consultations.filter(
    consultation =>
      consultation.specialite?.trim().toLowerCase() !== "cpn"
  );

  const consultationsAffichees =
    resultatsRecherche !== null
      ? resultatsRecherche
      : consultationsOrdinaires;

  // ===================================================
  // 11. ACCÈS AUX TRIMESTRES
  // ===================================================

  const trouverConsultationTrimestre = (
    grossesse: Grossesse,
    trimestre: Trimestre
  ) => {

    return grossesse.consultations.find(
      consultation =>
        consultation.trimeestre === trimestre
    );

  };

  // ===================================================
  // 12. PROGRESSION DE LA GROSSESSE
  // ===================================================

  const prochainTrimestre = (
    grossesse: Grossesse
  ): Trimestre | null => {

    if (!trouverConsultationTrimestre(grossesse, "Premier")) {
      return "Premier";
    }

    if (!trouverConsultationTrimestre(grossesse, "Deuxième")) {
      return "Deuxième";
    }

    if (!trouverConsultationTrimestre(grossesse, "Troisième")) {
      return "Troisième";
    }

    return null;

  };

  // ===================================================
  // 13. NAVIGATION CPN1
  // ===================================================

  const demarrerNouvelleGrossesse = () => {

    router.push("/blog/trimestreCPN1");

  };

  // ===================================================
  // 14. NAVIGATION CPN2 / CPN3
  // ===================================================

  const continuerGrossesse = (
    grossesse: Grossesse,
    trimestre: Trimestre
  ) => {

    const chemin =
      trimestre === "Deuxième"
        ? "/Gynecologue/trimestreCPN2"
        : "/Gynecologue/trimestreCPN3";

    router.push({
      pathname: chemin,
      query: {
        grossesseId: grossesse.grossesseId,
      },
    });

  };

  // ===================================================
  // 15. OUVRIR LES RÉSULTATS CPN
  // ===================================================

  const ouvrirResultatsCPN = (
    consultation: Consultation
  ) => {

    selectionnerConsultation(consultation);

    setSectionActive("cpn");

    setGrossesseSelectionnee(
      consultation.grossesseId || null
    );

  };

  // ===================================================
  // 16. AFFICHAGE DES IMAGES
  // ===================================================

  const ouvrirImage = (url: string) => {

    setImageUrl(url);

    setIsModalOpen(true);

  };

  // ===================================================
  // 17. FORMATAGE DES DATES
  // ===================================================

  const formaterDate = (date: string) => {

    if (!date) return "Date inconnue";

    const parsedDate = new Date(date);

    if (isNaN(parsedDate.getTime())) {
      return date;
    }

    return parsedDate.toLocaleString("fr-FR");

  };

  // ===================================================
  // 18. PROTECTION HTML
  // ===================================================

  const echapperHTML = (texte: string) => {

    return texte.replace(/[&<>"']/g, caractere => {

      const caracteres: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      };

      return caracteres[caractere];

    });

  };

  // ===================================================
  // 19. TÉLÉCHARGEMENT ORDONNANCE PDF
  // ===================================================

  const telechargerOrdonnance = (
    entry: Reponse
  ) => {

    if (!selectedConsultation) return;

    if (!entry.ordonnance?.trim()) {

      setMessage("Aucune ordonnance disponible.");

      return;
    }

    const nomPatient =
      selectedConsultation.username || "Patient";

    const emailPatient =
      selectedConsultation.email || "Non renseigné";

    const numeroFiche =
      selectedConsultation.ficheNumero;

    const specialite =
      selectedConsultation.specialite || "Non renseignée";

    const date =
      formaterDate(entry.date);

    const medecin =
      entry.medecinEmail || "Médecin traitant";

    const pdf = new jsPDF("p", "mm", "a4");

    const marge = 20;

    let y = 25;

    pdf.setFont("helvetica", "bold");

    pdf.setFontSize(19);

    pdf.setTextColor(18, 98, 157);

    pdf.text("MEDICALCOUNCIL ONLINE", 105, y, {
      align: "center",
    });

    y += 9;

    pdf.setFont("helvetica", "normal");

    pdf.setFontSize(10);

    pdf.text(
      "Plateforme de consultation médicale en ligne",
      105,
      y,
      { align: "center" }
    );

    y += 10;

    pdf.setDrawColor(22, 114, 184);

    pdf.line(20, y, 190, y);

    y += 15;

    pdf.setFont("helvetica", "bold");

    pdf.setFontSize(17);

    pdf.text("ORDONNANCE MEDICALE", 105, y, {
      align: "center",
    });

    y += 18;

    pdf.setFont("helvetica", "normal");

    pdf.setFontSize(11);

    pdf.setTextColor(30, 30, 30);

    const infos = [
      `Patient : ${nomPatient}`,
      `E-mail : ${emailPatient}`,
      `Numero de fiche : ${numeroFiche}`,
      `Specialite : ${specialite}`,
      `Date : ${date}`,
    ];

    infos.forEach(info => {

      pdf.text(info, marge, y);

      y += 8;

    });

    y += 10;

    pdf.setFont("helvetica", "bold");

    pdf.setFontSize(13);

    pdf.text("PRESCRIPTION MEDICALE", marge, y);

    y += 10;

    pdf.setFont("helvetica", "normal");

    pdf.setFontSize(12);

    const lignes = pdf.splitTextToSize(
      entry.ordonnance,
      170
    );

    lignes.forEach((ligne: string) => {

      if (y > 250) {

        pdf.addPage();

        y = 25;

      }

      pdf.text(ligne, marge, y);

      y += 7;

    });

    if (y > 245) {

      pdf.addPage();

      y = 25;

    }

    y += 20;

    pdf.setFontSize(10);

    pdf.text(
      `Prescripteur : ${medecin}`,
      190,
      y,
      { align: "right" }
    );

    // Logo

    const ajouterLogo = async () => {

      try {

        const response = await fetch("/imagee/logoo.png");

        if (!response.ok) return;

        const blob = await response.blob();

        const image = await new Promise<string>(
          (resolve, reject) => {

            const reader = new FileReader();

            reader.onload = () =>
              resolve(reader.result as string);

            reader.onerror = reject;

            reader.readAsDataURL(blob);

          }
        );

        for (
          let page = 1;
          page <= pdf.getNumberOfPages();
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

      } catch (error) {

        console.error("Logo non chargé :", error);

      }

    };

    ajouterLogo().then(() => {

      pdf.save(`Ordonnance_${numeroFiche}.pdf`);

    });

  };

  // ===================================================
  // 20. AUTHENTIFICATION EN COURS
  // ===================================================

  if (authLoading) {

    return (
      <div className={styles.container2}>
        <p>Vérification de votre connexion...</p>
      </div>
    );

  }

  // ===================================================
  // 21. UTILISATEUR NON CONNECTÉ
  // ===================================================

  if (!user) {

    return (
      <div className={styles.container2}>
        <p>
          Veuillez vous connecter pour consulter vos fiches médicales.
        </p>
      </div>
    );

  }

  // ===================================================
  // 22. VÉRIFICATION DE L'ABONNEMENT EN COURS
  // ===================================================

  if (paymentLoading) {
    return (
      <div className={styles.container2}>
        <div className={styles.blackBox}>
          <FaSpinner />
          <h2>Vérification de votre abonnement</h2>
          <p>
            Veuillez patienter pendant que nous vérifions votre paiement.
          </p>
        </div>
      </div>
    );
  }

  // ===================================================
  // 23. REFUS D'ACCÈS SI ABONNEMENT INVALIDE
  // ===================================================

  if (paymentAuthorization?.authorized !== true) {
    const statut = paymentAuthorization?.status;

    return (
      <div className={styles.container2}>
        <div
          className={styles.blackBox}
          style={{
            maxWidth: 650,
            margin: "40px auto",
            padding: 30,
            textAlign: "center",
          }}
        >
          {statut === "PENDING" && (
            <>
              <FaClock size={50} color="#ffc107" />
              <h2>Paiement en attente</h2>
              <p style={{ marginTop: 15 }}>
                Votre paiement est en attente de validation. Veuillez réessayer après une heure.
              </p>
            </>
          )}

          {statut === "FAILED" && (
            <>
              <FaClock size={50} color="#dc3545" />
              <h2>Paiement échoué</h2>
              <p style={{ marginTop: 15 }}>
                {paymentAuthorization?.message}
              </p>
            </>
          )}

          {statut === "EXPIRED" && (
            <>
              <FaClock size={50} color="#dc3545" />
              <h2>Abonnement expiré</h2>
              <p style={{ marginTop: 15, lineHeight: 1.8 }}>
                Veuillez recharger votre compte. Vous avez déjà dépassé le délai d'un mois de votre abonnement.
              </p>
              {paymentAuthorization?.expirationDate && (
                <p style={{ marginTop: 15 }}>
                  Date d'expiration :{" "}
                  {new Date(paymentAuthorization.expirationDate).toLocaleDateString("fr-FR")}
                </p>
              )}
            </>
          )}

          {statut === "NO_PAYMENT" && (
            <>
              <FaComments size={50} color="#1672b8" />
              <h2>Abonnement nécessaire</h2>
              <p style={{ marginTop: 15, lineHeight: 1.8 }}>
                Pour voir vos fiches médicales et les réponses des médecins, abonnez-vous pour un mois et bénéficiez des services que notre système met à votre disposition.
              </p>
            </>
          )}

          {!statut && (
            <>
              <FaClock size={50} color="#dc3545" />
              <h2>Vérification impossible</h2>
            </>
          )}

          {paymentAuthorization?.message && (
            <p style={{ marginTop: 15 }}>
              {paymentAuthorization.message}
            </p>
          )}

          {(statut === "PENDING" || statut === "FAILED") &&
            paymentAuthorization?.transactionId && (
              <p style={{ marginTop: 15 }}>
                <strong>Numéro de transaction :</strong>
                <br />
                {paymentAuthorization.transactionId}
              </p>
            )}

          <button
            type="button"
            onClick={verifierAbonnement}
            style={{
              marginTop: 25,
              padding: "12px 22px",
              backgroundColor: "#1672b8",
              color: "white",
              border: "none",
              borderRadius: 7,
              cursor: "pointer",
              fontWeight: "bold",
            }}
          >
            Vérifier à nouveau mon paiement
          </button>
        </div>
      </div>
    );
  }

  // ===================================================
  // 24. INTERFACE ORIGINALE
  // ===================================================

  return (

    <div className={styles.container2}>

      <div className={styles.blackBox}>

        <h1 className={styles.title2}>
          Mon espace médical
        </h1>

        {/* ============================================
            NAVIGATION DES SECTIONS
        ============================================ */}

        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 25,
          }}
        >

          <button
            type="button"
            onClick={() => {
              setSectionActive("consultations");
              setSelectedConsultation(null);
              setSelectedReponse(null);
              setResultatsRecherche(null);
              setMessage(null);
            }}
            style={{
              padding: "12px 18px",
              borderRadius: 7,
              border: "none",
              cursor: "pointer",
              backgroundColor:
                sectionActive === "consultations"
                  ? "#1672b8"
                  : "#444",
              color: "white",
              fontWeight: "bold",
            }}
          >
            Mes consultations
          </button>

          <button
            type="button"
            onClick={() => {
              setSectionActive("cpn");
              setSelectedConsultation(null);
              setSelectedReponse(null);
              setMessage(null);
            }}
            style={{
              padding: "12px 18px",
              borderRadius: 7,
              border: "none",
              cursor: "pointer",
              backgroundColor:
                sectionActive === "cpn"
                  ? "#1672b8"
                  : "#444",
              color: "white",
              fontWeight: "bold",
            }}
          >
            <FaBaby style={{ marginRight: 7 }} />
            Suivi prénatal CPN
          </button>

        </div>

        {/* ============================================
            SECTION CONSULTATIONS ORDINAIRES
        ============================================ */}

        {sectionActive === "consultations" && (

          <>

            <h2>Mes consultations médicales</h2>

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
                onChange={e =>
                  setRechercheFicheNumero(e.target.value)
                }
                onKeyDown={e => {
                  if (e.key === "Enter") rechercherFiche();
                }}
                style={{
                  padding: 10,
                  fontSize: 16,
                  flex: 1,
                  minWidth: 0,
                  color: "black",
                  border: "1px solid #ccc",
                  borderRadius: "5px 0 0 5px",
                }}
              />

              <button
                type="button"
                onClick={rechercherFiche}
                disabled={loading}
                style={{
                  padding: "10px 15px",
                  backgroundColor: "#007bff",
                  color: "white",
                  border: "none",
                  borderRadius: "0 5px 5px 0",
                  cursor: "pointer",
                }}
              >
                {loading ? <FaSpinner /> : <FaSearch />}
              </button>

            </div>

            {resultatsRecherche !== null && (

              <button
                type="button"
                onClick={() => {
                  setResultatsRecherche(null);
                  setRechercheFicheNumero("");
                  setMessage(null);
                }}
                style={{
                  padding: "8px 12px",
                  marginBottom: 15,
                  cursor: "pointer",
                }}
              >
                Afficher toutes mes consultations
              </button>

            )}

            {loading && (
              <p>Chargement des fiches...</p>
            )}

            {message && (
              <p style={{
                color: "#ff7777",
                marginBottom: 15,
              }}>
                {message}
              </p>
            )}

            {!loading &&
              consultationsAffichees.length === 0 && (
                <p>
                  Aucune consultation médicale disponible.
                </p>
              )}

            <ul className={styles.list2}>

              {consultationsAffichees.map(consultation => (

                <li
                  key={consultation.id}
                  className={styles.listItem2}
                  style={{
                    backgroundColor:
                      consultation.statut === "NON"
                        ? "#FC0909"
                        : "#2D5DFA",
                    color: "white",
                    fontWeight: "bold",
                    cursor: "pointer",
                    marginBottom: 5,
                  }}
                  onClick={() =>
                    selectionnerConsultation(consultation)
                  }
                >
                  {consultation.ficheNumero}
                  {" ("}
                  {consultation.specialite}
                  {")"}
                </li>

              ))}

            </ul>

          </>

        )}

        {/* ============================================
            SECTION SUIVI CPN
        ============================================ */}

        {sectionActive === "cpn" && (

          <>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 15,
                flexWrap: "wrap",
                marginBottom: 20,
              }}
            >

              <h2>
                <FaBaby style={{ marginRight: 8 }} />
                Mon suivi prénatal
              </h2>

              <button
                type="button"
                onClick={demarrerNouvelleGrossesse}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "12px 16px",
                  backgroundColor: "#198754",
                  color: "white",
                  border: "none",
                  borderRadius: 7,
                  cursor: "pointer",
                  fontWeight: "bold",
                }}
              >
                <FaPlus />
                Démarrer une nouvelle grossesse
              </button>

            </div>

            <p style={{
              marginBottom: 20,
              lineHeight: 1.7,
            }}>
              Retrouvez ici les consultations prénatales de
              chacune de vos grossesses. Chaque grossesse possède
              son propre historique médical.
            </p>

            {grossesses.length === 0 ? (

              <div
                style={{
                  padding: 25,
                  backgroundColor: "rgba(255,255,255,0.08)",
                  borderRadius: 10,
                  textAlign: "center",
                }}
              >

                <FaBaby
                  size={40}
                  style={{
                    color: "#65b5ed",
                    marginBottom: 15,
                  }}
                />

                <h3>Aucune grossesse enregistrée</h3>

                <p>
                  Vous n'avez pas encore enregistré de consultation
                  prénatale.
                </p>

                <button
                  type="button"
                  onClick={demarrerNouvelleGrossesse}
                  style={{
                    marginTop: 15,
                    padding: "12px 18px",
                    backgroundColor: "#198754",
                    color: "white",
                    border: "none",
                    borderRadius: 7,
                    cursor: "pointer",
                    fontWeight: "bold",
                  }}
                >
                  Commencer mon CPN1
                </button>

              </div>

            ) : (

              <div
                style={{
                  display: "grid",
                  gap: 20,
                }}
              >

                {grossesses.map((grossesse, index) => {

                  const cpn1 = trouverConsultationTrimestre(
                    grossesse,
                    "Premier"
                  );

                  const cpn2 = trouverConsultationTrimestre(
                    grossesse,
                    "Deuxième"
                  );

                  const cpn3 = trouverConsultationTrimestre(
                    grossesse,
                    "Troisième"
                  );

                  const prochain = prochainTrimestre(grossesse);

                  const estOuverte =
                    grossesseSelectionnee === grossesse.grossesseId;

                  return (

                    <div
                      key={grossesse.grossesseId}
                      style={{
                        backgroundColor: "white",
                        color: "#222",
                        padding: 20,
                        borderRadius: 10,
                        border: "1px solid #ddd",
                      }}
                    >

                      {/* EN-TÊTE GROSSESSE */}

                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                          flexWrap: "wrap",
                          marginBottom: 15,
                        }}
                      >

                        <div>

                          <h3 style={{
                            color: "#1672b8",
                            marginBottom: 5,
                          }}>
                            <FaBaby style={{ marginRight: 7 }} />
                            Grossesse {index + 1}
                          </h3>

                          <small style={{ color: "#666" }}>
                            Dernière consultation :{" "}
                            {formaterDate(
                              grossesse.consultations
                                .map(c => c.dateEnregistrement || "")
                                .filter(Boolean)
                                .sort()
                                .reverse()[0] || ""
                            )}
                          </small>

                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setGrossesseSelectionnee(
                              estOuverte
                                ? null
                                : grossesse.grossesseId
                            )
                          }
                          style={{
                            padding: "9px 13px",
                            backgroundColor: "#1672b8",
                            color: "white",
                            border: "none",
                            borderRadius: 5,
                            cursor: "pointer",
                          }}
                        >
                          {estOuverte
                            ? "Masquer les détails"
                            : "Voir les détails"}
                        </button>

                      </div>

                      {/* PROGRESSION */}

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "repeat(auto-fit, minmax(150px, 1fr))",
                          gap: 12,
                        }}
                      >

                        {TRIMESTRES.map(trimestre => {

                          const consultation =
                            trouverConsultationTrimestre(
                              grossesse,
                              trimestre
                            );

                          

                          return (

                            <div
                              key={trimestre}
                              style={{
                                padding: 15,
                                borderRadius: 8,
                                border: consultation
                                  ? "1px solid #198754"
                                  : "1px solid #ddd",
                                backgroundColor: consultation
                                  ? "#e9f7ef"
                                  : "#f5f5f5",
                              }}
                            >

                              <div style={{
                                fontWeight: "bold",
                                marginBottom: 10,
                              }}>
                                {getTrimestreLabel(trimestre)}
                              </div>

                              {consultation ? (

                                <>

                                  <div style={{
                                    color: "#198754",
                                    fontSize: 13,
                                    marginBottom: 8,
                                  }}>
                                    <FaCheckCircle
                                      style={{ marginRight: 5 }}
                                    />
                                    Enregistré
                                  </div>

                                  <div style={{
                                    fontSize: 12,
                                    marginBottom: 10,
                                  }}>
                                    {consultation.ficheNumero}
                                  </div>

                                  <div style={{
                                    color:
                                      consultation.statut === "NON"
                                        ? "#dc3545"
                                        : "#198754",
                                    fontWeight: "bold",
                                    fontSize: 12,
                                  }}>
                                    {consultation.statut === "NON"
                                      ? "En attente du médecin"
                                      : "Réponse disponible"}
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      ouvrirResultatsCPN(consultation)
                                    }
                                    style={{
                                      width: "100%",
                                      marginTop: 10,
                                      padding: 9,
                                      backgroundColor: "#1672b8",
                                      color: "white",
                                      border: "none",
                                      borderRadius: 5,
                                      cursor: "pointer",
                                    }}
                                  >
                                    Voir les résultats
                                  </button>

                                </>

                              ) : (

                                <div style={{
                                  color: "#777",
                                  fontSize: 13,
                                }}>
                                  <FaClock
                                    style={{ marginRight: 5 }}
                                  />
                                  En attente
                                </div>

                              )}

                            </div>

                          );

                        })}

                      </div>

                      {/* ACTION POUR LE PROCHAIN TRIMESTRE */}

                      {prochain && (

                        <div
                          style={{
                            marginTop: 18,
                            padding: 15,
                            backgroundColor: "#eef6fc",
                            borderRadius: 7,
                          }}
                        >

                          <p style={{
                            color: "#174c73",
                            marginBottom: 10,
                          }}>
                            Prochaine étape :{" "}
                            <strong>
                              {getTrimestreLabel(prochain)}
                            </strong>
                          </p>

                          <button
                            type="button"
                            onClick={() =>
                              continuerGrossesse(
                                grossesse,
                                prochain
                              )
                            }
                            style={{
                              padding: "11px 16px",
                              backgroundColor: "#198754",
                              color: "white",
                              border: "none",
                              borderRadius: 6,
                              cursor: "pointer",
                              fontWeight: "bold",
                            }}
                          >
                            {prochain === "Deuxième"
                              ? "Effectuer le CPN2"
                              : prochain === "Troisième"
                              ? "Effectuer le CPN3"
                              : "Commencer le CPN1"}
                          </button>

                        </div>

                      )}

                      {!prochain && (

                        <p style={{
                          marginTop: 18,
                          color: "#198754",
                          fontWeight: "bold",
                        }}>
                          <FaCheckCircle
                            style={{ marginRight: 7 }}
                          />
                          Les trois trimestres sont enregistrés.
                        </p>

                      )}

                      {/* DÉTAILS DES CONSULTATIONS */}

                      {estOuverte && (

                        <div style={{
                          marginTop: 20,
                          borderTop: "1px solid #ddd",
                          paddingTop: 15,
                        }}>

                          <h4 style={{
                            marginBottom: 12,
                            color: "#1672b8",
                          }}>
                            Historique de cette grossesse
                          </h4>

                          {[cpn1, cpn2, cpn3]
                            .filter(
                              (consultation): consultation is Consultation =>
                                Boolean(consultation)
                            )
                            .map(consultation => (

                              <div
                                key={consultation.id}
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: 10,
                                  flexWrap: "wrap",
                                  padding: 12,
                                  marginBottom: 8,
                                  backgroundColor: "#f7f7f7",
                                  borderRadius: 6,
                                }}
                              >

                                <div>

                                  <strong>
                                    {getTrimestreLabel(
                                      consultation.trimeestre
                                    )}
                                  </strong>

                                  <div style={{
                                    fontSize: 12,
                                    color: "#666",
                                    marginTop: 5,
                                  }}>
                                    {consultation.ficheNumero}
                                  </div>

                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    ouvrirResultatsCPN(consultation)
                                  }
                                  style={{
                                    padding: "8px 12px",
                                    backgroundColor: "#1672b8",
                                    color: "white",
                                    border: "none",
                                    borderRadius: 5,
                                    cursor: "pointer",
                                  }}
                                >
                                  Consulter
                                </button>

                              </div>

                            ))}

                        </div>

                      )}

                    </div>

                  );

                })}

              </div>

            )}

          </>

        )}

      </div>

      {/* ================================================
          FICHE MÉDICALE SÉLECTIONNÉE
      ================================================ */}

      {selectedConsultation && (

        <div className={styles.card2}>

          <h2 className={styles.cardTitle2}>
            Fiche médicale numéro :{" "}
            {selectedConsultation.ficheNumero}
          </h2>

          {selectedConsultation.specialite === "CPN" && (

            <div style={{
              padding: 12,
              backgroundColor: "#e9f7ef",
              color: "#176b3a",
              borderRadius: 7,
              marginBottom: 20,
            }}>

              <strong>
                Suivi prénatal —{" "}
                {getTrimestreLabel(
                  selectedConsultation.trimeestre
                )}
              </strong>

            </div>

          )}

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

                  if (typeof value === "object") {
                    return null;
                  }

                  return (

                    <tr key={key}>

                      <td>
    {key === "createdAt"
        ? "Date d'enregistrement"
        : fieldLabels[key] || key}
</td>

<td>
    {key === "dateEnregistrement" || key === "createdAt"
        ? formaterDate(String(value))
        : String(value)}
</td>

                    </tr>

                  );

                }
              )}

            </tbody>

          </table>

          {/* HISTORIQUE */}

          <div style={{ marginTop: 30 }}>

            <h3>Historique des réponses</h3>

            {historiqueLoading ? (

              <p>Chargement des réponses...</p>

            ) : historique.length === 0 ? (

              <p>Aucune réponse pour le moment.</p>

            ) : (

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
                  </tr>
                </thead>

                <tbody>

                  {historique.map((entry, index) => (

                    <tr key={index}>

                      <td>{index + 1}</td>

                      <td>
                        {formaterDate(entry.date)}
                      </td>

                      <td
                        style={{
                          cursor: "pointer",
                          color: "#007bff",
                          textDecoration: "underline",
                        }}
                        onClick={() =>
                          selectionnerReponse(entry)
                        }
                      >
                        Consulter la réponse
                      </td>

                      <td>

                        {entry.ordonnance?.trim() ? (

                          <button
                            type="button"
                            onClick={() =>
                              telechargerOrdonnance(entry)
                            }
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 7,
                              padding: "8px 12px",
                              backgroundColor: "#1672b8",
                              color: "white",
                              border: "none",
                              borderRadius: 5,
                              cursor: "pointer",
                              fontWeight: "bold",
                            }}
                          >
                            <FaFilePdf />
                            Télécharger l'ordonnance
                          </button>

                        ) : (

                          "Aucune ordonnance"

                        )}

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            )}

          </div>

          {/* RÉPONSE SÉLECTIONNÉE */}

          {selectedReponse && (

            <div
              ref={reponseRef}
              className={styles.card2}
              style={{
                marginTop: 20,
                scrollMarginTop: "25px",
              }}
            >

              <h3>Réponse de votre médecin</h3>

              <p>
                <strong>Date :</strong>{" "}
                {formaterDate(selectedReponse.date)}
              </p>

              <div style={{ marginTop: 15 }}>

                <h4>Réponse médicale</h4>

                <p style={{ whiteSpace: "pre-wrap" }}>
                  {selectedReponse.reponse}
                </p>

              </div>

              {/* ORDONNANCE */}

              <div style={{ marginTop: 20 }}>

                <h4>Ordonnance médicale</h4>

                {selectedReponse.ordonnance?.trim() ? (

                  <>

                    <div
                      style={{
                        backgroundColor: "#fff",
                        color: "#222",
                        padding: 20,
                        border: "1px solid #ddd",
                        borderRadius: 6,
                        whiteSpace: "pre-wrap",
                        lineHeight: 1.8,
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
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        marginTop: 12,
                        padding: "10px 16px",
                        backgroundColor: "#1672b8",
                        color: "white",
                        border: "none",
                        borderRadius: 5,
                        cursor: "pointer",
                        fontWeight: "bold",
                      }}
                    >
                      <FaFilePdf />
                      Télécharger l'ordonnance en PDF
                    </button>

                  </>

                ) : (

                  <p>Aucune ordonnance disponible.</p>

                )}

              </div>

              {/* SUIVI MÉDICAL */}

              <div style={{ marginTop: 25 }}>

                <h4></h4>

                {!selectedReponse.suivi ||
                selectedReponse.suivi.length === 0 ? (

                  <p></p>

                ) : (

                  <table
                    className={styles.table2}
                    style={{
                      width: "100%",
                      marginTop: 10,
                      backgroundColor: "white",
                    }}
                  >

                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Résultat</th>
                        <th>Commentaire</th>
                      </tr>
                    </thead>

                    <tbody>

                      {selectedReponse.suivi.map(
                        (suiviItem, i) => (

                          <tr key={i}>

                            <td>
                              {formaterDate(suiviItem.date)}
                            </td>

                            <td>

                              {suiviItem.resultat1}

                              {suiviItem.resultat2 && (

                                <div>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      ouvrirImage(
                                        suiviItem.resultat2
                                      )
                                    }
                                    style={{
                                      marginTop: 5,
                                      color: "#007bff",
                                      cursor: "pointer",
                                      border: "none",
                                      background: "none",
                                      textDecoration: "underline",
                                    }}
                                  >
                                    Voir l'image
                                  </button>

                                </div>

                              )}

                            </td>

                            <td>
                              {suiviItem.commentaire || "—"}
                            </td>

                          </tr>

                        )
                      )}

                    </tbody>

                  </table>

                )}

              </div>

              <button
                type="button"
                onClick={() => setSelectedReponse(null)}
                style={{ marginTop: 15 }}
              >
                Fermer
              </button>

            </div>

          )}

          {/* MESSAGERIE AVEC LE MÉDECIN RESPONSABLE */}
          <div
            style={{
              marginTop: 30,
              padding: 18,
              border: "1px solid #d8e3ed",
              borderRadius: 10,
              backgroundColor: "#f8fbff",
              color: "#333",
            }}
          >
            <h3 style={{ color: "#1672b8", marginBottom: 8 }}>
              <FaComments style={{ marginRight: 8 }} />
              Communication avec votre médecin
            </h3>

            {!selectedConsultation.medecinResponsable ? (
              <p style={{ marginTop: 8 }}>
                La messagerie sera disponible dès que votre fiche sera attribuée à un médecin.
              </p>
            ) : (
              <>
                <p style={{ marginBottom: 12, color: "#555" }}>
                  Vous échangez avec le médecin responsable de cette fiche.
                </p>

                <div
                  style={{
                    maxHeight: 360,
                    overflowY: "auto",
                    padding: 12,
                    backgroundColor: "white",
                    border: "1px solid #e2e8f0",
                    borderRadius: 8,
                    marginBottom: 12,
                  }}
                >
                  {chatLoading && chatMessages.length === 0 ? (
                    <p><FaSpinner /> Chargement des messages...</p>
                  ) : chatMessages.length === 0 ? (
                    <p style={{ color: "#777", textAlign: "center" }}>
                      Aucun message pour le moment. Vous pouvez commencer la discussion.
                    </p>
                  ) : (
                    chatMessages.map((msg, index) => {
                      const estMonMessage =
                        msg.auteurEmail?.toLowerCase() === user.email?.toLowerCase();
                      return (
                        <div
                          key={msg.id || `${msg.dateEnvoi || "message"}-${index}`}
                          style={{
                            display: "flex",
                            justifyContent: estMonMessage ? "flex-end" : "flex-start",
                            marginBottom: 10,
                          }}
                        >
                          <div
                            style={{
                              maxWidth: "85%",
                              padding: "10px 13px",
                              borderRadius: 10,
                              backgroundColor: estMonMessage ? "#d9efff" : "#edf0f3",
                              overflowWrap: "anywhere",
                            }}
                          >
                            <div style={{ fontSize: 11, fontWeight: "bold", marginBottom: 5 }}>
                              {estMonMessage ? "Vous" : "Votre médecin"}
                            </div>
                            <div style={{ whiteSpace: "pre-wrap" }}>{msg.contenu}</div>
                            <div style={{ fontSize: 10, color: "#666", marginTop: 6, textAlign: "right" }}>
                              {msg.dateEnvoi
                                ? new Date(msg.dateEnvoi).toLocaleString("fr-FR")
                                : ""}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {chatErreur && (
                  <p style={{ color: "#c62828", marginBottom: 10 }}>{chatErreur}</p>
                )}

                <textarea
                  value={chatContenu}
                  onChange={e => setChatContenu(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      envoyerMessageChat();
                    }
                  }}
                  placeholder="Écrivez votre message..."
                  rows={3}
                  maxLength={3000}
                  style={{
                    width: "100%",
                    padding: 12,
                    border: "1px solid #ccc",
                    borderRadius: 7,
                    resize: "vertical",
                    color: "#222",
                    backgroundColor: "white",
                    boxSizing: "border-box",
                  }}
                />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 8 }}>
                  <small style={{ color: "#777" }}>Entrée pour envoyer · Maj + Entrée pour aller à la ligne</small>
                  <button
                    type="button"
                    onClick={envoyerMessageChat}
                    disabled={!chatContenu.trim() || chatEnvoi}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "10px 16px",
                      border: "none",
                      borderRadius: 6,
                      backgroundColor: !chatContenu.trim() || chatEnvoi ? "#9bbbd2" : "#1672b8",
                      color: "white",
                      cursor: !chatContenu.trim() || chatEnvoi ? "not-allowed" : "pointer",
                    }}
                  >
                    {chatEnvoi ? <FaSpinner /> : <FaComments />}
                    {chatEnvoi ? "Envoi..." : "Envoyer"}
                  </button>
                </div>
              </>
            )}
          </div>

        </div>

      )}

      {/* ================================================
          MODAL IMAGE
      ================================================ */}

      {isModalOpen && imageUrl && (

        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0,0,0,0.8)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
            padding: 20,
          }}
          onClick={() => setIsModalOpen(false)}
        >

          <img
            src={imageUrl}
            alt="Document médical"
            style={{
              maxWidth: "95%",
              maxHeight: "90%",
              borderRadius: 10,
              backgroundColor: "white",
            }}
            onClick={e => e.stopPropagation()}
          />

          <button
            type="button"
            onClick={() => setIsModalOpen(false)}
            style={{
              position: "absolute",
              top: 20,
              right: 20,
              padding: 10,
              cursor: "pointer",
            }}
          >
            Fermer
          </button>

        </div>

      )}

    </div>

  );

}
