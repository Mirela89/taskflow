/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import axios from "@/lib/axios";
import {
  Container,
  Form as BootstrapForm,
  Button,
  Alert,
  Spinner,
} from "react-bootstrap";
import { toast } from "react-toastify";
import { useUser } from "@/contexts/UserContext";

interface UserData {
  email: string;
  firstName: string;
  lastName: string;
}

export default function EditProfilePage() {
  const [form, setForm] = useState<UserData>({
    email: "",
    firstName: "",
    lastName: "",
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const router = useRouter();
  const { refreshUser } = useUser();

  // preluăm datele utilizatorului
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await axios.get<{ user: UserData }>(
          "/user/user-public-data"
        );
        setForm(response.data.user);
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      } catch (err: any) {
        setError("Nu s-au putut încărca datele utilizatorului.");
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdating(true);
    setError(null);

    try {
      // Trimitem DOAR firstName și lastName
      await axios.put("/user/update-profile", {
        firstName: form.firstName,
        lastName: form.lastName,
      });

      await refreshUser();
      toast.success("Profil actualizat cu succes!");
      router.replace("/my-account");
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.errors?.[0]?.msg ||
        "Eroare la actualizarea profilului.";

      setError(msg);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner />
      </Container>
    );
  }

  return (
    <Container className="py-4" style={{ maxWidth: "600px" }}>
      <h2 className="mb-4">Editează profilul</h2>

      {error && <Alert variant="danger">{error}</Alert>}

      <BootstrapForm onSubmit={handleSubmit}>
        {/* Email DOAR pentru afișare, nu editabil */}
        <BootstrapForm.Group className="mb-3">
          <BootstrapForm.Label>Email</BootstrapForm.Label>
          <BootstrapForm.Control
            type="email"
            value={form.email}
            disabled
            readOnly
          />
        </BootstrapForm.Group>

        <BootstrapForm.Group className="mb-3">
          <BootstrapForm.Label>Prenume</BootstrapForm.Label>
          <BootstrapForm.Control
            type="text"
            name="firstName"
            value={form.firstName}
            onChange={handleChange}
            required
          />
        </BootstrapForm.Group>

        <BootstrapForm.Group className="mb-3">
          <BootstrapForm.Label>Nume</BootstrapForm.Label>
          <BootstrapForm.Control
            type="text"
            name="lastName"
            value={form.lastName}
            onChange={handleChange}
            required
          />
        </BootstrapForm.Group>

        <div className="d-flex gap-2">
          <Button
            variant="secondary"
            type="button"
            onClick={() => router.push("/my-account")}
          >
            Înapoi
          </Button>

          <Button variant="primary" type="submit" disabled={updating}>
            {updating ? "Se salvează..." : "Salvează modificările"}
          </Button>
        </div>
      </BootstrapForm>
    </Container>
  );
}