import { render, waitFor } from "@testing-library/react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import MyTasksPage from "@/app/my-tasks/page";

const router = {
  replace: vi.fn(),
  back: vi.fn(),
  push: vi.fn(),
};

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(""),
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("../contexts/UserContext", () => ({
  useUser: () => ({
    user: null,
    loading: false,
  }),
}));

vi.mock("../lib/axios", () => ({
  default: {
    get: vi.fn(),
  },
}));

describe("Auth redirect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects to login when user is missing", async () => {
    render(<MyTasksPage />);

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith("/login");
    });
  });
});
