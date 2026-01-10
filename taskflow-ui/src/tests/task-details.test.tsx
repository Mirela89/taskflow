import { render, screen } from "@testing-library/react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import TaskDetailsPage from "@/app/task/[id]/page";
import axios from "@/lib/axios";

let paramsId = "7";
const router = {
  replace: vi.fn(),
  back: vi.fn(),
  push: vi.fn(),
};

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: paramsId }),
  useRouter: () => router,
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/contexts/UserContext", () => ({
  useUser: () => ({
    user: {
      id: 1,
      firstName: "Ana",
      role: "manager",
      email: "ana@test.com",
    },
    loading: false,
  }),
}));

vi.mock("react-toastify", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("@/lib/axios", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

const mockedAxios = axios as unknown as {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
  put: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
};

const baseTask = {
  id: 7,
  title: "Task test",
  description: "Descriere test",
  status: "in_progress",
  priority: "medium",
  dueDate: "2025-01-02T00:00:00Z",
  storyPointEstimate: 3,
  updatedAt: "2025-01-02T10:00:00Z",
  createdBy: 2,
  projectId: 10,
  project: { id: 10, name: "Proiect test", createdBy: 2 },
  assignedTo: 1,
  assignee: { id: 1, firstName: "Ana", lastName: "Pop" },
  sprint: null,
  isFavorite: false,
};

const baseProjectResponse = {
  project: {
    id: 10,
    name: "Proiect test",
    createdBy: 2,
    creator: { id: 2, firstName: "Creator", lastName: "Test" },
  },
  members: [],
  tasks: [],
  sprints: [],
};

const setupAxios = (overrides?: {
  comments?: Array<Record<string, unknown>>;
  projectResponse?: Record<string, unknown>;
}) => {
  mockedAxios.get.mockImplementation((url: string) => {
    if (url === "/project/my-projects") {
      return Promise.resolve({
        data: { projects: [{ id: 10, userRoleInProject: "manager" }] },
      });
    }
    if (url === "/user/user-public-data") {
      return Promise.resolve({
        data: {
          user: { firstName: "Ana", lastName: "Pop", email: "ana@test.com" },
        },
      });
    }
    if (url === "/tasks/details/7") {
      return Promise.resolve({ data: { taskDetails: baseTask } });
    }
    if (url === "/tasks/comments/all/7") {
      return Promise.resolve({
        data: { comments: overrides?.comments ?? [] },
      });
    }
    if (url === "/project/10") {
      return Promise.resolve({
        data: overrides?.projectResponse ?? baseProjectResponse,
      });
    }
    return Promise.resolve({ data: {} });
  });
};

describe("TaskDetailsPage UI", () => {
  beforeEach(() => {
    paramsId = "7";
    vi.clearAllMocks();
  });

  it("renders task title and comment author name when provided", async () => {
    setupAxios({
      comments: [
        {
          id: 1,
          taskId: 7,
          authorId: 5,
          body: "Comentariu test",
          createdAt: "2025-01-02T12:00:00Z",
          user: { id: 5, firstName: "Ion", lastName: "Ionescu" },
        },
      ],
    });

    render(<TaskDetailsPage />);

    expect(await screen.findByText("Task test")).toBeInTheDocument();
    expect(await screen.findByText("Comentarii")).toBeInTheDocument();
    expect(await screen.findByText("Ion Ionescu")).toBeInTheDocument();
  });

  it("uses project creator name when comment user is missing", async () => {
    setupAxios({
      comments: [
        {
          id: 2,
          taskId: 7,
          authorId: 2,
          body: "Comentariu fara user",
          createdAt: "2025-01-02T12:05:00Z",
        },
      ],
      projectResponse: {
        ...baseProjectResponse,
        project: {
          id: 10,
          name: "Proiect test",
          createdBy: 2,
          creator: { id: 2, firstName: "Maria", lastName: "Creator" },
        },
      },
    });

    render(<TaskDetailsPage />);

    expect(await screen.findByText("Maria Creator")).toBeInTheDocument();
  });
});
