/* PROTECTION DU COMPTE INVITÉ — carte d'invitation + conversion e-mail.

   L'invitation est une CARTE non bloquante de « Mon espace » (route
   /app/space), jamais une modale surgissant au milieu d'un quiz, d'une
   révision ou d'une conversation. Le formulaire e-mail, lui, s'ouvre
   seulement après un clic explicite.

   Le compte conservé est celui de la session : le serveur attache
   l'identité e-mail au même `userId` (voir `src/convex/emailIdentity.ts`).
   Le composant vérifie ce point APRÈS la vérification du code et refuse de
   proclamer un succès si la session a changé. */

import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { useAction, useConvex, useMutation, useQuery } from "convex/react";
import {
  ArrowRight,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  emailProtectionCodeErrorMessage,
  emailProtectionRequestErrorMessage,
} from "@/lib/authErrorMessage";
import { isValidEmail, normalizeEmail } from "@/lib/emailAddress";
import { withTimeout } from "@/lib/requestTimeout";
import { useI18n } from "@/lib/i18n";
import { tx } from "@/lib/i18n.screen";
import { cn } from "@/lib/utils";

type Variant = "invitation" | "settings";
type Step = "email" | "code" | "done" | "taken";

const OTP_LENGTH = 6;

/**
 * Frontière d'erreur LOCALE et silencieuse.
 *
 * Cette carte est une fonctionnalité OPTIONNELLE. Si son backend n'est pas
 * encore déployé (ou répond en erreur), `useQuery` lève pendant le rendu :
 * sans cette frontière, tout `/app/space` et `/app/settings` deviendraient
 * blancs. On masque UNIQUEMENT la carte ; le tableau de bord et les réglages
 * restent utilisables. Aucune donnée de session ni adresse n'est journalisée.
 */
class GuestProtectionBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    console.warn("Protection du compte indisponible : carte masquée.");
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function GuestProtectionCard({ variant }: { variant: Variant }) {
  return (
    <GuestProtectionBoundary>
      <GuestProtectionCardContent variant={variant} />
    </GuestProtectionBoundary>
  );
}

