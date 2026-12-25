import { useState, useEffect, ChangeEvent } from "react";
import { useRouter } from "next/router";
import { onAuthStateChanged, User } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase";
import axios from "axios";
import styles from "@/styles/Form.module.css";

const TOTAL_STEPS = 4;

interface MedicalFormData {
  sexe: string;
  age: string;
  poids: string;
  taille: string;
  temperature: string;

  parlerTeste: string;
  parlerEco: string;
  pays: string;
  ville: string;
  probleme: string;
  conseil: string;
  allergies: string;
  calendrierVaccinal: string;
  antecedent1: string;
  antecedent2: string;
  evolutionMaladie: string;
  PressionArterielle: string;

  examensLaboratoire: string;
  examensImagerie: string;
  examensInstrumentaux: string;

  tuberculose: string;
  diabete: string;
  hypertension: string;
  asthme: string;
  profession: string;
  fumer: string;
  alchool: string;
  interventionChirurgicale: string;

  dateregles: string;
  parlerVentre: string;
  parlerNause: string;
  parlerSaignema: string;
  saignementVagin: string;
  ExpliGrossesseNE: string;

  dateregle: string;
  precisionRisque: string;
  detailMaladie: string;
  autreMaladie2: string;

  interrogatoire: string;
  interrogatoire2: string;

  volumeVentr: string;
  volumeVentre: string;

  mvmventr: string;
  mvmventre: string;

  tension2: string;
  tension: string;

  autresymptome2: string;
  autresymptome: string;
}

interface CPNResponse {
  success: boolean;
  message: string;
  id: string;
  ficheNumero: string;
  grossesseId: string;
  trimeestre: string;
  specialite: string;
}

interface GrossesseResponse {
  success: boolean;
  message?: string;

  grossesseEnCours?: {
    grossesseId: string;
    cpn1Enregistre: boolean;
    cpn2Enregistre: boolean;
    cpn3Enregistre: boolean;
  } | null;

  prochainTrimestre?: "Premier" | "Deuxième" | "Troisième" | null;
  nouvelleGrossesseAutorisee?: boolean;
}

const initialForm: MedicalFormData = {
  sexe: "",
  age: "",
  poids: "",
  taille: "",
  temperature: "",

  parlerTeste: "",
  parlerEco: "",
  pays: "",
  ville: "",
  probleme: "",
  conseil: "",
  allergies: "",
  calendrierVaccinal: "",
  antecedent1: "",
  antecedent2: "",
  evolutionMaladie: "",
  PressionArterielle: "",

  examensLaboratoire: "",
  examensImagerie: "",
  examensInstrumentaux: "",

  tuberculose: "",
  diabete: "",
  hypertension: "",
  asthme: "",
  profession: "",
  fumer: "",
  alchool: "",
  interventionChirurgicale: "",

  dateregles: "",
  parlerVentre: "",
  parlerNause: "",
  parlerSaignema: "",
  saignementVagin: "",
  ExpliGrossesseNE: "",

  dateregle: "",
  precisionRisque: "",
  detailMaladie: "",
  autreMaladie2: "",

  interrogatoire: "",
  interrogatoire2: "",

  volumeVentr: "",
  volumeVentre: "",

  mvmventr: "",
  mvmventre: "",

  tension2: "",
  tension: "",

  autresymptome2: "",
  autresymptome: "",
};

