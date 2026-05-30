import { useState, useEffect } from "react";
import { useAuth } from "./useAuth";

export function useJustSignedIn() {
  const [justSignedIn, setJustSignedIn] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    // Check if user just signed in by checking if there's a fresh session
    const checkJustSignedIn = () => {
      const lastSignIn = sessionStorage.getItem('justSignedIn');
      if (lastSignIn && user) {
        setJustSignedIn(true);
        sessionStorage.removeItem('justSignedIn');
      }
    };

    checkJustSignedIn();
  }, [user]);

  const markAsSignedIn = () => {
    sessionStorage.setItem('justSignedIn', 'true');
  };

  const clearJustSignedIn = () => {
    setJustSignedIn(false);
  };

  return {
    justSignedIn,
    markAsSignedIn,
    clearJustSignedIn
  };
}