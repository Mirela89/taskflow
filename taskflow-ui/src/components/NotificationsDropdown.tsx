"use client";

import { useCallback, useEffect, useState } from "react";
import { NavDropdown, Badge, Spinner, Button, Form } from "react-bootstrap";
import axios from "@/lib/axios";
import { FaBell } from "react-icons/fa";
import { FaTrashAlt } from "react-icons/fa";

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

function formatTime(value: string) {
  const d = new Date(value);
  return d.toLocaleString("ro-RO", { dateStyle: "short", timeStyle: "short" });
}

function typeLabel(t: NotificationType) {
  switch (t) {
    case "task_assigned":
      return "Task asignat";
    case "task_status_change":
      return "Status schimbat";
    case "task_updated":
      return "Task actualizat";
    case "new_comment":
      return "Comentariu nou";
    default:
      return "Notificare";
  }
}

export default function NotificationsDropdown() {
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);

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
    // badge corect imediat după load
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
    await refreshAll(); // refresh listă + badge
  };

  const visibleItems = showUnreadOnly ? items.filter((n) => !n.isRead) : items;

  return (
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
        // refresh doar când se deschide dropdown-ul
        if (isOpen) refreshAll();
        else setShowUnreadOnly(false);
      }}
    >
      <div style={{ width: 360, maxHeight: 420, overflowY: "auto" }}>
        <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
          <div className="fw-semibold">Notificări</div>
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

        <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
          <div className="small text-muted">Doar necitite</div>
          <Form.Check
            type="switch"
            checked={showUnreadOnly}
            onChange={(e) => setShowUnreadOnly(e.target.checked)}
          />
        </div>

        {loading ? (
          <div className="py-4 text-center">
            <Spinner animation="border" size="sm" />
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="px-3 py-3 text-muted small">
            {showUnreadOnly ? "Nu ai notificări necitite." : "Nu ai notificări."}
          </div>
        ) : (
          visibleItems.slice(0, 15).map((n) => (
            <div
              key={n.id}
              className="px-3 py-2 border-bottom"
              style={{
                cursor: "pointer",
                background: n.isRead ? "transparent" : "#eef5ff",
              }}
              onClick={() => markOneRead(n.id)}
            >
              <div className="d-flex justify-content-between gap-2">
                <div className="small fw-semibold">{typeLabel(n.notificationType)}</div>
                <div className="text-muted small">{formatTime(n.createdAt)}</div>
                <FaTrashAlt
                  title="Șterge notificarea"
                  style={{
                    cursor: "pointer",
                    fontSize: 13,
                    color: "#6c757d",
                  }}
                  onClick={(e) => {
                    e.stopPropagation(); // IMPORTANT
                    deleteNotification(n.id);
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.color = "#dc3545")}
                  onMouseOut={(e) => (e.currentTarget.style.color = "#6c757d")}
                />
              </div>

              <div className="small text-muted">{n.message}</div>

              {!n.isRead && (
                <div className="small text-primary mt-1">Marchează ca citită</div>
              )}
            </div>
          ))
        )}
      </div>
    </NavDropdown>
  );
}