const MedicalForm = () => {
  const router = useRouter();

  // =====================================================
  // ÉTATS
  // =====================================================

  const [user, setUser] = useState<User | null>(null);

  const [form, setForm] =
    useState<MedicalFormData>(initialForm);

  const [grossesseId, setGrossesseId] = useState("");

  const [checkingGrossesse, setCheckingGrossesse] =
    useState(true);

  const [grossesseAutorisee, setGrossesseAutorisee] =
    useState(false);

  const [erreurVerification, setErreurVerification] =
    useState("");

  const [motifBlocage, setMotifBlocage] = useState("");

  const [step, setStep] = useState(1);

  const [loading, setLoading] = useState(false);

  const [loadingPage, setLoadingPage] = useState(true);

  const [saved, setSaved] = useState(false);

  const [message, setMessage] = useState("");

  const [messageType, setMessageType] = useState<
    "error" | "success"
  >("error");

  const [restored, setRestored] = useState(false);

  const [formMasque, setFormMasque] = useState(false);

  const [brouillonDisponible, setBrouillonDisponible] =
    useState(false);

  const [brouillon, setBrouillon] =
    useState<MedicalFormData | null>(null);

  const [etapeBrouillon, setEtapeBrouillon] = useState(1);

  const [pretPourSauvegarde, setPretPourSauvegarde] =
    useState(false);

  // =====================================================
  // AUTHENTIFICATION FIREBASE
  // =====================================================

  useEffect(() => {
    const auth = getClientAuth();

    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        if (!currentUser) {
          setUser(null);
          setLoadingPage(false);

          router.replace("/blog/loginForm");
          return;
        }

        setUser(currentUser);
        setLoadingPage(false);
      }
    );

    return () => unsubscribe();
  }, [router]);

  // =====================================================
  // RÉCUPÉRATION AUTOMATIQUE DE LA GROSSESSE
  // =====================================================

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    const verifierGrossesse = async () => {
      setCheckingGrossesse(true);
      setGrossesseAutorisee(false);
      setGrossesseId("");
      setErreurVerification("");
      setMotifBlocage("");

      // Réinitialisation de la restauration
      // pour éviter de charger un ancien brouillon.
      setRestored(false);
      setPretPourSauvegarde(false);

      try {
        const token = await user.getIdToken();

        const response = await axios.get< GrossesseResponse >(
          "/api/apiGrossessesCPN",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (cancelled) return;

        const data = response.data;

        if (!data.success) {
          throw new Error(
            data.message ||
              "Impossible de vérifier votre dossier de grossesse."
          );
        }

        // CPN2 est autorisée uniquement si :
        // 1. Le prochain trimestre est Deuxième.
        // 2. Une grossesse est en cours.
        // 3. CPN1 est enregistrée.
        // 4. CPN2 n'est pas encore enregistrée.

        const grossesse = data.grossesseEnCours;

        const autorisee =
          data.prochainTrimestre === "Deuxième" &&
          !!grossesse &&
          grossesse.cpn1Enregistre === true &&
          grossesse.cpn2Enregistre === false &&
          !!grossesse.grossesseId;

        if (!autorisee) {
          setGrossesseAutorisee(false);

          if (!grossesse) {
            setMotifBlocage(
              "Aucune grossesse en cours n'a été trouvée. Vous devez d'abord commencer une nouvelle grossesse par la CPN1."
            );
          } else if (
            data.prochainTrimestre === "Premier"
          ) {
            setMotifBlocage(
              "La CPN1 doit être enregistrée avant de pouvoir effectuer la CPN2."
            );
          } else if (
            data.prochainTrimestre === "Troisième"
          ) {
            setMotifBlocage(
              "La CPN2 a déjà été enregistrée. Votre prochaine consultation est la CPN3."
            );
          } else {
            setMotifBlocage(
              "Votre dossier ne permet pas actuellement d'effectuer la CPN2."
            );
          }

          return;
        }

        // Identifiant récupéré automatiquement depuis Firestore.
        setGrossesseId(grossesse.grossesseId);

        setGrossesseAutorisee(true);

      } catch (error) {
        console.error(
          "Erreur de récupération de la grossesse :",
          error
        );

        if (!cancelled) {
          setGrossesseAutorisee(false);

          if (axios.isAxiosError(error)) {
            setErreurVerification(
              error.response?.data?.message ||
                "Impossible de contacter le serveur pour vérifier votre grossesse."
            );
          } else if (error instanceof Error) {
            setErreurVerification(error.message);
          } else {
            setErreurVerification(
              "Une erreur est survenue pendant la vérification de votre dossier."
            );
          }
        }

      } finally {
        if (!cancelled) {
          setCheckingGrossesse(false);
        }
      }
    };

    verifierGrossesse();

    return () => {
      cancelled = true;
    };
  }, [user]);

  // =====================================================
  // CLÉS LOCALSTORAGE
  // PROPRES À L'UTILISATEUR ET À LA GROSSESSE
  // =====================================================

  const grossesseKey = grossesseId
    ? encodeURIComponent(grossesseId)
    : "";

  const formKey =
    user && grossesseKey
      ? `formData_trimestreCPN2_${user.uid}_${grossesseKey}`
      : "";

  const stepKey =
    user && grossesseKey
      ? `formStep_trimestreCPN2_${user.uid}_${grossesseKey}`
      : "";

  const activeFormKey = formKey
    ? `${formKey}_active`
    : "";

  const activeStepKey = stepKey
    ? `${stepKey}_active`
    : "";

  // =====================================================
  // RESTAURATION DU FORMULAIRE ET DU BROUILLON
  // =====================================================

  useEffect(() => {
    if (
      !user ||
      !grossesseAutorisee ||
      !grossesseId ||
      !formKey ||
      !stepKey
    ) {
      return;
    }

    setRestored(false);
    setPretPourSauvegarde(false);

    try {
      const activeForm = localStorage.getItem(activeFormKey);
      const activeStep = localStorage.getItem(activeStepKey);

      const archivedForm = localStorage.getItem(formKey);
      const archivedStep = localStorage.getItem(stepKey);

      if (activeForm) {
        const parsedForm = JSON.parse(
          activeForm
        ) as Partial<MedicalFormData>;

        setForm({
          ...initialForm,
          ...parsedForm,
        });

        if (activeStep) {
          const parsedStep = parseInt(activeStep, 10);

          if (
            parsedStep >= 1 &&
            parsedStep <= TOTAL_STEPS
          ) {
            setStep(parsedStep);
          }
        }

        setBrouillonDisponible(false);
        setBrouillon(null);

      } else if (archivedForm) {
        const parsedForm = JSON.parse(
          archivedForm
        ) as Partial<MedicalFormData>;

        setBrouillon({
          ...initialForm,
          ...parsedForm,
        });

        setBrouillonDisponible(true);

        if (archivedStep) {
          const parsedStep = parseInt(archivedStep, 10);

          if (
            parsedStep >= 1 &&
            parsedStep <= TOTAL_STEPS
          ) {
            setEtapeBrouillon(parsedStep);
          }
        }

      } else {
        setForm(initialForm);
        setStep(1);
        setBrouillonDisponible(false);
        setBrouillon(null);
      }

    } catch (error) {
      console.error(
        "Erreur lors de la restauration du formulaire :",
        error
      );

      setForm(initialForm);
      setStep(1);

    } finally {
      setRestored(true);
      setPretPourSauvegarde(true);
    }
  }, [
    user,
    grossesseAutorisee,
    grossesseId,
    formKey,
    stepKey,
    activeFormKey,
    activeStepKey,
  ]);

  // =====================================================
  // SAUVEGARDE AUTOMATIQUE
  // =====================================================

  useEffect(() => {
    if (
      !user ||
      !grossesseAutorisee ||
      !grossesseId ||
      !restored ||
      !pretPourSauvegarde ||
      saved ||
      formMasque ||
      !activeFormKey ||
      !activeStepKey
    ) {
      return;
    }

    localStorage.setItem(
      activeFormKey,
      JSON.stringify(form)
    );

    localStorage.setItem(
      activeStepKey,
      step.toString()
    );
  }, [
    form,
    step,
    user,
    grossesseAutorisee,
    grossesseId,
    restored,
    pretPourSauvegarde,
    saved,
    formMasque,
    activeFormKey,
    activeStepKey,
  ]);

  // =====================================================
  // VÉRIFIER SI LE FORMULAIRE EST VIDE
  // =====================================================

  const formulaireEstVide = (
    data: MedicalFormData
  ): boolean => {
    return Object.values(data).every(
      (value) => value.trim() === ""
    );
  };

  // =====================================================
  // REPRENDRE UN BROUILLON
  // =====================================================

  const reprendreBrouillon = () => {
    if (!brouillon) return;

    setPretPourSauvegarde(false);

    setForm({
      ...initialForm,
      ...brouillon,
    });

    setStep(etapeBrouillon);

    setBrouillonDisponible(false);
    setBrouillon(null);

    setFormMasque(false);
    setMessage("");

    localStorage.setItem(
      activeFormKey,
      JSON.stringify(brouillon)
    );

    localStorage.setItem(
      activeStepKey,
      etapeBrouillon.toString()
    );

    localStorage.removeItem(formKey);
    localStorage.removeItem(stepKey);

    setPretPourSauvegarde(true);
  };

  // =====================================================
  // COMMENCER UN NOUVEAU FORMULAIRE
  // =====================================================

  const nouveauFormulaire = () => {
    setPretPourSauvegarde(false);

    setForm(initialForm);
    setStep(1);

    setBrouillonDisponible(false);
    setBrouillon(null);

    setFormMasque(false);
    setMessage("");

    localStorage.removeItem(activeFormKey);
    localStorage.removeItem(activeStepKey);

    localStorage.removeItem(formKey);
    localStorage.removeItem(stepKey);

    setPretPourSauvegarde(true);
  };

  // =====================================================
  // CONSERVER LE BROUILLON ET VIDER LE FORMULAIRE
  // =====================================================

  const viderChampsEtConserverBrouillon = () => {
    if (
      !user ||
      !grossesseAutorisee ||
      !formKey ||
      !stepKey
    ) {
      return;
    }

    // Conservation du formulaire actuel.
    localStorage.setItem(
      formKey,
      JSON.stringify(form)
    );

    localStorage.setItem(
      stepKey,
      step.toString()
    );

    setPretPourSauvegarde(false);

    setForm(initialForm);
    setStep(1);

    // Suppression du formulaire actif.
    localStorage.removeItem(activeFormKey);
    localStorage.removeItem(activeStepKey);

    setFormMasque(true);
  };

  // =====================================================
  // GESTION DES CHANGEMENTS
  // =====================================================

  const handleChange = (
    e: ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    setMessage("");
  };

  // =====================================================
  // VALIDATION DES ÉTAPES
  // =====================================================

  const validateStep = (): boolean => {
    const requiredFields: Record<
      number,
      (keyof MedicalFormData)[]
    > = {
      1: [
        "poids",
        "taille",
        "temperature",
      ],

      2: [
        "interrogatoire",
        "interrogatoire2",
      ],

      3: [
        "volumeVentr",
        "volumeVentre",
        "mvmventr",
        "mvmventre",
      ],

      4: [
        "tension2",
        "tension",
        "autresymptome2",
        "autresymptome",
      ],
    };

    const fields = requiredFields[step] || [];

    const missingFields = fields.filter(
      (field) => !String(form[field]).trim()
    );

    if (missingFields.length > 0) {
      setMessage(
        "Veuillez remplir tous les champs obligatoires avant de continuer."
      );

      setMessageType("error");

      return false;
    }

    const numericFields: (
      keyof MedicalFormData
    )[] = [
      "poids",
      "taille",
      "temperature",
      "tension",
    ];

    for (const field of numericFields) {
      if (fields.includes(field)) {
        const value = Number(form[field]);

        if (
          !Number.isFinite(value) ||
          value <= 0
        ) {
          setMessage(
            "Veuillez saisir une valeur numérique valide et supérieure à zéro."
          );

          setMessageType("error");

          return false;
        }
      }
    }

    return true;
  };

  // =====================================================
  // NAVIGATION ENTRE LES ÉTAPES
  // =====================================================

  const nextStep = () => {
    if (!validateStep()) return;

    if (step < TOTAL_STEPS) {
      setStep((prev) => prev + 1);
      setMessage("");
    }
  };

  const prevStep = () => {
    if (step > 1) {
      setStep((prev) => prev - 1);
      setMessage("");
    }
  };

  // =====================================================
  // QUESTIONS OUI / NON
  // =====================================================

  const questionOuiNon = (
    name: keyof MedicalFormData,
    question: string
  ) => (
    <div className={styles["form-group"]}>
      <label>{question}</label>

      {["Oui", "Non"].map((option) => (
        <label key={option}>
          <input
            type="radio"
            name={name}
            value={option}
            checked={form[name] === option}
            onChange={handleChange}
          />

          {" "}
          {option}
        </label>
      ))}
    </div>
  );

  // =====================================================
  // ENREGISTREMENT DU CPN2
  // =====================================================

  const handleSave = async () => {
    if (
      loading ||
      saved ||
      formMasque ||
      brouillonDisponible
    ) {
      return;
    }

    if (
      !grossesseAutorisee ||
      !grossesseId ||
      checkingGrossesse
    ) {
      setMessage(
        "Vous n'êtes pas autorisée à effectuer la CPN2 pour le moment."
      );

      setMessageType("error");

      return;
    }

    if (formulaireEstVide(form)) {
      setMessage(
        "Veuillez remplir le formulaire avant de l'enregistrer."
      );

      setMessageType("error");

      return;
    }

    if (!validateStep()) return;

    if (!user) {
      setMessage(
        "Votre session a expiré. Veuillez vous reconnecter."
      );

      setMessageType("error");

      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const token = await user.getIdToken();

      const finalData = {
        ...form,

        trimeestre: "Deuxième",

        grossesseId,
      };

      const response = await axios.post<CPNResponse>(
        "/api/apiConsultationCPN",
        finalData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message ||
            "L'enregistrement a échoué."
        );
      }

      if (
        response.data.grossesseId !== grossesseId
      ) {
        throw new Error(
          "L'identifiant de grossesse retourné par le serveur ne correspond pas au dossier en cours."
        );
      }

      setSaved(true);

      // Suppression des brouillons après succès.
      localStorage.removeItem(activeFormKey);
      localStorage.removeItem(activeStepKey);

      localStorage.removeItem(formKey);
      localStorage.removeItem(stepKey);

      setMessage(
        `Votre deuxième consultation prénatale a été enregistrée avec succès ! Numéro de fiche : ${
          response.data.ficheNumero || "non communiqué"
        }.`
      );

      setMessageType("success");

      setTimeout(() => {
        router.push("/blog/resultats");
      }, 2500);

    } catch (error: unknown) {
      console.error(
        "Erreur de sauvegarde :",
        error
      );

      // Conservation du formulaire comme brouillon.
      viderChampsEtConserverBrouillon();

      if (axios.isAxiosError(error)) {
        const status = error.response?.status;

        const apiMessage =
          error.response?.data?.message ||
          error.response?.data?.error;

        if (status === 403) {
          setMessage(
            apiMessage ||
              "Vous n'êtes pas autorisé à effectuer cette consultation."
          );

        } else if (status === 401) {
          setMessage(
            "Votre session a expiré. Veuillez vous reconnecter."
          );

        } else if (status === 400) {
          setMessage(
            apiMessage ||
              "Certaines informations fournies sont invalides."
          );

        } else if (status === 404) {
          setMessage(
            apiMessage ||
              "Cette grossesse est introuvable ou ne vous appartient pas."
          );

        } else if (status === 409) {
          setMessage(
            apiMessage ||
              "La CPN2 a déjà été enregistrée ou la CPN1 est manquante."
          );

        } else if (status === 500) {
          setMessage(
            apiMessage ||
              "Une erreur est survenue sur le serveur. Réessayez plus tard."
          );

        } else if (!error.response) {
          setMessage(
            "Impossible de contacter le serveur. Vérifiez votre connexion Internet."
          );

        } else {
          setMessage(
            apiMessage ||
              "Une erreur inattendue est survenue."
          );
        }

      } else if (error instanceof Error) {
        setMessage(error.message);

      } else {
        setMessage(
          "Une erreur inattendue est survenue pendant l'enregistrement."
        );
      }

      setMessageType("error");

    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // AFFICHAGE DES ÉTATS DE CHARGEMENT
  // =====================================================

  if (loadingPage) {
    return <p>Chargement de votre session...</p>;
  }

  if (!user) {
    return <p>Redirection en cours...</p>;
  }

  if (checkingGrossesse) {
    return (
      <div className={styles["form-container"]}>
        <p>
          Vérification automatique de votre dossier de grossesse...
        </p>
      </div>
    );
  }

  if (erreurVerification) {
    return (
      <div className={styles["form-container"]}>
        <h2>Vérification impossible</h2>

        <p role="alert">
          {erreurVerification}
        </p>

        <button
          type="button"
          onClick={() => router.reload()}
        >
          Réessayer
        </button>
      </div>
    );
  }

  if (!grossesseAutorisee) {
    return (
      <div className={styles["form-container"]}>
        <h2>
          Consultation prénatale CPN2
        </h2>

        <div
          role="alert"
          style={{
            padding: "16px",
            borderRadius: "8px",
            backgroundColor: "#fff3cd",
            color: "#856404",
            border: "1px solid #ffeeba",
            lineHeight: 1.6,
          }}
        >
          <strong>
            CPN2 non autorisée pour le moment.
          </strong>

          <p>{motifBlocage}</p>

          <button
            type="button"
            onClick={() => {
  window.location.href = "/Gynecologue/consultationPN";
}}
          >
            Retour
          </button>
        </div>
      </div>
    );
  }

  if (!restored) {
    return (
      <p>
        Chargement de votre formulaire...
      </p>
    );
  }

  // =====================================================
  // AFFICHAGE DU FORMULAIRE
  // =====================================================

  return (
    <div className={styles["form-container"]}>
      <h2>
        Consultation Prénatale - Deuxième Trimestre
      </h2>

      {/* =================================================
          BROUILLON DISPONIBLE
      ================================================= */}

      {brouillonDisponible && (
        <div className={styles.brouillonContainer}>
          <div className={styles.brouillonHeader}>
            <h3>
              Un formulaire non terminé a été retrouvé
            </h3>
          </div>

          <div className={styles.brouillonInfo}>
            Vous avez un formulaire précédemment commencé
            à l'étape {etapeBrouillon} sur {TOTAL_STEPS}.
          </div>

          <div className={styles.brouillonActions}>
            <button
              type="button"
              className={styles.btnReprendre}
              onClick={reprendreBrouillon}
            >
              Reprendre le formulaire
            </button>

            <button
              type="button"
              className={styles.btnNouveau}
              onClick={nouveauFormulaire}
            >
              Commencer un nouveau formulaire
            </button>
          </div>
        </div>
      )}

      {!formMasque && !brouillonDisponible && (
        <>
          <p>
            Étape {step} sur {TOTAL_STEPS}
          </p>

          <form>
            {/* =================================================
                ÉTAPE 1 : CONSTANTES PHYSIQUES
            ================================================= */}

            {step === 1 && (
              <>
                <div className={styles["form-group"]}>
                  <label>Poids (Kg) :</label>

                  <input
                    type="number"
                    name="poids"
                    value={form.poids}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Taille (Cm) :</label>

                  <input
                    type="number"
                    name="taille"
                    value={form.taille}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Température (°C) :</label>

                  <input
                    type="number"
                    name="temperature"
                    value={form.temperature}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}

            {/* =================================================
                ÉTAPE 2 : INTERROGATOIRE
            ================================================= */}

            {step === 2 && (
              <>
                {questionOuiNon(
                  "interrogatoire",
                  "Aviez-vous la notion de fièvre, saignement génital, écoulements vaginaux, prurit vulvo-vaginal, pertes blanches au niveau du vagin, douleur pelvienne ou douleur sous forme de brûlure au cours de l'émission d'urine ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui, pouvez-vous nous en parler en détail ?
                  </label>

                  <input
                    type="text"
                    name="interrogatoire2"
                    value={form.interrogatoire2}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}

            {/* =================================================
                ÉTAPE 3 : ÉVOLUTION DE LA GROSSESSE
            ================================================= */}

            {step === 3 && (
              <>
                {questionOuiNon(
                  "volumeVentr",
                  "Aviez-vous constaté que votre ventre augmente de volume ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui, veuillez nous en parler :
                  </label>

                  <input
                    type="text"
                    name="volumeVentre"
                    value={form.volumeVentre}
                    onChange={handleChange}
                  />
                </div>

                {questionOuiNon(
                  "mvmventr",
                  "Pouvez-vous nous dire si vous sentez les mouvements du bébé dans votre ventre ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui, veuillez nous en parler :
                  </label>

                  <input
                    type="text"
                    name="mvmventre"
                    value={form.mvmventre}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}

            {/* =================================================
                ÉTAPE 4 : TENSION ET AUTRES SYMPTÔMES
            ================================================= */}

            {step === 4 && (
              <>
                {questionOuiNon(
                  "tension2",
                  "Il est nécessaire de contrôler votre tension. L'aviez-vous déjà fait ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui, veuillez-nous donner le chiffre :
                  </label>

                  <input
                    type="number"
                    name="tension"
                    value={form.tension}
                    onChange={handleChange}
                  />
                </div>

                {questionOuiNon(
                  "autresymptome2",
                  "Aviez-vous encore des nausées, de l'anxiété, des vomissements ou d'autres symptômes ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui, veuillez nous en parler :
                  </label>

                  <input
                    type="text"
                    name="autresymptome"
                    value={form.autresymptome}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}

            {/* =================================================
                BOUTONS DE NAVIGATION
            ================================================= */}

            <div className={styles["form-buttons"]}>
              {step > 1 && (
                <button
                  type="button"
                  onClick={prevStep}
                  disabled={loading || saved}
                >
                  Précédent
                </button>
              )}

              {step < TOTAL_STEPS ? (
                <button
                  type="button"
                  onClick={nextStep}
                  disabled={loading || saved}
                >
                  Suivant
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={loading || saved}
                >
                  {loading
                    ? "Enregistrement..."
                    : "Enregistrer"}
                </button>
              )}
            </div>
          </form>
        </>
      )}

      {/* =================================================
          MESSAGE DE SUCCÈS OU D'ERREUR
      ================================================= */}

      {message && (
        <div
          role="alert"
          aria-live="polite"
          style={{
            color:
              messageType === "success"
                ? "#155724"
                : "#721c24",

            backgroundColor:
              messageType === "success"
                ? "#d4edda"
                : "#f8d7da",

            border:
              messageType === "success"
                ? "1px solid #c3e6cb"
                : "1px solid #f5c6cb",

            padding: "16px",
            borderRadius: "8px",
            fontWeight: "bold",
            textAlign: "center",
            marginTop: "20px",
            lineHeight: 1.6,
          }}
        >
          {message}
        </div>
      )}
    </div>
  );
};

export default MedicalForm;