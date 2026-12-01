import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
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

  test("shows error when passwords do not match", async () => {
    render(<Register />);

    fireEvent.change(
      screen.getByPlaceholderText("Email"),
      {
        target: { value: "test@test.com" },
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
        target: { value: "Different123!!" },
      }
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /create account/i,
      })
    );

    expect(
      await screen.findByText(/passwords do not match/i)
    ).toBeInTheDocument();
  });

  test("shows error when password is weak", async () => {
    render(<Register />);

    fireEvent.change(
      screen.getByPlaceholderText("Email"),
      {
        target: { value: "test@test.com" },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Password"),
      {
        target: { value: "weakpass" },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Confirm Password"),
      {
        target: { value: "weakpass" },
      }
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /create account/i,
      })
    );

    expect(
      await screen.findByText(
        /password must be at least 12 characters/i
      )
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
      screen.getByRole("button", {
        name: /create account/i,
      })
    );

    expect(
      await screen.findByText(
        /account created as the admin/i
      )
    ).toBeInTheDocument();

    expect(apiFetch).toHaveBeenCalledWith(
      "/api/auth/register",
      {
        method: "POST",
        body: {
          email: "admin@test.com",
          password: "Password123!!",
        },
      }
    );
  });
});
