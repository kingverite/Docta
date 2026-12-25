import styles from "@/styles/Form.module.css";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";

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
  FaBaby,
  FaCheckCircle,
  FaClock,
  FaComments,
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

// =====================================================
// TYPES
// =====================================================

type Trimestre = "Premier" | "Deuxième" | "Troisième";

interface Consultation {
  username?: string;
  email: string;
  ficheNumero: string;
  id: string;

  age?: number;
  specialite: string;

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

  statut?: string;

  grossesseId?: string;
  trimeestre?: Trimestre;

  dateEnregistrement?: string;

  medecinResponsable?: string;
  dateAttribution?: unknown;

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
  email: string;
  patient: string;
  consultations: Consultation[];
}

// =====================================================
// LIBELLÉS DES CHAMPS
// =====================================================

const fieldLabels: Record<string, string> = {

  // Informations générales

  username: "Nom du patient",
  email: "Adresse e-mail",
  age: "Âge",
  sexe: "Sexe",
  pays: "Pays",
  ville: "Ville",

  // Consultations ordinaires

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
  allergies: "Allergies",
  conseil: "Conseils",

  // CPN1

  dateregle: "Date des dernières règles",
  grossesseRisque: "Grossesse à risque",
  precisionRisque: "Précisions sur le risque",
  ecographie: "Échographie",
  parlerEco: "Informations échographiques",
  maladiePrexistante: "Maladie préexistante",
  detailMaladie: "Détails de la maladie",
  autreMaladie: "Autre maladie",
  autreMaladie2: "Précisions sur l'autre maladie",

  // CPN2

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

  // CPN3

  diabete2: "Diabète",
  diabete: "Précisions sur le diabète",

  gonflementPied: "Gonflement des pieds",
  gonflementPieds: "Précisions sur le gonflement",

  examen: "Examens médicaux",
  examens: "Précisions sur les examens",

  trimeestre: "Trimestre",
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
// COMPOSANT PRINCIPAL
// =====================================================

export default function Urgence2() {

  const router = useRouter();

  // ===================================================
  // ÉTATS
  // ===================================================

  const [consultations, setConsultations] =
    useState<Consultation[]>([]);

  const [resultatsRecherche, setResultatsRecherche] =
    useState<Consultation[] | null>(null);

  const [selectedConsultation, setSelectedConsultation] =
    useState<Consultation | null>(null);

  // Patient ouvert dans la liste : les fiches sont affichées après sélection.
  const [patientSelectionneEmail, setPatientSelectionneEmail] =
    useState<string | null>(null);

  const [historique, setHistorique] =
    useState<Reponse[]>([]);

  const [selectedReponse, setSelectedReponse] =
    useState<Reponse | null>(null);

  const [reponse, setReponse] = useState("");
  // ==========================================
// ÉTATS DU CHAT MÉDECIN-PATIENT
// ==========================================

const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

const [chatContenu, setChatContenu] = useState("");

const [chatOuvert, setChatOuvert] = useState(false);

const [chatLoading, setChatLoading] = useState(false);

const [chatEnvoi, setChatEnvoi] = useState(false);

const [chatErreur, setChatErreur] = useState("");

  const [ordonnance, setOrdonnance] = useState("");

  const [rechercheFicheNumero, setRechercheFicheNumero] =
    useState("");

  const [loading, setLoading] = useState(false);
  const [loadingPage, setLoadingPage] = useState(true);

  const [loadingHistorique, setLoadingHistorique] =
    useState(false);

  const [message, setMessage] = useState("");

  const [medecinEmail, setMedecinEmail] = useState("");

  const [roleUtilisateur, setRoleUtilisateur] =
    useState("");

  const [specialitesMedecin, setSpecialitesMedecin] =
    useState<string[]>([]);

  const [modifIndex, setModifIndex] =
    useState<number | null>(null);

  const [sectionActive, setSectionActive] = useState<
    "consultations" | "cpn"
  >("consultations");

  const [grossesseSelectionnee, setGrossesseSelectionnee] =
    useState<string | null>(null);

  const [imageUrl, setImageUrl] =
    useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] =
    useState(false);

  const formRef = useRef<HTMLDivElement>(null);
  const reponseRef = useRef<HTMLDivElement>(null);

  const statut = "consultation";

  const estAdmin = roleUtilisateur === "admin";

  // ===================================================
  // TOKEN FIREBASE
  // ===================================================

  const getToken = useCallback(async (): Promise<string> => {

    const auth = getClientAuth();

    const user = auth.currentUser;

    if (!user) {
      throw new Error("Utilisateur non connecté.");
    }

    return await user.getIdToken();

  }, []);

  // ===================================================
  // CHARGEMENT DES CONSULTATIONS
  // ===================================================

  const chargerConsultations = useCallback(async () => {

    try {

      const token = await getToken();

      const response = await axios.get<Consultation[]>(
        "/api/apiAffichageDocta",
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
        "Erreur chargement consultations :",
        error
      );

      if (axios.isAxiosError(error)) {

        setMessage(
          error.response?.data?.error ||
          "Erreur lors de la récupération des consultations."
        );

      } else {

        setMessage(
          "Erreur lors de la récupération des consultations."
        );

      }

    }

  }, [getToken]);

  // ===================================================
  // AUTHENTIFICATION ET IDENTIFICATION
  // ===================================================

  useEffect(() => {

    const auth = getClientAuth();

    let actif = true;

    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {

        if (!actif) return;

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

            setMessage("Compte utilisateur introuvable.");

            return;

          }

          const userData = userSnap.data();

          const role = userData.statut;

          if (
            role !== "admin" &&
            role !== "medecin"
          ) {

            setMessage(
              "Vous n'avez pas accès à cette page."
            );

            return;

          }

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

  // ===================================================
  // RECHERCHE D'UNE FICHE
  // ===================================================

  const rechercherFiche = async () => {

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

        setResultatsRecherche([]);

        setMessage(
          "Aucune fiche médicale ne correspond à ce numéro."
        );

        return;

      }

      if (response.status === 403) {

        setResultatsRecherche([]);

        setMessage(
          "Cette fiche n'est pas accessible avec vos autorisations."
        );

        return;

      }

      if (response.status === 401) {

        setResultatsRecherche([]);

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

        setResultatsRecherche([]);

        setMessage(
          "Une erreur est survenue pendant la recherche."
        );

        return;

      }

      setResultatsRecherche(response.data);

      if (response.data.length === 0) {

        setMessage(
          "Aucune consultation disponible pour ce numéro."
        );

      }

    } catch (error: unknown) {

      console.error(
        "Erreur recherche fiche :",
        error
      );

      setResultatsRecherche([]);

      setMessage(
        "Impossible d'effectuer la recherche. Vérifiez votre connexion."
      );

    } finally {

      setLoading(false);

    }

  };

  // ===================================================
  // RÉINITIALISER LA LISTE
  // ===================================================

  const reinitialiserListe = async () => {

    setRechercheFicheNumero("");

    setSelectedConsultation(null);

    setPatientSelectionneEmail(null);

    setHistorique([]);

    setSelectedReponse(null);

    setReponse("");

    setOrdonnance("");

    setModifIndex(null);

    setResultatsRecherche(null);

    setGrossesseSelectionnee(null);

    setMessage("");

    await chargerConsultations();

  };

  // ===================================================
  // HISTORIQUE DES RÉPONSES
  // ===================================================

  const fetchHistorique = async (
    ficheNumero: string
  ) => {

    try {

      setLoadingHistorique(true);

      setHistorique([]);

      setSelectedReponse(null);

      const token = await getToken();

      const response = await axios.get<Reponse[]>(
        "/api/apiHistoriqueDocta",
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

    } catch (error: unknown) {

      console.error(
        "Erreur récupération historique :",
        error
      );

      setHistorique([]);

      if (axios.isAxiosError(error)) {

        setMessage(
          error.response?.data?.error ||
          "Impossible de récupérer l'historique."
        );

      } else {

        setMessage(
          "Impossible de récupérer l'historique."
        );

      }

    } finally {

      setLoadingHistorique(false);

    }

  };

  // ===================================================
  // SÉLECTION D'UNE CONSULTATION
  // ===================================================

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

  // ===================================================
  // AUTORISATIONS DU MÉDECIN
  // ===================================================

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
      specialite =>
        specialite.toLowerCase() ===
        selectedConsultation.specialite?.trim().toLowerCase()
    )
  );

  const peutRepondre = Boolean(
    roleUtilisateur === "medecin" &&
    specialiteAutorisee &&
    (!ficheAttribuee || estResponsable)
  );

  // ===================================================
  // CHAT MÉDECIN-PATIENT
  // ===================================================

  const initialiserChat = useCallback(async () => {
    if (
      roleUtilisateur !== "medecin" ||
      !selectedConsultation ||
      !selectedConsultation.medecinResponsable ||
      selectedConsultation.medecinResponsable.toLowerCase() !== medecinEmail.toLowerCase()
    ) {
      setChatOuvert(false);
      setChatMessages([]);
      setChatContenu("");
      return;
    }

    try {
      setChatLoading(true);
      setChatErreur("");
      const token = await getToken();

      await axios.post(
        "/api/apiChatInitialiser",
        { ficheNumero: selectedConsultation.ficheNumero },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setChatOuvert(true);
    } catch (error: unknown) {
      setChatOuvert(false);
      if (axios.isAxiosError(error)) {
        setChatErreur(
          error.response?.data?.error ||
          "Impossible d'ouvrir la conversation."
        );
      } else {
        setChatErreur("Impossible d'ouvrir la conversation.");
      }
    } finally {
      setChatLoading(false);
    }
  }, [roleUtilisateur, selectedConsultation, medecinEmail, getToken]);

  const chargerMessagesChat = useCallback(async () => {
    if (!selectedConsultation || !chatOuvert) return;

    try {
      const token = await getToken();
      const response = await axios.get(
        "/api/apiChatMessagesDocta",
        {
          params: { ficheNumero: selectedConsultation.ficheNumero },
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setChatMessages(
        Array.isArray(response.data?.messages) ? response.data.messages : []
      );
    } catch (error) {
      console.error("Erreur chargement des messages du chat :", error);
    }
  }, [selectedConsultation, chatOuvert, getToken]);

  const envoyerMessageChat = async () => {
    if (
      !selectedConsultation ||
      !chatContenu.trim() ||
      chatEnvoi ||
      !chatOuvert
    ) return;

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
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setChatContenu("");
      await chargerMessagesChat();
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setChatErreur(
          error.response?.data?.error ||
          "Impossible d'envoyer le message."
        );
      } else {
        setChatErreur("Impossible d'envoyer le message.");
      }
    } finally {
      setChatEnvoi(false);
    }
  };

  // Le médecin responsable initialise le chat.
// Un autre médecin autorisé peut seulement lire une conversation existante.
useEffect(() => {
  if (roleUtilisateur !== "medecin" || !selectedConsultation) {
    setChatOuvert(false);
    setChatMessages([]);
    setChatContenu("");
    setChatErreur("");
    return;
  }

  setChatMessages([]);
  setChatContenu("");
  setChatErreur("");

  if (estResponsable) {
    initialiserChat();
  } else {
    // Ne jamais initialiser une conversation depuis le compte d'un consultant.
    // L'API de lecture vérifie les droits et l'existence du chat.
    setChatOuvert(true);
  }
}, [roleUtilisateur, selectedConsultation?.ficheNumero, estResponsable, initialiserChat]);

// Actualisation des messages toutes les cinq secondes.
  useEffect(() => {
    if (!chatOuvert) return;

    chargerMessagesChat();
    const intervalle = setInterval(() => {
      chargerMessagesChat();
    }, 5000);

    return () => clearInterval(intervalle);
  }, [chatOuvert, chargerMessagesChat]);

  // ===================================================
  // ENVOI OU MODIFICATION D'UNE RÉPONSE
  // ===================================================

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

      await fetchHistorique(
        selectedConsultation.ficheNumero
      );

      await chargerConsultations();

      const responsable =
        response.data.medecinResponsable ||
        medecinEmail;

      setSelectedConsultation(previous =>
        previous
          ? {
              ...previous,
              medecinResponsable: responsable,
            }
          : null
      );

    } catch (error: unknown) {

      console.error(
        "Erreur lors de l'envoi :",
        error
      );

      if (axios.isAxiosError(error)) {

        setMessage(
          error.response?.data?.error ||
          "Erreur lors de l'enregistrement."
        );

      } else {

        setMessage(
          "Erreur lors de l'enregistrement."
        );

      }

    } finally {

      setLoading(false);

    }

  };

  // ===================================================
  // MODIFICATION D'UNE RÉPONSE
  // ===================================================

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

  // ===================================================
  // ANNULER LA MODIFICATION
  // ===================================================

  const handleAnnulerModification = () => {

    setReponse("");

    setOrdonnance("");

    setModifIndex(null);

    setMessage("");

  };

  // ===================================================
  // SÉLECTION D'UNE RÉPONSE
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
  // FORMATAGE DES DATES
  // ===================================================

  const formaterDate = (date: string | Date | null | undefined): string => {
  if (!date) return "Date inconnue";

  const d = date instanceof Date ? date : new Date(date);

  if (Number.isNaN(d.getTime())) return "Date invalide";

  const jour = String(d.getDate()).padStart(2, "0");
  const mois = String(d.getMonth() + 1).padStart(2, "0");
  const annee = d.getFullYear();

  return `${jour}/${mois}/${annee}`;
};

  // ===================================================
  // GROUPEMENT DES CONSULTATIONS CPN
  // ===================================================

  const consultationsActuelles =
    resultatsRecherche !== null
      ? resultatsRecherche
      : consultations;

  const grossesses = useMemo<Grossesse[]>(() => {

    const cpnConsultations =
      consultationsActuelles.filter(
        consultation =>
          consultation.specialite?.trim().toLowerCase() === "cpn" &&
          Boolean(consultation.grossesseId)
      );

    const groupes = new Map<string, Consultation[]>();

    cpnConsultations.forEach(consultation => {

      const grossesseId = consultation.grossesseId!;

      const cle =
        `${consultation.email.toLowerCase()}_${grossesseId}`;

      if (!groupes.has(cle)) {
        groupes.set(cle, []);
      }

      groupes.get(cle)!.push(consultation);

    });

    return Array.from(groupes.entries())
      .map(([cle, consultationsGroupees]) => {

        consultationsGroupees.sort((a, b) => {

          return (
            TRIMESTRES.indexOf(a.trimeestre as Trimestre) -
            TRIMESTRES.indexOf(b.trimeestre as Trimestre)
          );

        });

        const premiere = consultationsGroupees[0];

        return {

          grossesseId: premiere.grossesseId || cle,

          email: premiere.email,

          patient:
            premiere.username ||
            premiere.email,

          consultations: consultationsGroupees,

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

  }, [consultationsActuelles]);

  // ===================================================
  // CONSULTATIONS ORDINAIRES
  // ===================================================

  const consultationsOrdinaires =
    consultationsActuelles.filter(
      consultation =>
        consultation.specialite?.trim().toLowerCase() !== "cpn"
    );

  // Regrouper les consultations ordinaires par patient, au lieu d'afficher
  // directement une ligne par fiche. L'e-mail sert de clé stable.
  const patientsOrdinaires = useMemo(() => {
    const groupes = new Map<string, Consultation[]>();

    consultationsOrdinaires.forEach(consultation => {
      const email = consultation.email?.trim().toLowerCase();
      if (!email) return;
      const groupe = groupes.get(email) || [];
      groupe.push(consultation);
      groupes.set(email, groupe);
    });

    return Array.from(groupes.entries()).map(([email, fiches]) => ({
      email,
      nom: fiches.find(f => f.username?.trim())?.username || email,
      fiches: fiches.sort((a, b) =>
        String(b.dateEnregistrement || "").localeCompare(
          String(a.dateEnregistrement || "")
        )
      ),
    })).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  }, [consultationsOrdinaires]);

  // Une fois le patient ouvert, afficher toutes ses fiches renvoyées par
  // l'API, y compris celles d'autres spécialités et les fiches CPN.
  const fichesPatientSelectionne = useMemo(() => {
    if (!patientSelectionneEmail) return [];
    return consultationsActuelles.filter(consultation =>
      consultation.email?.trim().toLowerCase() === patientSelectionneEmail
    ).sort((a, b) =>
      String(b.dateEnregistrement || "").localeCompare(
        String(a.dateEnregistrement || "")
      )
    );
  }, [consultationsActuelles, patientSelectionneEmail]);

  // ===================================================
  // RECHERCHE D'UN TRIMESTRE DANS UNE GROSSESSE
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
  // AFFICHAGE DES IMAGES
  // ===================================================

  const ouvrirImage = (url: string) => {

    setImageUrl(url);

    setIsModalOpen(true);

  };

  // ===================================================
  // PDF ORDONNANCE
  // ===================================================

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

      pdf.line(marge, y, 190, y);

      y += 16;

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

      informations.forEach(information => {

        const lignes = pdf.splitTextToSize(
          information,
          largeur
        );

        pdf.text(lignes, marge, y);

        y += lignes.length * 7 + 2;

      });

      y += 10;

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

      const lignesPrescription = pdf.splitTextToSize(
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

      pdf.line(130, y, 185, y);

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

      } catch (error) {

        console.warn(
          "Logo non chargé :",
          error
        );

      }

      pdf.save(
        `Ordonnance_${selectedConsultation.ficheNumero}.pdf`
      );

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

  // ===================================================
  // SÉLECTION D'UNE RÉPONSE CPN
  // ===================================================

  const ouvrirResultatsCPN = (
    consultation: Consultation
  ) => {

    setSectionActive("cpn");

    setGrossesseSelectionnee(
      consultation.grossesseId || null
    );

    handleSelectConsultation(consultation);

  };

  // ===================================================
  // CHARGEMENT
  // ===================================================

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

  // ===================================================
  // INTERFACE
  // ===================================================

  return (

    <div className={styles.container2}>

      {/* ============================================
          ESPACE PRINCIPAL
      ============================================ */}

      <div className={styles.blackBox}>

        <h1 className={styles.title2}>

          {estAdmin
            ? "Toutes les consultations"
            : "Espace médecin"}

        </h1>

        <p style={{
          color: "#003366",
          marginBottom: 15,
        }}>

          {estAdmin ? "Administrateur" : "Médecin"}
          {" : "}
          {medecinEmail}

        </p>

        {!estAdmin && (

          <p style={{
            color: "#003366",
            marginBottom: 15,
          }}>

            Mes spécialités :
            {" "}
            {specialitesMedecin.join(", ")}

          </p>

        )}

        {/* NAVIGATION */}

        <div style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          marginBottom: 25,
        }}>

          <button
            type="button"
            onClick={() => {
              setSectionActive("consultations");
              setSelectedConsultation(null);
              setPatientSelectionneEmail(null);
              setSelectedReponse(null);
              setMessage("");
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

            Consultations ordinaires

          </button>

          <button
            type="button"
            onClick={() => {
              setSectionActive("cpn");
              setSelectedConsultation(null);
              setPatientSelectionneEmail(null);
              setSelectedReponse(null);
              setMessage("");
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

            Consultations prénatales CPN

          </button>

        </div>

        {/* RECHERCHE */}

        <div style={{
          display: "flex",
          alignItems: "center",
          marginBottom: 15,
        }}>

          <input
            type="text"
            placeholder="Entrer le numéro de fiche..."
            value={rechercheFicheNumero}
            onChange={e =>
              setRechercheFicheNumero(e.target.value)
            }
            onKeyDown={e => {
              if (e.key === "Enter") {
                rechercherFiche();
              }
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

        <button
          type="button"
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

        {message && (

          <p style={{
            color: "#003366",
            marginBottom: 15,
            padding: 10,
            background: "rgba(255,255,255,0.08)",
            borderRadius: 6,
          }}>

            {message}

          </p>

        )}

        {/* ============================================
            CONSULTATIONS ORDINAIRES
        ============================================ */}

        {sectionActive === "consultations" && (

          <>

            <h2>Consultations médicales</h2>

            {patientsOrdinaires.length === 0 ? (

              <p style={{ color: "#003366" }}>
                Aucun patient n'a soumis de consultation ordinaire dans les données autorisées.
              </p>

            ) : (

              <div style={{ display: "grid", gap: 12 }}>
                {patientsOrdinaires.map(patient => {
                  const ouvert = patientSelectionneEmail === patient.email;
                  return (
                    <div
                      key={patient.email}
                      style={{
                        padding: 15,
                        border: ouvert ? "2px solid #1672b8" : "1px solid #d5dce5",
                        borderRadius: 9,
                        background: "white",
                        color: "#222",
                      }}
                    >
                      <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        flexWrap: "wrap",
                      }}>
                        <div>
                          <strong style={{ color: "#1672b8", fontSize: 16 }}>
                            {patient.nom}
                          </strong>
                          <div style={{ fontSize: 12, color: "#666", marginTop: 4 }}>
                            {patient.email}
                          </div>
                          <div style={{ fontSize: 13, marginTop: 5 }}>
                            {patient.fiches.length} fiche(s) dans cette liste
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPatientSelectionneEmail(
                            ouvert ? null : patient.email
                          )}
                          style={{
                            padding: "9px 13px",
                            background: "#1672b8",
                            color: "white",
                            border: 0,
                            borderRadius: 5,
                            cursor: "pointer",
                          }}
                        >
                          {ouvert ? "Masquer les fiches" : "Voir les fiches"}
                        </button>
                      </div>

                      {ouvert && (
                        <div style={{ marginTop: 14, borderTop: "1px solid #ddd", paddingTop: 12 }}>
                          <strong>Fiches de ce patient</strong>
                          {fichesPatientSelectionne.map(fiche => (
                            <div
                              key={fiche.id || fiche.ficheNumero}
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 10,
                                flexWrap: "wrap",
                                padding: 10,
                                marginTop: 8,
                                background: "#f4f7fa",
                                borderRadius: 6,
                              }}
                            >
                              <div>
                                <strong>{fiche.ficheNumero}</strong>
                                <div style={{ fontSize: 13, color: "#555" }}>
                                  Spécialité : {fiche.specialite || "Non précisée"}
                                </div>
                                <div style={{ fontSize: 12, color: fiche.medecinResponsable ? "#198754" : "#b45309" }}>
                                  {fiche.medecinResponsable
                                    ? `Attribuée à ${fiche.medecinResponsable}`
                                    : "Non attribuée"}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleSelectConsultation(fiche)}
                                style={{
                                  padding: "8px 12px",
                                  background: "#1672b8",
                                  color: "white",
                                  border: 0,
                                  borderRadius: 5,
                                  cursor: "pointer",
                                }}
                              >
                                Ouvrir la fiche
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

        {/* ============================================
            CONSULTATIONS CPN REGROUPÉES
        ============================================ */}

        {sectionActive === "cpn" && (

          <>

            <h2 style={{ marginBottom: 20 }}>

              <FaBaby style={{ marginRight: 8 }} />

              Suivi prénatal des patientes

            </h2>

            <p style={{
              marginBottom: 20,
              lineHeight: 1.7,
              color: "#003366",
            }}>

              Les consultations CPN sont regroupées par grossesse.
              Sélectionnez une période pour une grossesse donnée et répondre à chaque fiche.

            </p>

            {grossesses.length === 0 ? (

              <div style={{
                padding: 25,
                backgroundColor: "rgba(255,255,255,0.08)",
                borderRadius: 10,
                textAlign: "center",
              }}>

                <FaBaby
                  size={40}
                  style={{
                    color: "#65b5ed",
                    marginBottom: 15,
                  }}
                />

                <h3>Aucune consultation CPN disponible</h3>

              </div>

            ) : (

              <div style={{
                display: "grid",
                gap: 20,
              }}>

                {grossesses.map((grossesse, index) => {

                  const cpn1 =
                    trouverConsultationTrimestre(
                      grossesse,
                      "Premier"
                    );

                  const cpn2 =
                    trouverConsultationTrimestre(
                      grossesse,
                      "Deuxième"
                    );

                  const cpn3 =
                    trouverConsultationTrimestre(
                      grossesse,
                      "Troisième"
                    );

                  const estOuverte =
                    grossesseSelectionnee === grossesse.grossesseId;

                  return (

                    <div
                      key={`${grossesse.email}_${grossesse.grossesseId}`}
                      style={{
                        backgroundColor: "white",
                        color: "#222",
                        padding: 20,
                        borderRadius: 10,
                        border: "1px solid #ddd",
                      }}
                    >

                      {/* IDENTITÉ PATIENT */}

                      <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        flexWrap: "wrap",
                        marginBottom: 15,
                      }}>

                        <div>

                          <h3 style={{
                            color: "#1672b8",
                            marginBottom: 5,
                          }}>

                            <FaBaby style={{ marginRight: 7 }} />

                            Grossesse {index + 1}

                          </h3>

                          <strong>
                            {grossesse.patient}
                          </strong>

                          <div style={{
                            fontSize: 12,
                            color: "#666",
                            marginTop: 5,
                          }}>
                            {grossesse.email}
                          </div>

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

                      {/* LES TROIS TRIMESTRES */}

                      <div style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit, minmax(150px, 1fr))",
                        gap: 12,
                      }}>

                        {TRIMESTRES.map(trimestre => {

                          const consultation =
                            grossesse.consultations.find(
                              c => c.trimeestre === trimestre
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
                                      consultation.medecinResponsable
                                        ? "#198754"
                                        : "#dc3545",
                                    fontWeight: "bold",
                                    fontSize: 12,
                                  }}>

                                    {consultation.medecinResponsable
                                      ? "Médecin attribué"
                                      : "Non attribué"}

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

                                    Ouvrir la fiche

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

                                  Non enregistré

                                </div>

                              )}

                            </div>

                          );

                        })}

                      </div>

                      {/* HISTORIQUE DE LA GROSSESSE */}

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

                            Historique des consultations

                          </h4>

                          {[cpn1, cpn2, cpn3]
                            .filter(
                              (
                                consultation
                              ): consultation is Consultation =>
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

            Fiche médicale numéro :

            {" "}

            {selectedConsultation.ficheNumero}

          </h2>

          {selectedConsultation.specialite
            ?.trim()
            .toLowerCase() === "cpn" && (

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

          {/* MÉDECIN RESPONSABLE */}

          <div style={{
            background: "#eef5ff",
            padding: 15,
            borderRadius: 8,
            marginBottom: 20,
            color: "#123",
          }}>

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

          <div style={{ overflowX: "auto" }}>

            <table className={styles.table2}>

              <thead>

                <tr>
                  <th>Observations</th>
                  <th>Données</th>
                </tr>

              </thead>

              <tbody>
 {(() => {
    console.log(
      "DONNÉES DE LA FICHE :",
      selectedConsultation
    );

    return null;
  })()}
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
                        "createdAt",
                        "grossesseId",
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
                          {fieldLabels[key] || key}
                        </td>

                        <td>
                          {key === "dateEnregistrement"
  ? formaterDate(String(value))
  : String(value)}
                        </td>

                      </tr>

                    );

                  }
                )}

              </tbody>

            </table>

          </div>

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

              <div style={{
                padding: 15,
                background: "#fff0f0",
                color: "#b42318",
                borderRadius: 8,
                marginBottom: 15,
              }}>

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
              onChange={e =>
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
              onChange={e =>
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

            <button
              type="button"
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
                type="button"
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

              <p style={{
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
              }}>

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

                        <td>{index + 1}</td>

                        <td>
                          {formaterDate(entry.date)}
                        </td>

                        <td>

                          <button
                            type="button"
                            onClick={e => {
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
                              onClick={e => {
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

                        <td>

                          {estResponsable && (

                            <button
                              type="button"
                              onClick={e => {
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
              DÉTAIL DE LA RÉPONSE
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

              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 20,
                flexWrap: "wrap",
                gap: 10,
              }}>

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

              <div style={{
                display: "flex",
                gap: 20,
                alignItems: "stretch",
                flexWrap: "wrap",
                marginTop: 20,
              }}>

                {/* RÉPONSE */}

                <div style={{
                  flex: "1 1 300px",
                  minWidth: 0,
                  background: "white",
                  padding: 20,
                  borderRadius: 10,
                  border: "1px solid #ddd",
                }}>

                  <h3 style={{
                    color: "#1672b8",
                    borderBottom: "2px solid #1672b8",
                    paddingBottom: 10,
                  }}>

                    Réponse médicale

                  </h3>

                  <div style={{
                    whiteSpace: "pre-wrap",
                    lineHeight: 1.8,
                    color: "#222",
                    overflowWrap: "anywhere",
                  }}>

                    {selectedReponse.reponse}

                  </div>

                </div>

                {/* ORDONNANCE */}

                <div style={{
                  flex: "1 1 300px",
                  minWidth: 0,
                  background: "white",
                  padding: 20,
                  borderRadius: 10,
                  border: "1px solid #ddd",
                }}>

                  <h3 style={{
                    color: "#198754",
                    borderBottom: "2px solid #198754",
                    paddingBottom: 10,
                  }}>

                    Ordonnance médicale

                  </h3>

                  {selectedReponse.ordonnance?.trim() ? (

                    <>

                      <div style={{
                        whiteSpace: "pre-wrap",
                        lineHeight: 1.8,
                        color: "#222",
                        overflowWrap: "anywhere",
                      }}>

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

                    <p>Aucune ordonnance disponible.</p>

                  )}

                </div>

              </div>

              {/* SUIVI MÉDICAL */}

              <div style={{ marginTop: 25 }}>

                <h4></h4>

                {!selectedReponse.suivi ||
                selectedReponse.suivi.length === 0 ? (

                  <p></p>

                ) : (

                  <div style={{ overflowX: "auto" }}>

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
                          (suiviItem, index) => (

                            <tr key={index}>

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

                  </div>

                )}

              </div>

            </div>

          )}

          {/* CHAT MÉDECIN-PATIENT : visible uniquement pour le médecin responsable */}
          {roleUtilisateur === "medecin" && selectedConsultation && (
            <div
              style={{
                marginTop: 30,
                padding: 18,
                border: "1px solid #d8e2ec",
                borderRadius: 10,
                backgroundColor: "#f8fbff",
              }}
            >
              <h4 style={{ color: "#1672b8", marginTop: 0 }}>
                <FaComments style={{ marginRight: 8 }} />
                Discussion avec le patient
              </h4>

              {!estResponsable && (
                <p style={{ color: "#666", fontSize: 13, marginTop: 0 }}>
                  Consultation en lecture seule : vous ne pouvez pas envoyer de messages.
                </p>
              )}

              {chatLoading && !chatOuvert ? (
                <p><FaSpinner className="fa-spin" /> Ouverture de la conversation...</p>
              ) : chatErreur && !chatOuvert ? (
                <p style={{ color: "#c62828" }}>{chatErreur}</p>
              ) : chatOuvert ? (
                <>
                  <div
                    style={{
                      height: 300,
                      overflowY: "auto",
                      padding: 12,
                      backgroundColor: "white",
                      border: "1px solid #e1e7ee",
                      borderRadius: 8,
                      marginBottom: 12,
                    }}
                  >
                    {chatMessages.length === 0 ? (
                      <p style={{ color: "#777", textAlign: "center" }}>
                        Aucun message pour le moment. Vous pouvez commencer la discussion.
                      </p>
                    ) : (
                      chatMessages.map((msg) => {
                        const estMonMessage =
                          msg.auteurEmail?.toLowerCase() === medecinEmail.toLowerCase();
                        return (
                          <div
                            key={msg.id}
                            style={{
                              display: "flex",
                              justifyContent: estMonMessage ? "flex-end" : "flex-start",
                              marginBottom: 10,
                            }}
                          >
                            <div
                              style={{
                                maxWidth: "80%",
                                padding: "9px 12px",
                                borderRadius: 10,
                                backgroundColor: estMonMessage ? "#d9efff" : "#eeeeee",
                                overflowWrap: "anywhere",
                              }}
                            >
                              <div style={{ fontSize: 11, fontWeight: "bold", marginBottom: 4 }}>
                                {estMonMessage ? "Vous" : msg.role === "patient" ? "Patient" : "Médecin responsable"}
                              </div>
                              <div style={{ whiteSpace: "pre-wrap" }}>{msg.contenu}</div>
                              <div style={{ fontSize: 10, color: "#666", marginTop: 5, textAlign: "right" }}>
                                {msg.dateEnvoi && !Number.isNaN(new Date(msg.dateEnvoi).getTime())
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
                    <p style={{ color: "#c62828", marginTop: 0 }}>{chatErreur}</p>
                  )}

                  {estResponsable && (
                    <>
                  <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                    <textarea
                      value={chatContenu}
                      onChange={(e) => setChatContenu(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          envoyerMessageChat();
                        }
                      }}
                      placeholder="Écrire un message au patient..."
                      rows={3}
                      maxLength={4000}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        padding: 10,
                        border: "1px solid #cbd5e1",
                        borderRadius: 7,
                        resize: "vertical",
                        color: "#222",
                      }}
                    />
                    <button
                      type="button"
                      onClick={envoyerMessageChat}
                      disabled={!chatContenu.trim() || chatEnvoi}
                      style={{
                        padding: "11px 15px",
                        border: "none",
                        borderRadius: 7,
                        backgroundColor: !chatContenu.trim() || chatEnvoi ? "#9bbbd2" : "#1672b8",
                        color: "white",
                        cursor: !chatContenu.trim() || chatEnvoi ? "not-allowed" : "pointer",
                        minHeight: 42,
                      }}
                    >
                      {chatEnvoi ? <FaSpinner className="fa-spin" /> : <FaPaperPlane />}
                    </button>
                  </div>
                  <small style={{ display: "block", color: "#666", marginTop: 6 }}>
                    Entrée pour envoyer · Maj + Entrée pour aller à la ligne
                  </small>
                    </>
                  )}
                </>
              ) : (
                <p style={{ color: "#666" }}>La conversation n'est pas disponible pour cette fiche.</p>
              )}
            </div>
          )}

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

