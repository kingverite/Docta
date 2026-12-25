import { useState, useEffect, ChangeEvent } from "react";
import { useRouter } from "next/router";
import { onAuthStateChanged, User } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase";
import axios from "axios";
import styles from "@/styles/Form.module.css";

const TOTAL_STEPS = 5;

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

  teste: string;
  grossesseRisque: string;
  ecographie: string;
  maladiePrexistante: string;
  autreMaladie: string;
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

  teste: "",
  grossesseRisque: "",
  ecographie: "",
  maladiePrexistante: "",
  autreMaladie: "",
};

const MedicalForm = () => {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [form, setForm] = useState<MedicalFormData>(initialForm);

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

  // Protection automatique CPN1
  const [checkingGrossesse, setCheckingGrossesse] =
    useState(true);

  const [cpn1Autorisee, setCpn1Autorisee] =
    useState(false);

  const [erreurVerification, setErreurVerification] =
    useState("");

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
  // VÉRIFICATION AUTOMATIQUE DE L'AUTORISATION CPN1
  // =====================================================

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    const verifierGrossesse = async () => {
      setCheckingGrossesse(true);
      setErreurVerification("");
      setCpn1Autorisee(false);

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

        if (!response.data.success) {
          throw new Error(
            response.data.message ||
              "Impossible de vérifier votre dossier."
          );
        }

        const prochainTrimestre =
          response.data.prochainTrimestre;

        // CPN1 autorisée uniquement lorsqu'aucune
        // grossesse précédente n'est incomplète.
        setCpn1Autorisee(
          prochainTrimestre === "Premier" &&
          response.data.nouvelleGrossesseAutorisee === true
        );

      } catch (error) {
        console.error(
          "Erreur de vérification CPN1 :",
          error
        );

        if (!cancelled) {
          setCpn1Autorisee(false);

          if (axios.isAxiosError(error)) {
            setErreurVerification(
              error.response?.data?.message ||
                "Impossible de vérifier votre dossier. Vérifiez votre connexion Internet."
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
  // CLÉS LOCALSTORAGE PROPRES À CHAQUE UTILISATEUR
  // =====================================================

  const formKey = user
    ? `formData_trimestreCPN1_${user.uid}`
    : "";

  const stepKey = user
    ? `formStep_trimestreCPN1_${user.uid}`
    : "";

  const activeFormKey = user
    ? `${formKey}_active`
    : "";

  const activeStepKey = user
    ? `${stepKey}_active`
    : "";

  // =====================================================
  // RESTAURATION DU FORMULAIRE ET DU BROUILLON
  // =====================================================

  useEffect(() => {
    if (!user) return;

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
      }
    } catch (error) {
      console.error(
        "Erreur lors de la restauration du formulaire :",
        error
      );

      setForm(initialForm);
    } finally {
      setRestored(true);
      setPretPourSauvegarde(true);
    }
  }, [
    user,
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
    if (!user) return;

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
        "age",
        "poids",
        "taille",
        "temperature",
      ],

      2: [
        "pays",
        "ville",
        "profession",
      ],

      3: [
        "teste",
        "dateregle",
        "grossesseRisque",
        "precisionRisque",
      ],

      4: [
        "ecographie",
        "parlerEco",
        "maladiePrexistante",
        "detailMaladie",
      ],

      5: [
        "autreMaladie",
        "autreMaladie2",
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
      "age",
      "poids",
      "taille",
      "temperature",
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
  // ENREGISTREMENT DU CPN1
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

    if (!cpn1Autorisee || checkingGrossesse) {
      setMessage(
        "Vous n'êtes pas autorisée à commencer une nouvelle CPN1."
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
        trimeestre: "Premier",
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

      const {
        ficheNumero,
        grossesseId,
      } = response.data;

      if (!grossesseId || !ficheNumero) {
        throw new Error(
          "Les informations de confirmation retournées par le serveur sont incomplètes."
        );
      }

      // Conservation de l'identifiant de la grossesse
      // pour faciliter la continuité du parcours.
      localStorage.setItem(
        `grossesseId_CPN_${user.uid}`,
        grossesseId
      );

      setSaved(true);

      localStorage.removeItem(activeFormKey);
      localStorage.removeItem(activeStepKey);

      localStorage.removeItem(formKey);
      localStorage.removeItem(stepKey);

      setMessage(
        `Votre consultation prénatale du premier trimestre a été enregistrée avec succès ! Numéro de fiche : ${ficheNumero}.`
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

      // On conserve le formulaire comme brouillon.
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

        } else if (status === 409) {
          setMessage(
            apiMessage ||
              "Cette consultation ne peut pas être enregistrée. Vérifiez l'ordre de vos consultations."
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
        <p>Vérification de votre dossier de grossesse...</p>
      </div>
    );
  }

  if (erreurVerification) {
    return (
      <div className={styles["form-container"]}>
        <h2>Vérification du dossier impossible</h2>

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

  if (!cpn1Autorisee) {
    return (
      <div className={styles["form-container"]}>
        <h2>
          Consultation prénatale CPN1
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
            CPN1 non autorisée pour le moment.
          </strong>

          <p>
            Vous avez une grossesse en cours.
            Vous devez terminer les consultations
            prénatales précédentes avant de commencer
            une nouvelle grossesse.
          </p>

          <p>
            Le système détermine automatiquement
            la prochaine consultation autorisée.
          </p>

          <button
            type="button"
            onClick={() => router.push("/blog/resultats")}
          >
            Retour
          </button>
        </div>
      </div>
    );
  }

  if (!restored) {
    return <p>Chargement de votre formulaire...</p>;
  }

  // =====================================================
  // AFFICHAGE DU FORMULAIRE
  // =====================================================

  return (
    <div className={styles["form-container"]}>
      <h2>
        Formulaire de Consultation Prénatale - Premier Trimestre
      </h2>

      {/* BROUILLON DISPONIBLE */}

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
            {/* ÉTAPE 1 : INFORMATIONS PERSONNELLES */}

            {step === 1 && (
              <>
                <div className={styles["form-group"]}>
                  <label>Âge :</label>

                  <input
                    type="number"
                    name="age"
                    value={form.age}
                    onChange={handleChange}
                  />
                </div>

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

            {/* ÉTAPE 2 : LOCALISATION ET PROFESSION */}

            {step === 2 && (
              <>
                <div className={styles["form-group"]}>
                  <label>Pays :</label>

                  <input
                    type="text"
                    name="pays"
                    value={form.pays}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Ville :</label>

                  <input
                    type="text"
                    name="ville"
                    value={form.ville}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Profession :</label>

                  <input
                    type="text"
                    name="profession"
                    value={form.profession}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}

            {/* ÉTAPE 3 : CONFIRMATION ET RISQUE DE GROSSESSE */}

            {step === 3 && (
              <>
                {questionOuiNon(
                  "teste",
                  "Aviez-vous consulté pour confirmation de la grossesse ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Pouvez-vous nous donner la date, le mois et
                    l'année de vos dernières règles ?
                  </label>

                  <input
                    type="date"
                    name="dateregle"
                    value={form.dateregle}
                    onChange={handleChange}
                  />
                </div>

                {questionOuiNon(
                  "grossesseRisque",
                  "Aviez-vous moins de 18 ans ou 35 ans et plus ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui, veuillez préciser :
                  </label>

                  <input
                    type="text"
                    name="precisionRisque"
                    value={form.precisionRisque}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}

            {/* ÉTAPE 4 : ÉCHOGRAPHIE ET MALADIES */}

            {step === 4 && (
              <>
                {questionOuiNon(
                  "ecographie",
                  "Avez-vous fait une échographie pour confirmer la grossesse ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui, veuillez nous en parler :
                  </label>

                  <input
                    type="text"
                    name="parlerEco"
                    value={form.parlerEco}
                    onChange={handleChange}
                  />
                </div>

                {questionOuiNon(
                  "maladiePrexistante",
                  "Avez-vous une hypertension artérielle préexistante avant la grossesse, le diabète, le VIH ou une autre maladie ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui, veuillez nous donner les détails :
                  </label>

                  <input
                    type="text"
                    name="detailMaladie"
                    value={form.detailMaladie}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}

            {/* ÉTAPE 5 : AUTRES MALADIES DÉPISTÉES */}

            {step === 5 && (
              <>
                {questionOuiNon(
                  "autreMaladie",
                  "Avez-vous d'autres maladies qui ont été dépistées au cours de votre consultation à l'hôpital ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui, veuillez préciser :
                  </label>

                  <input
                    type="text"
                    name="autreMaladie2"
                    value={form.autreMaladie2}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}

            {/* BOUTONS DE NAVIGATION */}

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

      {/* MESSAGE DE SUCCÈS OU D'ERREUR */}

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