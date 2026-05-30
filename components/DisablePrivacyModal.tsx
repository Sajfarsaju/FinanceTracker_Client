"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Lock } from "lucide-react";
import { ApiError, verifyAccountPassword } from "@/lib/api";

type DisablePrivacyModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerified: () => void;
};

export function DisablePrivacyModal({
  open,
  onOpenChange,
  onVerified,
}: DisablePrivacyModalProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPassword("");
    setShowPassword(false);
    setInlineError(null);
  }, [open]);

  const handleClose = (next: boolean) => {
    if (!next) {
      setPassword("");
      setInlineError(null);
      setShowPassword(false);
    }
    onOpenChange(next);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInlineError(null);
    const pwd = password;
    if (!pwd.trim()) {
      setInlineError("Password is required");
      return;
    }
    setSubmitting(true);
    try {
      await verifyAccountPassword(pwd);
      onVerified();
      setPassword("");
      setInlineError(null);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setInlineError("Incorrect password");
      } else if (err instanceof ApiError && err.status === 404) {
        // Generic Express 404 = route missing on the running API (restart backend).
        if (err.message === "Not found") {
          setInlineError(
            "Password check is unavailable — the API you are running does not expose this route yet. Stop and restart the FinanceTracker backend (so it loads the latest routes), then try again.",
          );
        } else if (err.message === "User not found") {
          setInlineError(
            "This session no longer matches an account in the database. Sign out and sign in again.",
          );
        } else {
          setInlineError(err.message);
        }
      } else {
        setInlineError(
          err instanceof ApiError ? err.message : "Something went wrong",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="glass max-w-md border-primary/30 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Lock className="h-5 w-5 text-primary" aria-hidden />
            Turn off privacy mode
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Enter your account password to show amounts and category labels again.
        </p>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="privacy-off-password">Password</Label>
            <div className="relative">
              <Input
                id="privacy-off-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (inlineError) setInlineError(null);
                }}
                autoComplete="current-password"
                className="pr-10 glass border-primary/25"
                aria-invalid={Boolean(inlineError)}
                aria-describedby={
                  inlineError ? "privacy-off-password-error" : undefined
                }
              />
              <button
                type="button"
                tabIndex={-1}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {inlineError && (
              <p
                id="privacy-off-password-error"
                className="text-sm text-destructive"
                role="alert"
              >
                {inlineError}
              </p>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="electric" disabled={submitting}>
              {submitting ? "Verifying…" : "Turn off privacy"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
