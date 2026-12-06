import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClockTimePicker } from "@/components/musafir/ClockTimePicker";
import { Forecast } from "@/components/musafir/Sections";

describe("ClockTimePicker", () => {
  it("renders the formatted time and all 12 clock hour buttons", () => {
    render(<ClockTimePicker hour={16} onChange={vi.fn()} />);

    expect(screen.getByTestId("clock-selected-time")).toHaveTextContent("4:00 PM");
    expect(screen.getByRole("button", { name: "Select 4:00 PM" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Select 9:00 AM" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Select 12:00 PM" })).toBeInTheDocument();
  });

  it("calls onChange when clicking hours on the clock face", () => {
    const onChange = vi.fn();
    render(<ClockTimePicker hour={16} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Select 9:00 AM" }));
    expect(onChange).toHaveBeenCalledWith(9);

    fireEvent.click(screen.getByRole("button", { name: "Select 2:00 PM" }));
    expect(onChange).toHaveBeenCalledWith(14);
  });

  it("toggles between 7:00 AM and 7:00 PM using AM/PM buttons", () => {
    const onChange = vi.fn();
    const { rerender } = render(<ClockTimePicker hour={19} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "AM" }));
    expect(onChange).toHaveBeenCalledWith(7);

    rerender(<ClockTimePicker hour={7} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "PM" }));
    expect(onChange).toHaveBeenCalledWith(19);
  });

  it("steps hours with prev/next buttons and keyboard arrows within bounds", () => {
    const onChange = vi.fn();
    const { rerender } = render(<ClockTimePicker hour={7} onChange={onChange} />);

    expect(screen.getByRole("button", { name: "Previous hour" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next hour" }));
    expect(onChange).toHaveBeenCalledWith(8);

    rerender(<ClockTimePicker hour={19} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Next hour" })).toBeDisabled();

    const dial = screen.getByLabelText(/Clock dial, currently 7:00 PM/);
    fireEvent.keyDown(dial, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenCalledWith(18);
  });
});

describe("Forecast with ClockTimePicker", () => {
  it("uses the clock picker instead of a range slider and updates factor attribution", () => {
    render(<Forecast />);

    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(screen.getByTestId("clock-selected-time")).toHaveTextContent("4:00 PM");
    expect(screen.getByText("Time of Day (4:00 PM)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Select 9:00 AM" }));

    expect(screen.getByTestId("clock-selected-time")).toHaveTextContent("9:00 AM");
    expect(screen.getByText("Time of Day (9:00 AM)")).toBeInTheDocument();
  });
});
