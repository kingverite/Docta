import Link from "next/link";
import styles from "@/styles/Form.module.css";

export default function PaiementGeneral() {
  return (
    <div className={styles.containerRedirectionPaiement}>
      <div className={styles.cardRedirectionPaiement}>
        <h1>Abonnement mensuel</h1>

        <p>
          Choisissez votre moyen de paiement pour bénéficier de nos services
          pendant un mois.
        </p>

        <div className={styles.buttonsRedirectionPaiement}>
          <Link
            href="/paiements/paiement"
            className={styles.mobileButtonRedirectionPaiement}
          >
            Paiement mobile
          </Link>

          <Link
            href="/paiements/CardPaiement"
            className={styles.cardButtonRedirectionPaiement}
          >
            Paiement par carte bancaire
          </Link>
        </div>
      </div>
    </div>
  );
}