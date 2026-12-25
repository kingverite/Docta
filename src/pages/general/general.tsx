import { useState, useEffect } from "react";
import type { ChangeEvent } from "react";
import { useRouter } from "next/router";

import { getClientAuth } from "@/lib/firebase";
import { onAuthStateChanged, User } from "firebase/auth";

import axios from "axios";
import styles from "@/styles/Form.module.css";

// =====================================================
// CONFIGURATION
// =====================================================

const TOTAL_STEPS = 7;

interface MedicalFormData {
  sexe: string;
  age: string;
  poids: string;
  taille: string;
  temperature: string;
  frequenceCardiaque: string;
  saturationOxygene: string;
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
}

const initialForm: MedicalFormData = {
  sexe: "",
  age: "",
  poids: "",
  taille: "",
  temperature: "",
  frequenceCardiaque: "",
  saturationOxygene: "",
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
};

// =====================================================
// COMPOSANT
// =====================================================

const MedicalForm = () => {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);

  const [form, setForm] =
    useState<MedicalFormData>(initialForm);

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
  // GESTION DES BROUILLONS
  // =====================================================

  const [brouillonDisponible, setBrouillonDisponible] =
    useState(false);

  const [brouillon, setBrouillon] =
    useState<MedicalFormData | null>(null);

  const [etapeBrouillon, setEtapeBrouillon] =
    useState(1);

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
  // CLÉS DE STOCKAGE PAR UTILISATEUR
  // =====================================================

  const storageKey = user
    ? `formData_general_${user.uid}`
    : null;

  const stepKey = user
    ? `formStep_general_${user.uid}`
    : null;

  const activeStorageKey = storageKey
    ? `${storageKey}_active`
    : null;

  const activeStepKey = stepKey
    ? `${stepKey}_active`
    : null;

  // =====================================================
  // DÉTECTION ET RESTAURATION DES BROUILLONS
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

      // Formulaire déjà en cours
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
      }

      // Ancien brouillon disponible
      else if (savedForm) {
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
      }

      // Aucun brouillon
      else {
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

    // Conserver les dernières données saisies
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

    // Suspendre la sauvegarde automatique
    setPretPourSauvegarde(false);

    // Vider les champs visibles
    setForm(initialForm);
    setStep(1);

    // Supprimer les données temporaires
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
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setMessage("");
  };

  // =====================================================
  // VALIDATION DES ÉTAPES
  // =====================================================

  const validateStep = () => {
  let requiredFields: (keyof MedicalFormData)[] = [];

  switch (step) {
    case 1:
      requiredFields = [
        "sexe",
        "age",
        "poids",
        "taille",
        "temperature",
      ];
      break;

    case 2:
      requiredFields = [
        "pays",
        "ville",
        "profession",
        "probleme",
      ];
      break;

    case 3:
      // Tous les champs de cette étape sont facultatifs
      requiredFields = [];
      break;

    case 4:
      requiredFields = [
        "fumer",
        "alchool",
        "conseil",
      ];
      break;

    case 5:
      requiredFields = [
        "tuberculose",
        "diabete",
        "hypertension",
        "asthme",
      ];
      break;

    case 6:
      requiredFields = [
        "allergies",
        "antecedent1",
        "antecedent2",
        "calendrierVaccinal",
      ];
      break;

    case 7:
      requiredFields = [
        "evolutionMaladie",
      ];
      break;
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

  // Validation numérique uniquement pour les champs obligatoires
  const numericFields: (keyof MedicalFormData)[] = [
    "age",
    "poids",
    "taille",
    "temperature",
    "frequenceCardiaque",
    "saturationOxygene",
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
        specialite: "general",
      };

      const response = await axios.post(
        "/api/apiConsultation",
        finalData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (response.data.success) {

        // Conserver le brouillon et vider les champs
        viderChampsEtConserverBrouillon();

        setSaved(true);

        setMessageType("success");

        setMessage(
          `Votre consultation a été enregistrée avec succès. Numéro de fiche : ${response.data.ficheNumero || "non communiqué"}.`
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

        // REFUS D'ACCÈS
        if (status === 403) {

          viderChampsEtConserverBrouillon();

          setMessage(
            apiMessage ||
            "Accès refusé : ce formulaire est réservé aux patients. Veuillez vous connecter avec un compte patient."
          );

          setFormMasque(true);
        }

        // SESSION EXPIRÉE
        else if (status === 401) {

          viderChampsEtConserverBrouillon();

          setMessage(
            "Votre session a expiré. Veuillez vous reconnecter."
          );
        }

        // ERREUR DE VALIDATION
        else if (status === 400) {

          viderChampsEtConserverBrouillon();

          setMessage(
            apiMessage ||
            "Certaines informations du formulaire sont incorrectes. Veuillez les vérifier."
          );
        }

        // ERREUR SERVEUR
        else if (status === 500) {

          viderChampsEtConserverBrouillon();

          setMessage(
            "Une erreur est survenue sur le serveur. Veuillez réessayer ultérieurement."
          );
        }

        // ERREUR DE CONNEXION
        else if (!error.response) {

          setMessage(
            "Impossible de contacter le serveur. Vérifiez votre connexion Internet."
          );
        }

        // AUTRES ERREURS
        else {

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

      <h2>Formulaire Médical Général</h2>

      {/* ================================================
          PROPOSITION DE RESTAURATION
      ================================================= */}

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

      {/* ================================================
          FORMULAIRE MÉDICAL
      ================================================= */}

      {!formMasque && !brouillonDisponible && (

        <>

          <p>
            Étape {step} sur {TOTAL_STEPS}
          </p>

          <form onSubmit={(e) => e.preventDefault()}>

            {/* ÉTAPE 1 */}

            {step === 1 && (
              <>

                <div className={styles["form-group"]}>
                  <label>Sexe :</label>

                  <label>
                    <input
                      type="radio"
                      name="sexe"
                      value="Masculin"
                      checked={form.sexe === "Masculin"}
                      onChange={handleChange}
                    />
                    Masculin
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="sexe"
                      value="Féminin"
                      checked={form.sexe === "Féminin"}
                      onChange={handleChange}
                    />
                    Féminin
                  </label>
                </div>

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

            {/* ÉTAPE 2 */}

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

                <div className={styles["form-group"]}>
                  <label>
                    Décrivez les problèmes auxquels vous souhaitez obtenir des conseils :
                  </label>

                  <textarea
                    name="probleme"
                    value={form.probleme}
                    onChange={handleChange}
                  />
                </div>

              </>
            )}

            {/* ÉTAPE 3 */}

            {step === 3 && (
              <>

                <div className={styles["form-group"]}>
                  <label>
                    Aviez-vous déjà été opéré (interventions chirurgicales) ?
                  </label>

                  <textarea
                    name="interventionChirurgicale"
                    value={form.interventionChirurgicale}
                    onChange={handleChange}
                    placeholder="Si oui, laquelle ? Chirurgicales banales, viscérales, fractures à préciser."
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Fréquence cardiaque (BPM) :</label>

                  <input
                    type="number"
                    name="frequenceCardiaque"
                    value={form.frequenceCardiaque}
                    placeholder="Facultatif"
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Saturation en oxygène (%) :</label>

                  <input
                    type="number"
                    name="saturationOxygene"
                    value={form.saturationOxygene}
                    placeholder="Facultatif"
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Pression artérielle :</label>

                  <input
                    type="text"
                    name="PressionArterielle"
                    value={form.PressionArterielle}
                    placeholder="Exemple : 120/80 mmHg"
                    onChange={handleChange}
                  />
                </div>

              </>
            )}

            {/* ÉTAPE 4 */}

            {step === 4 && (
              <>

                <div className={styles["form-group"]}>
                  <label>Avez-vous l'habitude de fumer ?</label>

                  <label>
                    <input
                      type="radio"
                      name="fumer"
                      value="Oui"
                      checked={form.fumer === "Oui"}
                      onChange={handleChange}
                    />
                    Oui
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="fumer"
                      value="Non"
                      checked={form.fumer === "Non"}
                      onChange={handleChange}
                    />
                    Non
                  </label>
                </div>

                <div className={styles["form-group"]}>
                  <label>
                    Avez-vous l'habitude de boire de l'alcool ?
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="alchool"
                      value="Oui"
                      checked={form.alchool === "Oui"}
                      onChange={handleChange}
                    />
                    Oui
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="alchool"
                      value="Non"
                      checked={form.alchool === "Non"}
                      onChange={handleChange}
                    />
                    Non
                  </label>
                </div>

                <div className={styles["form-group"]}>
                  <label>
                    Avez-vous déjà consulté votre médecin conseil ?
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="conseil"
                      value="Oui"
                      checked={form.conseil === "Oui"}
                      onChange={handleChange}
                    />
                    Oui
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="conseil"
                      value="Non"
                      checked={form.conseil === "Non"}
                      onChange={handleChange}
                    />
                    Non
                  </label>
                </div>

              </>
            )}

            {/* ÉTAPE 5 */}

            {step === 5 && (
              <>

                <div className={styles["form-group"]}>
                  <label>
                    Aviez-vous eu de la tuberculose dans le passé ?
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="tuberculose"
                      value="Oui"
                      checked={form.tuberculose === "Oui"}
                      onChange={handleChange}
                    />
                    Oui
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="tuberculose"
                      value="Non"
                      checked={form.tuberculose === "Non"}
                      onChange={handleChange}
                    />
                    Non
                  </label>
                </div>

                <div className={styles["form-group"]}>
                  <label>
                    Aviez-vous eu du diabète dans le passé ?
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="diabete"
                      value="Oui"
                      checked={form.diabete === "Oui"}
                      onChange={handleChange}
                    />
                    Oui
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="diabete"
                      value="Non"
                      checked={form.diabete === "Non"}
                      onChange={handleChange}
                    />
                    Non
                  </label>
                </div>

                <div className={styles["form-group"]}>
                  <label>
                    Aviez-vous eu de l'hypertension dans le passé ?
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="hypertension"
                      value="Oui"
                      checked={form.hypertension === "Oui"}
                      onChange={handleChange}
                    />
                    Oui
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="hypertension"
                      value="Non"
                      checked={form.hypertension === "Non"}
                      onChange={handleChange}
                    />
                    Non
                  </label>
                </div>

                <div className={styles["form-group"]}>
                  <label>
                    Aviez-vous eu de l'asthme dans le passé ?
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="asthme"
                      value="Oui"
                      checked={form.asthme === "Oui"}
                      onChange={handleChange}
                    />
                    Oui
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="asthme"
                      value="Non"
                      checked={form.asthme === "Non"}
                      onChange={handleChange}
                    />
                    Non
                  </label>
                </div>

              </>
            )}

            {/* ÉTAPE 6 */}

            {step === 6 && (
              <>

                <div className={styles["form-group"]}>
                  <label>
                    Si vous avez eu les maladies précitées dans le passé,
                    quels sont les médicaments, aliments et autres auxquels
                    vous êtes allergique ?
                  </label>

                  <textarea
                    name="allergies"
                    value={form.allergies}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>
                    Y a-t-il des cas de maladies similaires dans votre famille restreinte ?
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="antecedent1"
                      value="Oui"
                      checked={form.antecedent1 === "Oui"}
                      onChange={handleChange}
                    />
                    Oui
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="antecedent1"
                      value="Non"
                      checked={form.antecedent1 === "Non"}
                      onChange={handleChange}
                    />
                    Non
                  </label>
                </div>

                <div className={styles["form-group"]}>
                  <label>
                    Y a-t-il des cas de maladies similaires dans votre famille élargie ?
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="antecedent2"
                      value="Oui"
                      checked={form.antecedent2 === "Oui"}
                      onChange={handleChange}
                    />
                    Oui
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="antecedent2"
                      value="Non"
                      checked={form.antecedent2 === "Non"}
                      onChange={handleChange}
                    />
                    Non
                  </label>
                </div>

                <div className={styles["form-group"]}>
                  <label>
                    Votre calendrier vaccinal est-il à jour ?
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="calendrierVaccinal"
                      value="Oui"
                      checked={form.calendrierVaccinal === "Oui"}
                      onChange={handleChange}
                    />
                    Oui
                  </label>

                  <label>
                    <input
                      type="radio"
                      name="calendrierVaccinal"
                      value="Non"
                      checked={form.calendrierVaccinal === "Non"}
                      onChange={handleChange}
                    />
                    Non
                  </label>
                </div>

              </>
            )}

            {/* ÉTAPE 7 */}

            {step === 7 && (
              <>

                <div className={styles["form-group"]}>
                  <label>
                    Décrivez l'évolution de la maladie :
                  </label>

                  <textarea
                    name="evolutionMaladie"
                    value={form.evolutionMaladie}
                    onChange={handleChange}
                    placeholder="Expliquez comment la maladie a évolué et depuis combien de temps vous êtes malade."
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Examens médicaux passés :</label>

                  <textarea
                    name="examensLaboratoire"
                    value={form.examensLaboratoire}
                    onChange={handleChange}
                    placeholder="Indiquez les examens de laboratoire effectués (prise de sang, analyses, etc.)."
                  />

                  <textarea
                    name="examensImagerie"
                    value={form.examensImagerie}
                    onChange={handleChange}
                    placeholder="Indiquez les examens d'imagerie médicale réalisés (radiographie, scanner, IRM, etc.)."
                  />

                  <textarea
                    name="examensInstrumentaux"
                    value={form.examensInstrumentaux}
                    onChange={handleChange}
                    placeholder="Indiquez les explorations instrumentales effectuées (ECG, endoscopie, etc.)."
                  />
                </div>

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

      {/* ================================================
          MESSAGE
      ================================================= */}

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

export default MedicalForm;
