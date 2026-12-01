import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Register from "./Register";

jest.mock("./api", () => ({
  apiFetch: jest.fn(),
}));

const { apiFetch } = require("./api");

const mockNavigate = jest.fn();

jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

describe("Register", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("shows error when passwords do not match", () => {
    render(<Register />);

    fireEvent.change(
      screen.getByPlaceholderText("Password"),
      {
        target: { value: "Password123!" },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Confirm Password"),
      {
        target: { value: "Different123!" },
      }
    );

    fireEvent.click(
      screen.getByText("Create account")
    );

    expect(
      screen.getByText(
        "Passwords do not match."
      )
    ).toBeInTheDocument();
  });

  test("shows error when password is weak", () => {
    render(<Register />);

    fireEvent.change(
      screen.getByPlaceholderText("Password"),
      {
        target: { value: "weak" },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Confirm Password"),
      {
        target: { value: "weak" },
      }
    );

    fireEvent.click(
      screen.getByText("Create account")
    );

    expect(
      screen.getByText(/Password must be at least 12 characters/i)
    ).toBeInTheDocument();
  });

  test("shows admin success message", async () => {
    apiFetch.mockResolvedValue({
      role: "admin",
    });

    render(<Register />);

    fireEvent.change(
      screen.getByPlaceholderText("Email"),
      {
        target: { value: "admin@test.com" },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Password"),
      {
        target: { value: "Password123!!" },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Confirm Password"),
      {
        target: { value: "Password123!!" },
      }
    );

    fireEvent.click(
      screen.getByText("Create account")
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Account created as the admin/)
      ).toBeInTheDocument();
    });
  });
});
