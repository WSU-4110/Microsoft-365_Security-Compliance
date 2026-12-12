import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import Login from "./Login";

jest.mock("./api", () => ({
  apiFetch: jest.fn(),
}));

const { apiFetch } = require("./api");

const mockNavigate = jest.fn();

jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

describe("Login", () => {
  const mockOnLogin = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("renders login form", () => {
    render(<Login onLogin={mockOnLogin} />);

    expect(
      screen.getByPlaceholderText("Email")
    ).toBeInTheDocument();

    expect(
      screen.getByPlaceholderText("Password")
    ).toBeInTheDocument();
  });

  test("successful login calls onLogin", async () => {
    apiFetch.mockResolvedValue({
      token: "token123",
      email: "test@test.com",
      role: "admin",
    });

    render(<Login onLogin={mockOnLogin} />);

    fireEvent.change(
      screen.getByPlaceholderText("Email"),
      {
        target: { value: "test@test.com" },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Password"),
      {
        target: { value: "Password123!" },
      }
    );

    fireEvent.click(
      screen.getByText("Sign In")
    );

    await waitFor(() => {
      expect(mockOnLogin).toHaveBeenCalledWith(
        "token123",
        "test@test.com",
        "admin"
      );
    });
  });

  test("displays login error", async () => {
    apiFetch.mockRejectedValue(
      new Error("Invalid credentials")
    );

    render(<Login onLogin={mockOnLogin} />);

    fireEvent.change(
      screen.getByPlaceholderText("Email"),
      {
        target: { value: "bad@test.com" },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Password"),
      {
        target: { value: "wrongpass" },
      }
    );

    fireEvent.click(
      screen.getByText("Sign In")
    );

    expect(
      await screen.findByText(
        "Invalid credentials"
      )
    ).toBeInTheDocument();
  });
});
