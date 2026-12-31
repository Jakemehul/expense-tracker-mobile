import { useNavigation, usePreventRemove } from "@react-navigation/native";
import { useRef } from "react";
import { Alert } from "react-native";

/**
 * Ask before leaving a screen that has unsaved changes.
 * Covers the phone's Back button and swipe, the ✕ and the Cancel button.
 *
 * Returns a function to call after a successful save, so saving never asks.
 */
export function useDiscardWarning(hasChanges: boolean) {
  const navigation = useNavigation();
  const saved = useRef(false);

  usePreventRemove(hasChanges, ({ data }) => {
    const leave = () => navigation.dispatch(data.action);

    if (saved.current) {
      leave();
      return;
    }

    Alert.alert(
      "Discard changes?",
      "What you entered has not been saved.",
      [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: leave },
      ],
      // Pressing Back again closes this box and keeps the entry
      { cancelable: true },
    );
  });

  return () => {
    saved.current = true;
  };
}
