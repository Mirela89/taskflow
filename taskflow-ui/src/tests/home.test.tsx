import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import HomePage from "@/app/page";
import axios from "@/lib/axios";

const router = {
  replace: vi.fn(),
  back: vi.fn(),
  push: vi.fn(),
};

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/contexts/UserContext", () => ({
  useUser: () => ({
    user: { id: 1, firstName: "Ana", role: "member", email: "ana@test.com" },
    loading: false,
  }),
}));

vi.mock("@/lib/axios", () => ({
  default: {
    get: vi.fn(),
  },
}));

const mockedAxios = axios as unknown as {
  get: ReturnType<typeof vi.fn>;
};

describe("HomePage UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedAxios.get.mockImplementation((url: string) => {
      if (url === "/project/my-projects") {
        return Promise.resolve({
          data: {
            projects: [
              {
                id: 10,
                name: "Project A",
                description: "Desc",
                priority: "medium",
                dueDate: "2025-01-10T00:00:00Z",
                userRoleInProject: "member",
              },
            ],
          },
        });
      }
      if (url === "/tasks/my-tasks") {
        return Promise.resolve({
          data: {
            tasks: [
              {
                id: 1,
                title: "Task A",
                status: "in_progress",
                dueDate: "2025-01-11T00:00:00Z",
                projectId: 10,
                project: { id: 10, name: "Project A" },
              },
            ],
          },
        });
      }
      if (url === "/tasks/comments/all/1") {
        return Promise.resolve({
          data: { comments: Array.from({ length: 3 }, (_, i) => ({ id: i + 1 })) },
        });
      }
      return Promise.resolve({ data: {} });
    });
  });

  it("navigates to task details when a task card is clicked", async () => {
    render(<HomePage />);

    const taskLink = await screen.findByRole("link", { name: "Task A" });
    const card = taskLink.closest('[role="button"]') as HTMLElement;
    expect(card).not.toBeNull();

    fireEvent.click(card);
    expect(router.push).toHaveBeenCalledWith("/task/1?projectId=10");
  });

  it("shows comment count for tasks", async () => {
    render(<HomePage />);

    const taskLink = await screen.findByRole("link", { name: "Task A" });
    const card = taskLink.closest('[role="button"]') as HTMLElement;
    expect(card).not.toBeNull();

    await waitFor(() => {
      expect(screen.getByText("3")).toBeInTheDocument();
    });
  });
});
