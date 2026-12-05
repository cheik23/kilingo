import { Email } from "@convex-dev/auth/providers/Email";
import axios from "axios";
import { RandomReader, generateRandomString } from "@oslojs/crypto/random";

export const emailOtp = Email({
  id: "email-otp",
  maxAge: 60 * 15, // 15 minutes
  // This function can be asynchronous
  async generateVerificationToken() {
    const random: RandomReader = {
      read(bytes: Uint8Array) {
        crypto.getRandomValues(bytes);
      },
    };
    const alphabet = "0123456789";
    return generateRandomString(random, alphabet, 6);
  },
  async sendVerificationRequest({ identifier: email, token }) {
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
          to: email,
          otp: token,
          appName: process.env.VLY_APP_NAME || "a freebuff.com application",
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
  },
});
