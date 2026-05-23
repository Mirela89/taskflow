"use client";

import { useCallback, useEffect, useState } from "react";
import { NavDropdown, Badge, Spinner, Button, Form, Modal } from "react-bootstrap";
import axios from "@/lib/axios";
import { FaBell, FaTrashAlt, FaCog } from "react-icons/fa";

type NotificationType =
  | "task_assigned"
  | "task_status_change"
  | "task_updated"
  | "new_comment";

type NotificationItem = {
  id: number;
  userId: number;
  message: string;
  notificationType: NotificationType;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
};

type NotificationPreferences = {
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

function formatTime(value: string) {
  const d = new Date(value);
  return d.toLocaleString("ro-RO", { dateStyle: "short", timeStyle: "short" });
}

function typeLabel(t: NotificationType) {
  switch (t) {
    case "task_assigned":      return "Task asignat";
    case "task_status_change": return "Status schimbat";
    case "task_updated":       return "Task actualizat";
    case "new_comment":        return "Comentariu nou";
    default:                   return "Notificare";
  }
}

function loadPreferences(): NotificationPreferences {
  try {
    const stored = localStorage.getItem("notificationPreferences");
    return stored ? JSON.parse(stored) : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function savePreferences(prefs: NotificationPreferences) {
  try {
    localStorage.setItem("notificationPreferences", JSON.stringify(prefs));
  } catch {
    // localStorage indisponibil
  }
}

export default function NotificationsDropdown() {
  const [unreadCount, setUnreadCount]     = useState(0);
  const [items, setItems]                 = useState<NotificationItem[]>([]);
  const [loading, setLoading]             = useState(false);
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);
  const [showSettings, setShowSettings]   = useState(false);
  const [snoozedUntil, setSnoozedUntil]   = useState<Record<number, Date>>({});
  const [preferences, setPreferences]     = useState<NotificationPreferences>(loadPreferences);

  // ── Preferinte ──────────────────────────────────────────────
  const toggleType = (type: NotificationType) => {
    setPreferences((prev) => {
      const next = {
        ...prev,
        enabled: { ...prev.enabled, [type]: !prev.enabled[type] },
      };
      savePreferences(next);
      return next;
    });
  };

  // ── Snooze ───────────────────────────────────────────────────
  const snoozeNotification = (id: number, minutes: number) => {
    const until = new Date(Date.now() + minutes * 60 * 1000);
    setSnoozedUntil((prev) => ({ ...prev, [id]: until }));
  };

  const isSnoozed = (id: number) => {
    const until = snoozedUntil[id];
    return until && until > new Date();
  };

  // ── API calls ────────────────────────────────────────────────
  const fetchUnreadCount = useCallback(async () => {
    const res = await axios.get<{ count: number }>("/notifications/unread/count");
    setUnreadCount(res.data.count ?? 0);
  }, []);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get<NotificationItem[]>("/notifications");
      setItems(res.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchNotifications(), fetchUnreadCount()]);
  }, [fetchNotifications, fetchUnreadCount]);

  useEffect(() => {
    fetchUnreadCount();
  }, [fetchUnreadCount]);

  const markOneRead = async (id: number) => {
    await axios.patch(`/notifications/${id}/read`);
    await refreshAll();
  };

  const markAllRead = async () => {
    await axios.patch(`/notifications/read-all`);
    await refreshAll();
  };

  const deleteNotification = async (id: number) => {
    await axios.delete(`/notifications/${id}`);
    await refreshAll();
  };

  // ── Filtrare ─────────────────────────────────────────────────
  const visibleItems = (showUnreadOnly ? items.filter((n) => !n.isRead) : items)
    .filter((n) => preferences.enabled[n.notificationType])
    .filter((n) => !isSnoozed(n.id));

  // ── Render ───────────────────────────────────────────────────
  return (
    <>
      <NavDropdown
        align="end"
        id="notifications-dropdown"
        title={
          <span className="position-relative d-inline-flex align-items-center">
            <FaBell style={{ fontSize: 18 }} />
            {unreadCount > 0 && (
              <Badge
                bg="danger"
                pill
                className="position-absolute top-0 start-100 translate-middle"
                style={{ fontSize: 11, padding: "4px 6px" }}
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </Badge>
            )}
          </span>
        }
        onToggle={(isOpen) => {
          if (isOpen) refreshAll();
          else setShowUnreadOnly(false);
        }}
      >
        <div style={{ width: 360, maxHeight: 480, overflowY: "auto" }}>

          {/* Header */}
          <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
            <div className="fw-semibold">Notificări</div>
            <div className="d-flex gap-2 align-items-center">
              <FaCog
                title="Setări notificări"
                style={{ cursor: "pointer", color: "#6c757d", fontSize: 14 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowSettings(true);
                }}
                onMouseOver={(e) => (e.currentTarget.style.color = "#333")}
                onMouseOut={(e) => (e.currentTarget.style.color = "#6c757d")}
              />
              <Button
                size="sm"
                variant="link"
                className="p-0"
                disabled={unreadCount === 0}
                onClick={markAllRead}
              >
                Marchează toate
              </Button>
            </div>
          </div>

          {/* Toggle doar necitite */}
          <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
            <div className="small text-muted">Doar necitite</div>
            <Form.Check
              type="switch"
              checked={showUnreadOnly}
              onChange={(e) => setShowUnreadOnly(e.target.checked)}
            />
          </div>

          {/* Lista notificări */}
          {loading ? (
            <div className="py-4 text-center">
              <Spinner animation="border" size="sm" />
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="px-3 py-3 text-muted small">
              {showUnreadOnly
                ? "Nu ai notificări necitite."
                : "Nu ai notificări."}
            </div>
          ) : (
            visibleItems.slice(0, 15).map((n) => (
              <div
                key={n.id}
                className="px-3 py-2 border-bottom"
                style={{ background: n.isRead ? "transparent" : "#eef5ff" }}
              >
                {/* Rândul de sus: tip, timp, ștergere */}
                <div className="d-flex justify-content-between align-items-center gap-2">
                  <div className="small fw-semibold">
                    {typeLabel(n.notificationType)}
                  </div>
                  <div className="text-muted small">{formatTime(n.createdAt)}</div>
                  <FaTrashAlt
                    title="Șterge notificarea"
                    style={{ cursor: "pointer", fontSize: 13, color: "#6c757d", flexShrink: 0 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotification(n.id);
                    }}
                    onMouseOver={(e) => (e.currentTarget.style.color = "#dc3545")}
                    onMouseOut={(e) => (e.currentTarget.style.color = "#6c757d")}
                  />
                </div>

                {/* Mesaj */}
                <div
                  className="small text-muted mt-1"
                  style={{ cursor: "pointer" }}
                  onClick={() => markOneRead(n.id)}
                >
                  {n.message}
                </div>

                {/* Rândul de jos: marchează + snooze */}
                <div className="d-flex justify-content-between align-items-center mt-1">
                  {!n.isRead ? (
                    <span
                      className="small text-primary"
                      style={{ cursor: "pointer" }}
                      onClick={() => markOneRead(n.id)}
                    >
                      Marchează ca citită
                    </span>
                  ) : (
                    <span />
                  )}

                  {/* Snooze */}
<div className="mt-2 pt-1 border-top d-flex align-items-center gap-2 flex-wrap">
  <span style={{ fontSize: 11, color: "#6c757d", whiteSpace: "nowrap" }}>⏱ Amână:</span>
  {[
    { label: "30 min", value: 30 },
    { label: "1 oră",  value: 60 },
    { label: "3 ore",  value: 180 },
    { label: "Mâine",  value: 60 * 16 },
  ].map((opt) => (
    <button
      key={opt.value}
      onClick={(e) => {
        e.stopPropagation();
        snoozeNotification(n.id, opt.value);
      }}
      style={{
        fontSize: 11,
        padding: "2px 8px",
        borderRadius: "99px",
        border: "1px solid #dee2e6",
        background: "#f8f9fa",
        color: "#495057",
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
      onMouseOver={(e) => {
        e.currentTarget.style.background = "#e9ecef";
        e.currentTarget.style.borderColor = "#adb5bd";
      }}
      onMouseOut={(e) => {
        e.currentTarget.style.background = "#f8f9fa";
        e.currentTarget.style.borderColor = "#dee2e6";
      }}
    >
      {opt.label}
    </button>
  ))}
</div>
                </div>
              </div>
            ))
          )}
        </div>
      </NavDropdown>

      {/* Modal setări notificări */}
      <Modal
        show={showSettings}
        onHide={() => setShowSettings(false)}
        centered
        size="sm"
      >
        <Modal.Header closeButton>
          <Modal.Title style={{ fontSize: 15 }}>Setări notificări</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-muted small mb-3">
            Alege ce tipuri de notificări dorești să primești.
          </p>
          {(
            [
              { type: "task_assigned"      as NotificationType, label: "Task asignat" },
              { type: "task_status_change" as NotificationType, label: "Status schimbat" },
              { type: "task_updated"       as NotificationType, label: "Task actualizat" },
              { type: "new_comment"        as NotificationType, label: "Comentariu nou" },
            ]
          ).map(({ type, label }) => (
            <div
              key={type}
              className="d-flex justify-content-between align-items-center py-2 border-bottom"
            >
              <span style={{ fontSize: 14 }}>{label}</span>
              <Form.Check
                type="switch"
                id={`notif-toggle-${type}`}
                checked={preferences.enabled[type]}
                onChange={() => toggleType(type)}
              />
            </div>
          ))}
        </Modal.Body>
        <Modal.Footer className="py-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowSettings(false)}
          >
            Salvează
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}