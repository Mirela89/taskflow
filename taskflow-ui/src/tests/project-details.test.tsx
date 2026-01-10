import { render, screen, within } from "@testing-library/react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import ProjectDetails from "@/app/projects/[projectId]/page";
import axios from "@/lib/axios";

const router = {
  replace: vi.fn(),
  back: vi.fn(),
  push: vi.fn(),
};

vi.mock("next/navigation", () => ({
  useParams: () => ({ projectId: "123" }),
  useRouter: () => router,
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("react-toastify", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("@/lib/axios", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const mockedAxios = axios as unknown as {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
};

const projectResponse = {
  project: {
    id: 123,
    name: "Proiect UI",
    description: "Descriere proiect",
    dueDate: "2025-01-10T00:00:00Z",
    projectPriority: "medium",
    createdAt: "2025-01-01T00:00:00Z",
    updatedAt: "2025-01-02T00:00:00Z",
    creator: { id: 1, firstName: "Ana", lastName: "Pop", userRole: "manager" },
  },
  members: [],
  tasks: [
    {
      id: 7,
      title: "Task sprint",
      description: "Task cu sprint",
      status: "in_progress",
      priority: "medium",
      dueDate: "2025-01-10T00:00:00Z",
      createdAt: "2025-01-01T00:00:00Z",
      updatedAt: "2025-01-02T00:00:00Z",
      storyPointEstimate: 5,
      assignee: { id: 2, firstName: "Ion", lastName: "Ionescu" },
      sprint: {
        id: 1,
        name: "Sprint 1",
        startDate: "2025-01-01T00:00:00Z",
        endDate: "2025-01-15T00:00:00Z",
      },
    },
  ],
  sprints: [
    {
      id: 1,
      name: "Sprint 1",
      description: null,
      startDate: "2025-01-01T00:00:00Z",
      endDate: "2025-01-15T00:00:00Z",
    },
  ],
};

const progressResponse = {
  progress: 20,
  tasks: {
    totalTasks: 1,
    completedTasks: 0,
    remainingTasks: 1,
  },
  storyPoints: {
    totalStoryPoints: 5,
    completedStoryPoints: 2,
    remainingStoryPoints: 3,
    estimatedTasks: 1,
    unestimatedTasks: 0,
  },
};

describe("ProjectDetails UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedAxios.get.mockImplementation((url: string) => {
      if (url === "/project/123") {
        return Promise.resolve({ data: projectResponse });
      }
      if (url === "/project/123/progress") {
        return Promise.resolve({ data: progressResponse });
      }
      return Promise.resolve({ data: {} });
    });
  });

  it("renders story points progress summary", async () => {
    render(<ProjectDetails />);
    expect(await screen.findByText(/Story points finalizate/i)).toBeInTheDocument();
    expect(screen.getByText(/2\s*\/\s*5/)).toBeInTheDocument();
  });

  it("renders sprint name for tasks", async () => {
    render(<ProjectDetails />);
    expect(await screen.findByText("Sprint: Sprint 1")).toBeInTheDocument();
    expect(screen.getAllByText("5 SP").length).toBeGreaterThan(0);
  });

  it("validates sprint modal when name is missing", async () => {
    const user = userEvent.setup();
    render(<ProjectDetails />);

    const openButtons = await screen.findAllByRole("button", { name: "+ Sprint" });
    await user.click(openButtons[0]);

    const dialog = await screen.findByRole("dialog");
    const createButton = within(dialog).getByRole("button", { name: /Creea/i });
    await user.click(createButton);

    expect(
      await screen.findByText("Numele sprintului este obligatoriu.")
    ).toBeInTheDocument();
  });
  it("submits sprint modal and posts data", async () => {
    const user = userEvent.setup();
    render(<ProjectDetails />);

    const openButtons = await screen.findAllByRole("button", { name: "+ Sprint" });
    await user.click(openButtons[0]);

    const dialog = await screen.findByRole("dialog");

    const nameInput = within(dialog).getByPlaceholderText("ex: Sprint 3");
    const descriptionInput = within(dialog).getByPlaceholderText("Obiectivele sprintului...");
    const dateInputs = dialog.querySelectorAll('input[type="date"]');
    expect(dateInputs.length).toBe(2);
    const [startDateInput, endDateInput] = Array.from(dateInputs);

    await user.type(nameInput, "Sprint 2");
    await user.type(descriptionInput, "Plan sprint");
    await user.type(startDateInput, "2025-01-01");
    await user.type(endDateInput, "2025-01-10");

    const createButton = within(dialog).getByRole("button", { name: /Creea/i });
    await user.click(createButton);

    expect(mockedAxios.post).toHaveBeenCalledWith("/sprints/add-sprint", {
      projectId: 123,
      name: "Sprint 2",
      description: "Plan sprint",
      startDate: "2025-01-01",
      endDate: "2025-01-10",
    });
  });

});
