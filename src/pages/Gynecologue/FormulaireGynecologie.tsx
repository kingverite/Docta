import { useState, useEffect } from "react";
import type { ChangeEvent } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/router";

import { getClientAuth } from "@/lib/firebase";
import { onAuthStateChanged, User } from "firebase/auth";

import axios from "axios";
import styles from "@/styles/Form.module.css";

// =====================================================
// CONFIGURATION
// =====================================================

const TOTAL_STEPS = 7;

interface GynecologieFormData {
  age: string;
  taille: string;
  poids: string;
  tensionArterielle: string;
  temperature: string;
  probleme: string;

  antecedentsCancer: string;
  detailsCancer: string;

  diabete: string;
  detailsDiabete: string;

  hypertension: string;
  detailsHypertension: string;

  jaunisseGrossesse: string;
  detailsJaunisse: string;

  thrombophlebite: string;
  detailsThrombophlebite: string;

  enfants: string;
  detailsEnfants: string;

  avortement: string;
  detailsAvortement: string;

  interventionChirurgicale: string;
  detailsIntervention: string;

  contraception: string;
  detailsContraception: string;

  masseSein: string;
  detailsMasseSein: string;

  douleurSein: string;
  detailsDouleurSein: string;

  douleurBasVentre: string;
  detailsDouleurBasVentre: string;

  saignementsAnormaux: string;
  detailsSaignements: string;

  pertesVaginales: string;
  detailsPertesVaginales: string;

  troublesSexuels: string;
  detailsTroublesSexuels: string;

  troublesUrinaires: string;
  detailsTroublesUrinaires: string;
}

const initialForm: GynecologieFormData = {
  age: "",
  taille: "",
  poids: "",
  tensionArterielle: "",
  temperature: "",
  probleme: "",

  antecedentsCancer: "",
  detailsCancer: "",

  diabete: "",
  detailsDiabete: "",

  hypertension: "",
  detailsHypertension: "",

  jaunisseGrossesse: "",
  detailsJaunisse: "",

  thrombophlebite: "",
  detailsThrombophlebite: "",

  enfants: "",
  detailsEnfants: "",

  avortement: "",
  detailsAvortement: "",

  interventionChirurgicale: "",
  detailsIntervention: "",

  contraception: "",
  detailsContraception: "",

  masseSein: "",
  detailsMasseSein: "",

  douleurSein: "",
  detailsDouleurSein: "",

  douleurBasVentre: "",
  detailsDouleurBasVentre: "",

  saignementsAnormaux: "",
  detailsSaignements: "",

  pertesVaginales: "",
  detailsPertesVaginales: "",

  troublesSexuels: "",
  detailsTroublesSexuels: "",

  troublesUrinaires: "",
  detailsTroublesUrinaires: "",
};

// =====================================================
// COMPOSANT
// =====================================================