function GuestProtectionCardContent({ variant }: { variant: Variant }) {
  const { lang } = useI18n();
  const convex = useConvex();
  const status = useQuery(api.guestProtection.status);
  const markPromptShown = useMutation(api.guestProtection.markPromptShown);
  const postponePrompt = useMutation(api.guestProtection.postponePrompt);
  const checkEmailProtection = useMutation(
    api.guestProtection.checkEmailProtection,
  );
  // P037.1/P037.2 — la demande ne passe jamais par `signIn` : aucun compte
  // avant preuve. La VÉRIFICATION passe par le fournisseur `email-otp`
  // (`ConvexCredentials`) : `createAccount` y est appelé dans le contexte
  // documenté, puis la bibliothèque crée la session finale du MÊME compte.
  const requestEmailLink = useAction(api.guestEmailLink.requestEmailLink);
  const { signIn } = useAuthActions();

  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const markedRef = useRef(false);
  const guestIdRef = useRef<string | null>(null);

  // L'invitation est montrée une seule fois par ouverture de page. Le
  // serveur enregistre l'affichage et bloque toute répétition le même jour.
  useEffect(() => {
    if (variant !== "invitation") return;
    if (status?.eligible !== true || markedRef.current) return;
    markedRef.current = true;
    setVisible(true);
    void markPromptShown({}).catch(() => undefined);
  }, [variant, status?.eligible, markPromptShown]);

  if (!status) return null;
  if (variant === "invitation" && (!visible || !status.isGuest)) return null;
  if (variant === "settings" && !status.isGuest && !status.protected) {
    return null;
  }

  const openDialog = () => {
    // Le statut serveur porte l'ID du compte connecté : c'est la référence
    // exacte à retrouver après la vérification du code.
    guestIdRef.current = status.userId;
    setStep("email");
    setEmail("");
    setCode("");
    setError(null);
    setOpen(true);
  };

  const handleLater = async () => {
    setVisible(false);
    await postponePrompt({}).catch(() => undefined);
  };

  const handleEmailSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const normalized = normalizeEmail(email);
    if (!isValidEmail(normalized)) {
      setError(tx("Adresse e-mail invalide."));
      return;
    }
    setLoading(true);
    try {
      const check = await checkEmailProtection({ email: normalized });
      if (!check.ok) {
        if (check.reason === "email_already_registered") {
          setEmail(normalized);
          setStep("taken");
        } else if (check.reason === "email_identity_ambiguous") {
          setError(
            tx(
              "Cette adresse ne peut pas être utilisée pour le moment. Choisissez-en une autre.",
            ),
          );
        } else {
          setError(tx("Adresse e-mail invalide."));
        }
        return;
      }
      await withTimeout(requestEmailLink({ email: normalized }));
      setEmail(normalized);
      setStep("code");
    } catch (err) {
      console.error("Email protection request failed");
      setError(emailProtectionRequestErrorMessage(err, lang));
    } finally {
      setLoading(false);
    }
  };

  const handleCodeSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      // Le fournisseur lié à la session invitée vérifie le code, attache
      // l'identité au MÊME `userId`, puis Convex Auth crée la session
      // finale. Le jeton du client est remplacé par `signIn`.
      await withTimeout(signIn("email-otp", { guestLinkCode: code }));
      // PREUVE CÔTÉ CLIENT : le compte actif doit être EXACTEMENT celui du
      // départ, et l'adresse doit y être vérifiée. Un changement de
      // `userId` est un échec. La lecture est retentée brièvement : la
      // requête réactive peut renvoyer un document antérieur.
      let fresh = await convex.query(api.users.currentUser, {});
      for (let attempt = 0; attempt < 4; attempt += 1) {
        if (fresh?._id === guestIdRef.current && fresh.email === email) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
        fresh = await convex.query(api.users.currentUser, {});
      }
      if (!fresh || fresh._id !== guestIdRef.current) {
        setError(
          tx(
            "La connexion a abouti, mais le compte actif a changé. Votre compte invité n'a pas été supprimé. Contactez le support avant de continuer.",
          ),
        );
        return;
      }
      if (fresh.email !== email) {
        setError(
          tx(
            "Le code a été accepté, mais l'adresse n'a pas été confirmée sur ce compte. Rouvrez le formulaire pour demander un nouveau code.",
          ),
        );
        return;
      }
      setStep("done");
    } catch (err) {
      console.error("Email protection verification failed");
      setError(emailProtectionCodeErrorMessage(err, lang));
      setCode("");
    } finally {
      setLoading(false);
    }
  };

  const card =
    variant === "invitation" ? (
      <section className="ln-card relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -end-10 -top-10 size-40 rounded-full bg-gold/10 blur-2xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gold/10 text-gold">
            <ShieldCheck className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-semibold text-ink">
              {tx("Votre progression compte !")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              {tx(
                "Vous avez déjà commencé à apprendre avec Kɪ́LINGO. Ajoutez votre adresse email pour retrouver votre compte, conserver vos progrès et continuer votre apprentissage sur vos autres appareils.",
              )}
            </p>
            <p className="mt-2 text-xs text-ink-3">
              {tx(
                "Vous pouvez continuer à apprendre gratuitement sans inscription.",
              )}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button onClick={openDialog} className="gap-2">
                {tx("Protéger ma progression")}
                <ArrowRight className="size-4" aria-hidden />
              </Button>
              <button
                type="button"
                onClick={() => void handleLater()}
                className="text-sm text-ink-3 underline underline-offset-4 hover:text-ink"
              >
                {tx("Plus tard")}
              </button>
            </div>
          </div>
        </div>
      </section>
    ) : (
      <section className="ln-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold">
            <ShieldCheck className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-ink">
              {status.protected
                ? tx("Compte protégé")
                : tx("Protéger mon compte")}
            </h2>
            <p className="mt-1 text-xs text-ink-3">
              {status.protected && status.email
                ? status.email
                : tx(
                    "Ajoutez votre adresse email pour retrouver votre progression sur vos autres appareils.",
                  )}
            </p>
          </div>
        </div>
        {!status.protected && status.isGuest && (
          <Button onClick={openDialog} variant="outline" className="gap-2">
            <Mail className="size-4" aria-hidden />
            {tx("Protéger mon compte")}
          </Button>
        )}
      </section>
    );

  return (
    <>
      {card}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-gold" aria-hidden />
              {step === "done"
                ? tx("Votre compte est protégé")
                : tx("Protéger ma progression")}
            </DialogTitle>
            <DialogDescription>
              {step === "done"
                ? tx(
                    "Votre progression reste liée à ce même compte. L'invitation ne réapparaîtra plus.",
                  )
                : step === "taken"
                  ? tx(
                      "Cette adresse est déjà associée à un compte Kɪ́LINGO.",
                    )
                  : tx(
                      "Ajoutez votre adresse email pour retrouver votre compte et conserver vos progrès.",
                    )}
            </DialogDescription>
          </DialogHeader>

          {step === "done" && (
            <div className="space-y-4">
              <p className="rounded-xl border border-emerald-400/25 bg-emerald-400/5 p-3 text-sm text-emerald-200">
                {tx("Adresse vérifiée : {email}", { email })}
              </p>
              <Button onClick={() => setOpen(false)} className="w-full">
                {tx("Fermer")}
              </Button>
            </div>
          )}

          {step === "taken" && (
            <div className="space-y-4">
              <p className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-sm leading-relaxed text-ink-2">
                {tx(
                  "Votre compte invité actuel n'a pas été modifié. Pour utiliser l'autre compte, déconnectez-vous, puis connectez-vous avec cette adresse.",
                )}
              </p>
              <p className="text-xs text-ink-3">
                {tx(
                  "Aucune donnée n'a été fusionnée et aucune progression n'a été perdue.",
                )}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setStep("email");
                    setError(null);
                  }}
                >
                  {tx("Choisir une autre adresse")}
                </Button>
                <Button onClick={() => setOpen(false)}>
                  {tx("Fermer")}
                </Button>
              </div>
            </div>
          )}

          {step === "email" && (
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <label className="block">
                <span className="font-mono text-[0.625rem] tracking-widest text-ink-3 uppercase">
                  {tx("Adresse email")}
                </span>
                <div className="relative mt-2">
                  <Mail className="absolute top-3 left-3 size-4 text-ink-3" />
                  <Input
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={loading}
                    placeholder="name@example.com"
                    className="border-white/10 bg-noir-3/60 pl-9 text-ink placeholder:text-ink-3 focus-visible:border-gold/50 focus-visible:ring-gold/20"
                  />
                </div>
              </label>
              {error && <p className="text-sm text-red-400">{error}</p>}
              <p className="text-xs text-ink-3">
                {tx(
                  "Nous envoyons un code à cette adresse. Elle ne devient définitive qu'après vérification.",
                )}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={loading} className="gap-2">
                  {loading ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <>
                      {tx("Recevoir le code")}
                      <ArrowRight className="size-4" aria-hidden />
                    </>
                  )}
                </Button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="text-sm text-ink-3 hover:text-ink"
                >
                  {tx("Plus tard")}
                </button>
              </div>
            </form>
          )}

          {step === "code" && (
            <form onSubmit={handleCodeSubmit} className="space-y-4">
              <p className="text-sm text-ink-2">
                {tx("Code envoyé à {email}.", { email })}
              </p>
              <div className="flex justify-center">
                <InputOTP
                  value={code}
                  onChange={setCode}
                  maxLength={OTP_LENGTH}
                  disabled={loading}
                  autoFocus
                >
                  <InputOTPGroup>
                    {Array.from({ length: OTP_LENGTH }).map((_, index) => (
                      <InputOTPSlot key={index} index={index} />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </div>
              {error && (
                <p className="text-center text-sm text-red-400">{error}</p>
              )}
              <Button
                type="submit"
                disabled={loading || code.length !== OTP_LENGTH}
                className={cn("w-full gap-2")}
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    {tx("Vérification…")}
                  </>
                ) : (
                  tx("Vérifier le code")
                )}
              </Button>
              <div className="flex justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setCode("");
                    setError(null);
                  }}
                  className="text-ink-3 hover:text-ink"
                >
                  {tx("Changer d'adresse")}
                </button>
                <button
                  type="button"
                  onClick={() => void handleLater().then(() => setOpen(false))}
                  className="text-ink-3 hover:text-ink"
                >
                  {tx("Plus tard")}
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
