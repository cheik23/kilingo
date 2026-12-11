/* ENVOI D'UN CODE OTP — un seul point de sortie réseau.

   Le fournisseur `email-otp` de Convex Auth et le challenge P037.1 passent
   tous les deux par ici. Le code en clair ne quitte jamais cette fonction :
   il n'est ni journalisé, ni stocké, ni renvoyé au client.

   Le secret `FREEBUFF_EMAIL_OTP_API_KEY` reste côté serveur. Sans lui,
   l'envoi échoue explicitement : aucun code n'est inventé, aucun appel
   réseau n'est tenté.

   POINT DE TEST : `setOtpEmailSenderForTests` remplace seulement l'appel
   réseau dans le processus de test. Aucune fonction Convex ne l'expose ;
   un client ne peut donc pas l'atteindre. */

import axios from "axios";

export type OtpEmailPayload = {
  email: string;
  token: string;
  appName?: string;
};

export type OtpEmailSender = (payload: OtpEmailPayload) => Promise<void>;

let testSender: OtpEmailSender | null = null;

/** Réservé aux tests locaux. Jamais appelé par le code de production. */
export function setOtpEmailSenderForTests(sender: OtpEmailSender | null): void {
  testSender = sender;
}

export async function sendOtpEmail(payload: OtpEmailPayload): Promise<void> {
  if (testSender !== null) {
    await testSender(payload);
    return;
  }

  // Secret serveur uniquement : jamais de valeur en dur dans le dépôt.
  const apiKey = process.env.FREEBUFF_EMAIL_OTP_API_KEY;
  if (!apiKey) {
    throw new Error(
      "FREEBUFF_EMAIL_OTP_API_KEY is not set: refusing to send OTP emails.",
    );
  }
  try {
    await axios.post(
      "https://auth.freebuff.app/send_otp",
      {
        to: payload.email,
        otp: payload.token,
        appName:
          payload.appName ??
          process.env.VLY_APP_NAME ??
          "a freebuff.com application",
      },
      {
        headers: {
          "x-api-key": apiKey,
        },
        // Un fournisseur muet ne doit pas bloquer l'action Convex jusqu'au
        // timeout de la plateforme : l'utilisateur voit une erreur bornée.
        timeout: 10_000,
      },
    );
  } catch (error) {
    // Ne jamais sérialiser l'erreur axios : sa `config.headers` contient la
    // clé API, et le body contient le code OTP.
    const status =
      axios.isAxiosError(error) && error.response?.status
        ? `HTTP ${error.response.status}`
        : "network error";
    throw new Error(`OTP provider request failed (${status}).`);
  }
}
