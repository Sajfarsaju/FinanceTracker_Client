"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Lock, Sparkles, TrendingUp, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { toast } from "react-toastify";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

export default function AuthPage() {
  const router = useRouter();
  const {
    login,
    register,
    verifySignup,
    resendSignupOtp,
    forgotPassword,
    resendPasswordResetOtp,
    verifyPasswordResetOtp,
    completePasswordReset,
    loading: authLoading,
    user,
  } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [otpPhase, setOtpPhase] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  /** Forgot: email → reset OTP alone → new password after server verifies code */
  const [forgotFlow, setForgotFlow] = useState(false);
  const [forgotStep, setForgotStep] = useState<1 | 2 | 3>(1);
  const [resetEmail, setResetEmail] = useState("");
  const [passwordResetProceedToken, setPasswordResetProceedToken] = useState("");
  const [newPasswordReset, setNewPasswordReset] = useState("");
  const [confirmPasswordReset, setConfirmPasswordReset] = useState("");

  useEffect(() => {
    if (!authLoading && user) router.replace("/");
  }, [authLoading, user, router]);

  useEffect(() => {
    setOtpPhase(false);
    setOtp("");
    setVerificationEmail("");
    setForgotFlow(false);
    setForgotStep(1);
    setResetEmail("");
    setPasswordResetProceedToken("");
    setNewPasswordReset("");
    setConfirmPasswordReset("");
  }, [isLogin]);

  function exitForgotFlow() {
    setForgotFlow(false);
    setForgotStep(1);
    setOtp("");
    setNewPasswordReset("");
    setConfirmPasswordReset("");
    setResetEmail("");
    setPasswordResetProceedToken("");
  }

  async function handleForgotSendEmail(e: React.FormEvent) {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    if (!em) {
      toast.error("Enter your email.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await forgotPassword(em);
      setResetEmail(em);
      setOtp("");
      setPasswordResetProceedToken("");
      setNewPasswordReset("");
      setConfirmPasswordReset("");
      setForgotStep(2);
      toast.success(
        res?.message ??
          "A reset code has been sent. Check your email (and spam folder)."
      );
    } catch (err) {
      if (err instanceof ApiError) {
        const noAccountMsg =
          "This email isn't registered. Sign up or check for typos.";
        if (err.status === 404) {
          const m = err.message.trim();
          const generic404 =
            m === "Not found" || /^Request failed \(404\)/i.test(m) || m.length === 0;
          toast.error(generic404 ? noAccountMsg : err.message);
        } else {
          toast.error(err.message);
        }
      } else {
        toast.error("Something went wrong");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotVerifyResetCode() {
    if (!resetEmail.trim()) {
      toast.error("Send a reset code first (go back one step).");
      return;
    }
    const code = otp.replace(/\s/g, "");
    if (!/^\d{6}$/.test(code)) {
      toast.error("Enter exactly six digits from the password-reset email.");
      return;
    }
    setSubmitting(true);
    try {
      const { resetToken } = await verifyPasswordResetOtp(resetEmail, code);
      setPasswordResetProceedToken(resetToken);
      setNewPasswordReset("");
      setConfirmPasswordReset("");
      setForgotStep(3);
      toast.success("Reset code accepted. Pick a strong new password below.");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 404) {
          toast.error(
            "API route not found. Start the backend (port 5000), restart Next.js so `/api/*` proxies to it, remove NEXT_PUBLIC_API_URL if it pointed at localhost:3000, or clear it."
          );
          return;
        }
        if (err.status === 400) {
          toast.error(err.message);
          return;
        }
        toast.error(`Password reset: ${err.message}`);
        return;
      }
      toast.error("Could not verify the reset code.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotSaveNewPassword() {
    if (!passwordResetProceedToken) {
      toast.error("Verify the reset code on the previous step first.");
      return;
    }
    if (newPasswordReset.length < 6)
      return void toast.error("New password must be at least 6 characters.");
    if (newPasswordReset !== confirmPasswordReset) {
      toast.error("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await completePasswordReset(
        passwordResetProceedToken,
        newPasswordReset
      );
      toast.success(res?.message ?? "Password updated. Sign in with your new password.");
      exitForgotFlow();
      setIsLogin(true);
      setPassword("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save password");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendResetOtp() {
    setSubmitting(true);
    try {
      await resendPasswordResetOtp(resetEmail);
      toast.success("A new reset code has been sent.");
      setOtp("");
      setPasswordResetProceedToken("");
      if (forgotStep === 3) setForgotStep(2);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not resend code");
    } finally {
      setSubmitting(false);
    }
  }

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (isLogin) {
        await login(email, password);
        toast.success("Welcome back!");
        router.replace("/");
      } else {
        await register(email, password, fullName || undefined);
        setVerificationEmail(email.trim().toLowerCase());
        setOtp("");
        setOtpPhase(true);
        toast.success("Check your email for the 6-digit verification code.");
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    const code = otp.trim();
    if (code.length !== 6) {
      toast.error("Enter all 6 digits.");
      return;
    }
    setSubmitting(true);
    try {
      await verifySignup(verificationEmail, code);
      toast.success("Email verified — welcome!");
      router.replace("/");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Verification failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setSubmitting(true);
    try {
      await resendSignupOtp(verificationEmail);
      toast.success("A new code has been sent.");
      setOtp("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not resend code");
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
    }).format(amount);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background/80 to-primary/5 flex items-center justify-center">
        <motion.div
          className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full"
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
        />
      </div>
    );
  }

  if (user) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background/80 to-primary/5 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          className="absolute top-1/4 left-1/4 w-64 h-64 bg-primary/10 rounded-full blur-3xl"
          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl"
          animate={{ scale: [1.2, 1, 1.2], opacity: [0.2, 0.5, 0.2] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-8 items-center z-10">
        <motion.div
          className="hidden lg:block space-y-8"
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8 }}
        >
          <div className="space-y-4">
            <motion.div
              className="flex items-center space-x-3"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <div className="w-12 h-12 bg-gradient-to-br from-primary to-accent rounded-xl flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-primary-foreground" />
              </div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                FinanceFlow
              </h1>
            </motion.div>

            <p className="text-xl text-muted-foreground">
              Transform your financial journey with intelligent tracking and beautiful insights
            </p>
          </div>

          <div className="space-y-6">
            {[
              {
                icon: Sparkles,
                title: "Smart Analytics",
                description: "AI-powered insights to optimize your spending habits",
                amount: 45280,
              },
              {
                icon: TrendingUp,
                title: "Real-time Tracking",
                description: "Monitor your income and expenses with live updates",
                amount: 12750,
              },
              {
                icon: Lock,
                title: "Privacy First",
                description: "Secure data protection with category obfuscation",
                amount: 8900,
              },
            ].map((feature, index) => (
              <motion.div
                key={feature.title}
                className="glass-card p-6 rounded-2xl border border-border/50"
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: index * 0.2 }}
                whileHover={{ scale: 1.02, y: -5 }}
              >
                <div className="flex items-start space-x-4">
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                    <feature.icon className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                    <p className="text-lg font-bold text-primary mt-2">
                      {formatCurrency(feature.amount)}
                    </p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <motion.div
          className="w-full max-w-md mx-auto"
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8 }}
        >
          <Card className="glass-card border-border/50 shadow-2xl">
            <CardHeader className="text-center space-y-2">
              <CardTitle className="text-2xl font-bold">
                {forgotFlow && forgotStep === 1
                  ? "Forgot password"
                  : forgotFlow && forgotStep === 2
                    ? "Verify reset code"
                    : forgotFlow && forgotStep === 3
                      ? "Choose new password"
                      : otpPhase
                      ? "Verify your email"
                      : isLogin
                        ? "Welcome Back"
                        : "Create Account"}
              </CardTitle>
              <CardDescription>
                {forgotFlow && forgotStep === 1 ? (
                  "We'll email you a six-digit code to verify it's you."
                ) : forgotFlow && forgotStep === 2 ? (
                  <>
                    Password reset code sent to{" "}
                    <span className="text-foreground font-medium">{resetEmail}</span>.
                    Enter only the digits from this reset email—not the code for new sign-ups.
                  </>
                ) : forgotFlow && forgotStep === 3 ? (
                  <>Your reset code was checked. Choose a password (step 2 of 2).</>
                ) : otpPhase ? (
                  <>
                    Enter the code sent to{" "}
                    <span className="text-foreground font-medium">{verificationEmail}</span>
                  </>
                ) : isLogin ? (
                  "Sign in with email and password"
                ) : (
                  "We'll send a 6-digit code to confirm your email"
                )}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
              <AnimatePresence mode="wait">
                {forgotFlow && forgotStep === 1 ? (
                  <motion.form
                    key="forgot-email"
                    onSubmit={handleForgotSendEmail}
                    className="space-y-4"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16 }}
                    transition={{ duration: 0.25 }}
                  >
                    <div className="space-y-2">
                      <Label htmlFor="reset-email-forgot">Email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="reset-email-forgot"
                          type="email"
                          placeholder="your@email.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          className="pl-10 transition-all duration-200 focus:ring-2 focus:ring-primary/20"
                          autoComplete="email"
                        />
                      </div>
                    </div>
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={submitting}
                    >
                      {submitting ? "Sending…" : "Send reset code"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full"
                      onClick={exitForgotFlow}
                    >
                      Back to sign in
                    </Button>
                  </motion.form>
                ) : forgotFlow && forgotStep === 2 ? (
                  <motion.div
                    key="forgot-verify-code"
                    className="space-y-4"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16 }}
                    transition={{ duration: 0.25 }}
                  >
                    <p className="text-xs text-muted-foreground text-center rounded-md bg-muted/50 border border-border/60 px-3 py-2">
                      Codes expire in 15 minutes. In dev without SMTP, the reset code prints in your API server terminal—not the signup code screen.
                    </p>
                    <div className="flex justify-center" aria-live="polite">
                      <InputOTP value={otp} onChange={setOtp} maxLength={6}>
                        <InputOTPGroup>
                          {Array.from({ length: 6 }).map((_, i) => (
                            <InputOTPSlot key={i} index={i} />
                          ))}
                        </InputOTPGroup>
                      </InputOTP>
                    </div>
                    <Button
                      type="button"
                      className="w-full"
                      disabled={otp.length !== 6 || submitting}
                      onClick={handleForgotVerifyResetCode}
                    >
                      {submitting ? "Verifying…" : "Verify reset code"}
                    </Button>
                    <div className="flex flex-col gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        disabled={submitting}
                        onClick={handleResendResetOtp}
                      >
                        Resend reset code
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full"
                        onClick={() => {
                          setForgotStep(1);
                          setOtp("");
                          setPasswordResetProceedToken("");
                        }}
                      >
                        Different email
                      </Button>
                    </div>
                  </motion.div>
                ) : forgotFlow && forgotStep === 3 ? (
                  <motion.div
                    key="forgot-new-password"
                    className="space-y-4"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16 }}
                    transition={{ duration: 0.25 }}
                  >
                    <div className="flex items-start gap-3 rounded-lg border border-primary/25 bg-primary/5 px-3 py-3 text-sm text-left">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-primary mt-0.5" aria-hidden />
                      <div>
                        <p className="font-medium text-foreground">Reset code verified</p>
                        <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                          Your password is not changed until you save below. This step uses a short-lived session from the server—if you resend a code, you must verify again.
                        </p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="new-pw-reset">New password</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="new-pw-reset"
                          type="password"
                          placeholder="At least 6 characters"
                          value={newPasswordReset}
                          onChange={(e) => setNewPasswordReset(e.target.value)}
                          minLength={6}
                          className="pl-10"
                          autoComplete="new-password"
                          disabled={submitting}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirm-pw-reset">Confirm password</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="confirm-pw-reset"
                          type="password"
                          placeholder="Repeat new password"
                          value={confirmPasswordReset}
                          onChange={(e) => setConfirmPasswordReset(e.target.value)}
                          minLength={6}
                          className="pl-10"
                          autoComplete="new-password"
                          disabled={submitting}
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      className="w-full"
                      disabled={
                        submitting ||
                        newPasswordReset.length < 6 ||
                        confirmPasswordReset.length < 6
                      }
                      onClick={handleForgotSaveNewPassword}
                    >
                      {submitting ? "Saving…" : "Save new password"}
                    </Button>
                    <div className="flex flex-col gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        disabled={submitting}
                        onClick={handleResendResetOtp}
                      >
                        Resend reset code
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full"
                        onClick={() => {
                          setForgotStep(2);
                          setPasswordResetProceedToken("");
                          setOtp("");
                        }}
                      >
                        Use a different code
                      </Button>
                    </div>
                  </motion.div>
                ) : !otpPhase ? (
                  <motion.form
                    key="auth-form"
                    onSubmit={handleAuth}
                    className="space-y-4"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16 }}
                    transition={{ duration: 0.25 }}
                  >
                    {!isLogin && (
                      <div className="space-y-2">
                        <Label htmlFor="fullName">Full Name</Label>
                        <Input
                          id="fullName"
                          type="text"
                          placeholder="Enter your full name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="transition-all duration-200 focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                    )}

                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="email"
                          type="email"
                          placeholder="your@email.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          className="pl-10 transition-all duration-200 focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="password">Password</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="password"
                          type="password"
                          placeholder={isLogin ? "Your password" : "At least 6 characters"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          minLength={isLogin ? undefined : 6}
                          className="pl-10 transition-all duration-200 focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                    </div>

                    {isLogin && (
                      <div className="text-right text-sm">
                        <button
                          type="button"
                          className="text-primary hover:underline font-medium"
                          onClick={() => {
                            setForgotFlow(true);
                            setForgotStep(1);
                            setPasswordResetProceedToken("");
                            setOtpPhase(false);
                          }}
                        >
                          Forgot password?
                        </button>
                      </div>
                    )}

                    <Button type="submit" className="w-full group relative overflow-hidden" disabled={submitting}>
                      <motion.div
                        className="absolute inset-0 bg-gradient-to-r from-primary to-accent"
                        initial={{ x: "-100%" }}
                        whileHover={{ x: 0 }}
                        transition={{ duration: 0.3 }}
                      />
                      <span className="relative z-10 flex items-center justify-center">
                        {submitting ? "Please wait..." : isLogin ? "Sign In" : "Send verification code"}
                        <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                      </span>
                    </Button>

                    <div className="text-center text-sm">
                      <p className="text-muted-foreground">
                        {isLogin ? "New here?" : "Already registered?"}{" "}
                        <button
                          type="button"
                          className="text-primary hover:underline font-medium"
                          onClick={() => setIsLogin(!isLogin)}
                        >
                          {isLogin ? "Create an account" : "Sign in"}
                        </button>
                      </p>
                    </div>
                  </motion.form>
                ) : (
                  <motion.div
                    key="otp-form"
                    className="space-y-6 text-center"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16 }}
                    transition={{ duration: 0.25 }}
                  >
                    <p className="text-sm text-muted-foreground">
                      Sign-up verification code (not password reset). Expires in 15 minutes; without SMTP, check the API server terminal.
                    </p>
                    <div className="flex justify-center">
                      <InputOTP value={otp} onChange={setOtp} maxLength={6}>
                        <InputOTPGroup>
                          {Array.from({ length: 6 }).map((_, i) => (
                            <InputOTPSlot key={i} index={i} />
                          ))}
                        </InputOTPGroup>
                      </InputOTP>
                    </div>
                    <Button
                      type="button"
                      className="w-full"
                      disabled={otp.length !== 6 || submitting}
                      onClick={handleVerifyOtp}
                    >
                      {submitting ? "Verifying..." : "Verify & continue"}
                    </Button>
                    <div className="flex flex-col gap-2">
                      <Button type="button" variant="outline" className="w-full" disabled={submitting} onClick={handleResend}>
                        Resend code
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full"
                        onClick={() => {
                          setOtpPhase(false);
                          setOtp("");
                        }}
                      >
                        Back to signup
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
