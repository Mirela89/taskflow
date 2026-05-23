import { useState, useEffect } from "react";

export type NotificationType =
  | "task_assigned"
  | "task_status_change"
  | "task_updated"
  | "new_comment";

export type NotificationPreferences = {
  enabled: Record<NotificationType, boolean>;
};

const DEFAULT_PREFERENCES: NotificationPreferences = {
  enabled: {
    task_assigned: true,
    task_status_change: true,
    task_updated: true,
    new_comment: true,
  },
};

export function useNotificationPreferences() {
  const [preferences, setPreferences] = useState<NotificationPreferences>(() => {
    try {
      const stored = localStorage.getItem("notificationPreferences");
      return stored ? JSON.parse(stored) : DEFAULT_PREFERENCES;
    } catch {
      return DEFAULT_PREFERENCES;
    }
  });

  useEffect(() => {
    localStorage.setItem("notificationPreferences", JSON.stringify(preferences));
  }, [preferences]);

  const toggleType = (type: NotificationType) => {
    setPreferences((prev) => ({
      ...prev,
      enabled: {
        ...prev.enabled,
        [type]: !prev.enabled[type],
      },
    }));
  };

  return { preferences, toggleType };
}