const FormulaireGynecologie = () => {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);

  const [form, setForm] =
    useState<GynecologieFormData>(initialForm);

  const [step, setStep] = useState(1);

  const [loading, setLoading] = useState(false);
  const [loadingPage, setLoadingPage] = useState(true);
  const [saved, setSaved] = useState(false);

  const [message, setMessage] = useState("");

  const [messageType, setMessageType] =
    useState<"error" | "success">("error");

  const [restored, setRestored] = useState(false);
  const [formMasque, setFormMasque] = useState(false);

  // =====================================================
  // BROUILLONS
  // =====================================================

  const [brouillonDisponible, setBrouillonDisponible] =
    useState(false);

  const [brouillon, setBrouillon] =
    useState<GynecologieFormData | null>(null);

  const [etapeBrouillon, setEtapeBrouillon] = useState(1);

  const [pretPourSauvegarde, setPretPourSauvegarde] =
    useState(false);

  // =====================================================
  // AUTHENTIFICATION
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
  // CLÉS DE STOCKAGE DISTINCTES
  // =====================================================

  const storageKey = user
    ? `formData_gynecologie_${user.uid}`
    : null;

  const stepKey = user
    ? `formStep_gynecologie_${user.uid}`
    : null;

  const activeStorageKey = storageKey
    ? `${storageKey}_active`
    : null;

  const activeStepKey = stepKey
    ? `${stepKey}_active`
    : null;

  // =====================================================
  // RESTAURATION DES BROUILLONS
  // =====================================================

  useEffect(() => {
    if (!storageKey || !stepKey) return;

    try {
      const activeForm = activeStorageKey
        ? localStorage.getItem(activeStorageKey)
        : null;

      const activeStep = activeStepKey
        ? localStorage.getItem(activeStepKey)
        : null;

      const savedForm = localStorage.getItem(storageKey);
      const savedStep = localStorage.getItem(stepKey);

      if (activeForm) {
        const parsedForm = JSON.parse(activeForm);

        setForm({
          ...initialForm,
          ...parsedForm,
        });

        if (activeStep) {
          const parsedStep = Number(activeStep);

          if (
            Number.isInteger(parsedStep) &&
            parsedStep >= 1 &&
            parsedStep <= TOTAL_STEPS
          ) {
            setStep(parsedStep);
          }
        }

        setPretPourSauvegarde(true);
      } else if (savedForm) {
        const parsedForm = JSON.parse(savedForm);

        setBrouillon({
          ...initialForm,
          ...parsedForm,
        });

        if (savedStep) {
          const parsedStep = Number(savedStep);

          if (
            Number.isInteger(parsedStep) &&
            parsedStep >= 1 &&
            parsedStep <= TOTAL_STEPS
          ) {
            setEtapeBrouillon(parsedStep);
          }
        }

        setBrouillonDisponible(true);
        setPretPourSauvegarde(false);
      } else {
        setForm(initialForm);
        setStep(1);
        setPretPourSauvegarde(true);
      }
    } catch (error) {
      console.error(
        "Erreur de restauration du formulaire :",
        error
      );

      setMessageType("error");

      setMessage(
        "Impossible de restaurer les données du formulaire."
      );

      setForm(initialForm);
      setStep(1);
      setPretPourSauvegarde(true);
    } finally {
      setRestored(true);
    }
  }, [
    storageKey,
    stepKey,
    activeStorageKey,
    activeStepKey,
  ]);

  // =====================================================
  // SAUVEGARDE AUTOMATIQUE
  // =====================================================

  useEffect(() => {
    if (
      !activeStorageKey ||
      !activeStepKey ||
      !user ||
      !restored ||
      !pretPourSauvegarde ||
      saved
    ) {
      return;
    }

    localStorage.setItem(
      activeStorageKey,
      JSON.stringify(form)
    );

    localStorage.setItem(
      activeStepKey,
      step.toString()
    );
  }, [
    form,
    step,
    activeStorageKey,
    activeStepKey,
    user,
    restored,
    pretPourSauvegarde,
    saved,
  ]);

  // =====================================================
  // REPRENDRE LE BROUILLON
  // =====================================================

  const reprendreBrouillon = () => {
    if (!brouillon) return;

    setForm({ ...brouillon });
    setStep(etapeBrouillon);

    setBrouillonDisponible(false);
    setPretPourSauvegarde(true);

    setMessage("");
  };

  // =====================================================
  // NOUVEAU FORMULAIRE
  // =====================================================

  const nouveauFormulaire = () => {
    setForm(initialForm);
    setStep(1);

    setBrouillonDisponible(false);
    setPretPourSauvegarde(true);

    setMessage("");
  };

  // =====================================================
  // VIDER LES CHAMPS ET CONSERVER LE BROUILLON
  // =====================================================

  const viderChampsEtConserverBrouillon = () => {
    if (storageKey && stepKey) {
      localStorage.setItem(
        storageKey,
        JSON.stringify(form)
      );

      localStorage.setItem(
        stepKey,
        step.toString()
      );
    }

    setPretPourSauvegarde(false);

    setForm(initialForm);
    setStep(1);

    if (activeStorageKey) {
      localStorage.removeItem(activeStorageKey);
    }

    if (activeStepKey) {
      localStorage.removeItem(activeStepKey);
    }
  };

  // =====================================================
  // MODIFICATION DES CHAMPS
  // =====================================================

  const handleChange = (
    e: ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setMessage("");
  };

  // =====================================================
  // CHAMPS OUI / NON
  // =====================================================

  const questionOuiNon = (
    name: keyof GynecologieFormData,
    label: string,
    detailsName: keyof GynecologieFormData,
    detailsLabel: string
  ) => (
    <div className={styles["form-group"]}>
      <label>{label}</label>

      <label>
        <input
          type="radio"
          name={name}
          value="Oui"
          checked={form[name] === "Oui"}
          onChange={handleChange}
        />
        Oui
      </label>

      <label>
        <input
          type="radio"
          name={name}
          value="Non"
          checked={form[name] === "Non"}
          onChange={handleChange}
        />
        Non
      </label>

      {form[name] === "Oui" && (
        <div className={styles["form-group"]}>
          <label>{detailsLabel}</label>

          <textarea
            name={detailsName}
            value={form[detailsName]}
            onChange={handleChange}
            rows={4}
            placeholder="Veuillez préciser..."
          />
        </div>
      )}
    </div>
  );

  // =====================================================
  // VALIDATION DES ÉTAPES
  // =====================================================

  const validateStep = () => {
    let requiredFields: (keyof GynecologieFormData)[] = [];

    switch (step) {
      case 1:
        requiredFields = [
          "age",
          "taille",
          "poids",
          "tensionArterielle",
          "temperature",
          "probleme",
        ];
        break;

      default:
        requiredFields = [];
    }

    const missingField = requiredFields.some(
      (field) => !String(form[field]).trim()
    );

    if (missingField) {
      setMessageType("error");

      setMessage(
        "Veuillez remplir tous les champs obligatoires avant de continuer."
      );

      return false;
    }

    const numericFields: (keyof GynecologieFormData)[] = [
      "age",
      "taille",
      "poids",
      "temperature",
    ];

    for (const field of numericFields) {
      if (
        requiredFields.includes(field) &&
        String(form[field]).trim() !== ""
      ) {
        const value = Number(form[field]);

        if (!Number.isFinite(value) || value <= 0) {
          setMessageType("error");

          setMessage(
            `Veuillez saisir une valeur numérique valide pour ${field}.`
          );

          return false;
        }
      }
    }

    return true;
  };

  // =====================================================
  // NAVIGATION
  // =====================================================

  const nextStep = () => {
    if (!validateStep()) return;

    setMessage("");

    if (step < TOTAL_STEPS) {
      setStep((previous) => previous + 1);
    }
  };

  const prevStep = () => {
    setMessage("");

    if (step > 1) {
      setStep((previous) => previous - 1);
    }
  };

  // =====================================================
  // ENREGISTREMENT
  // =====================================================

  const handleSave = async () => {
    if (loading || saved || formMasque) return;

    if (!validateStep()) return;

    if (!user) {
      setMessageType("error");

      setMessage(
        "Votre session a expiré. Veuillez vous reconnecter."
      );

      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const token = await user.getIdToken();

      const finalData = {
        ...form,
        sexe: "Féminin",
        specialite: "gynecologie",
      };

      // API indépendante réservée à la gynécologie
      const response = await axios.post(
        "/api/apiConsultationGynecologie",
        finalData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (response.data.success) {
        viderChampsEtConserverBrouillon();

        setSaved(true);

        setMessageType("success");

        setMessage(
          `Votre consultation gynécologique a été enregistrée avec succès. Numéro de fiche : ${response.data.ficheNumero || "non communiqué"}.`
        );

        setTimeout(() => {
          router.push("/blog/loginForm");
        }, 3000);
      } else {
        throw new Error(
          response.data?.error ||
          response.data?.message ||
          "L'enregistrement a échoué."
        );
      }
    } catch (error: unknown) {
      console.error(
        "Erreur de sauvegarde :",
        error
      );

      setMessageType("error");

      let apiMessage =
        "Une erreur est survenue lors de l'enregistrement.";

      if (axios.isAxiosError(error)) {
        const status = error.response?.status;

        const responseData = error.response?.data as
          | { error?: string; message?: string }
          | undefined;

        apiMessage =
          responseData?.error ||
          responseData?.message ||
          apiMessage;

        if (status === 403) {
          viderChampsEtConserverBrouillon();

          setMessage(
            apiMessage ||
            "Accès refusé : ce formulaire est réservé aux patients."
          );

          setFormMasque(true);
        } else if (status === 401) {
          viderChampsEtConserverBrouillon();

          setMessage(
            "Votre session a expiré. Veuillez vous reconnecter."
          );
        } else if (status === 400) {
          // On conserve les champs pour permettre la correction.
          setMessage(
            apiMessage ||
            "Certaines informations sont incorrectes."
          );
        } else if (status === 500) {
          // On conserve également les champs en cas d'erreur serveur.
          setMessage(
            "Une erreur est survenue sur le serveur. Veuillez réessayer ultérieurement."
          );
        } else if (!error.response) {
          setMessage(
            "Impossible de contacter le serveur. Vérifiez votre connexion Internet."
          );
        } else {
          setMessage(apiMessage);
        }
      } else {
        setMessage(
          error instanceof Error
            ? error.message
            : "Une erreur inattendue est survenue."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // CHARGEMENT
  // =====================================================

  if (loadingPage) {
    return <p>Chargement de votre session...</p>;
  }

  if (!user) {
    return <p>Redirection en cours...</p>;
  }

  if (!restored) {
    return <p>Chargement de votre formulaire...</p>;
  }

  // =====================================================
  // INTERFACE
  // =====================================================

  return (
    <div className={styles["form-container"]}>
      <h2>Formulaire de consultation gynécologique</h2>

      {/* BROUILLON */}

      {brouillonDisponible && (
        <div className={styles.brouillonContainer}>
          <div className={styles.brouillonHeader}>
            <h3>Un brouillon est disponible</h3>

            <p>
              Vous avez une précédente saisie enregistrée.
              Que souhaitez-vous faire ?
            </p>
          </div>

          <div className={styles.brouillonActions}>
            <button
              type="button"
              className={styles.btnReprendre}
              onClick={reprendreBrouillon}
            >
              ↻ Reprendre mon brouillon
            </button>

            <button
              type="button"
              className={styles.btnNouveau}
              onClick={nouveauFormulaire}
            >
              + Commencer un nouveau formulaire
            </button>
          </div>

          <small className={styles.brouillonInfo}>
            Votre ancienne saisie restera conservée.
          </small>
        </div>
      )}

      {!formMasque && !brouillonDisponible && (
        <>
          <p>
            Étape {step} sur {TOTAL_STEPS}
          </p>

          <form onSubmit={(e: FormEvent) => e.preventDefault()}>

            {/* ÉTAPE 1 */}

            {step === 1 && (
              <>
                <h3>1. Informations générales</h3>

                <div className={styles["form-group"]}>
                  <label>Âge :</label>

                  <input
                    type="number"
                    name="age"
                    value={form.age}
                    onChange={handleChange}
                    placeholder="Précisez votre âge"
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Taille (cm) :</label>

                  <input
                    type="number"
                    name="taille"
                    value={form.taille}
                    onChange={handleChange}
                    placeholder="Votre taille"
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Poids actuel (Kg) :</label>

                  <input
                    type="number"
                    name="poids"
                    value={form.poids}
                    onChange={handleChange}
                    placeholder="Votre poids actuel"
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Tension artérielle (mm Hg) :</label>

                  <input
                    type="text"
                    name="tensionArterielle"
                    value={form.tensionArterielle}
                    onChange={handleChange}
                    placeholder="Exemple : 120/80"
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Température actuelle (°C) :</label>

                  <input
                    type="number"
                    name="temperature"
                    value={form.temperature}
                    onChange={handleChange}
                    placeholder="Température corporelle"
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>
                    Quels sont les problèmes qui vous amènent à consulter ?
                  </label>

                  <textarea
                    name="probleme"
                    value={form.probleme}
                    onChange={handleChange}
                    rows={4}
                  />
                </div>
              </>
            )}

            {/* ÉTAPE 2 */}

            {step === 2 && (
              <>
                <h3>2. Antécédents familiaux et médicaux</h3>

                {questionOuiNon(
                  "antecedentsCancer",
                  "Dans votre famille, votre mère, sœur ou tante a-t-elle développé un cancer du sein ou des ovaires ?",
                  "detailsCancer",
                  "Si oui, veuillez préciser."
                )}

                {questionOuiNon(
                  "diabete",
                  "Avez-vous déjà eu du diabète ?",
                  "detailsDiabete",
                  "Précisez, notamment si cela était présent au cours de certaines grossesses."
                )}

                {questionOuiNon(
                  "hypertension",
                  "Avez-vous déjà eu de l'hypertension artérielle ?",
                  "detailsHypertension",
                  "Précisez, notamment si cela était présent au cours de certaines grossesses."
                )}
              </>
            )}

            {/* ÉTAPE 3 */}

            {step === 3 && (
              <>
                <h3>3. Antécédents liés aux grossesses</h3>

                {questionOuiNon(
                  "jaunisseGrossesse",
                  "Avez-vous eu une jaunisse au cours de vos grossesses passées ?",
                  "detailsJaunisse",
                  "Si oui, veuillez nous en parler."
                )}

                {questionOuiNon(
                  "thrombophlebite",
                  "Avez-vous eu d'autres maladies au cours de vos grossesses, telles qu'une thrombophlébite ?",
                  "detailsThrombophlebite",
                  "Si oui, veuillez nous en parler."
                )}

                {questionOuiNon(
                  "enfants",
                  "Avez-vous des enfants ?",
                  "detailsEnfants",
                  "Indiquez le nombre d'enfants, leur sexe et leur poids à la naissance si possible."
                )}

                {questionOuiNon(
                  "avortement",
                  "Avez-vous déjà avorté ?",
                  "detailsAvortement",
                  "Si oui, veuillez nous en parler."
                )}
              </>
            )}

            {/* ÉTAPE 4 */}

            {step === 4 && (
              <>
                <h3>4. Antécédents chirurgicaux et contraception</h3>

                {questionOuiNon(
                  "interventionChirurgicale",
                  "Avez-vous déjà subi une césarienne ou une autre intervention chirurgicale (appendicite, kyste ovarien, pelvipéritonite, myome utérin, etc.) ?",
                  "detailsIntervention",
                  "Si oui, veuillez nous en parler."
                )}

                {questionOuiNon(
                  "contraception",
                  "Utilisez-vous une méthode contraceptive ?",
                  "detailsContraception",
                  "Veuillez décrire la méthode utilisée avec précision."
                )}
              </>
            )}

            {/* ÉTAPE 5 */}

            {step === 5 && (
              <>
                <h3>5. Symptômes mammaires</h3>

                {questionOuiNon(
                  "masseSein",
                  "Ressentez-vous une masse au niveau du sein lors de votre auto-examen ?",
                  "detailsMasseSein",
                  "Si oui, veuillez nous en parler."
                )}

                {questionOuiNon(
                  "douleurSein",
                  "Avez-vous une douleur au niveau du sein accompagnée d'un écoulement de sang ou de pus ?",
                  "detailsDouleurSein",
                  "Si oui, veuillez préciser les symptômes."
                )}
              </>
            )}

            {/* ÉTAPE 6 */}

            {step === 6 && (
              <>
                <h3>6. Symptômes gynécologiques</h3>

                {questionOuiNon(
                  "douleurBasVentre",
                  "Avez-vous des douleurs dans le bas-ventre ?",
                  "detailsDouleurBasVentre",
                  "Précisez la date d'apparition, le rythme par rapport aux règles, le côté droit ou gauche, l'intensité et les éventuelles douleurs urinaires."
                )}

                {questionOuiNon(
                  "saignementsAnormaux",
                  "Avez-vous des saignements anormaux au niveau des organes génitaux ?",
                  "detailsSaignements",
                  "Précisez s'ils surviennent entre les règles, avant ou après les règles, ou s'il s'agit de règles de faible quantité ou absentes."
                )}

                {questionOuiNon(
                  "pertesVaginales",
                  "Avez-vous des pertes blanches au niveau du vagin ?",
                  "detailsPertesVaginales",
                  "Précisez les caractéristiques des pertes, la date des rapports sexuels si pertinente, les produits utilisés pour la toilette intime et tout autre détail."
                )}
              </>
            )}

            {/* ÉTAPE 7 */}

            {step === 7 && (
              <>
                <h3>7. Troubles sexuels et urinaires</h3>

                {questionOuiNon(
                  "troublesSexuels",
                  "Avez-vous des troubles sexuels ?",
                  "detailsTroublesSexuels",
                  "Précisez s'il s'agit d'une baisse du désir, d'un dégoût des rapports sexuels, de douleurs pendant les rapports, d'une impossibilité de pénétration ou de difficultés à atteindre l'orgasme."
                )}

                {questionOuiNon(
                  "troublesUrinaires",
                  "Avez-vous des troubles urinaires ?",
                  "detailsTroublesUrinaires",
                  "Précisez s'il s'agit de brûlures lors de l'émission des urines, d'une difficulté à retenir les urines ou d'autres troubles."
                )}
              </>
            )}

            {/* NAVIGATION */}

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
                    : saved
                    ? "Enregistré"
                    : "Enregistrer"}
                </button>
              )}
            </div>
          </form>
        </>
      )}

      {/* MESSAGE */}

      {message && (
        <div
          role="alert"
          aria-live="polite"
          style={{
            color:
              messageType === "error"
                ? "#cc0000"
                : "#155724",

            backgroundColor:
              messageType === "error"
                ? "#ffe6e6"
                : "#d4edda",

            border:
              messageType === "error"
                ? "1px solid #cc0000"
                : "1px solid #155724",

            padding: "16px",
            borderRadius: "8px",
            fontWeight: "bold",
            textAlign: "center",
            marginTop: "20px",
            lineHeight: "1.6",
          }}
        >
          {message}
        </div>
      )}
    </div>
  );
};

export default FormulaireGynecologie;