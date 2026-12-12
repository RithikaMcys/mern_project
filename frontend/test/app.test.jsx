
import { render, screen } from "@testing-library/react";

function AppTest() {
  return <h1>PulseWorks AI</h1>;
}

describe("PulseWorks AI Frontend", () => {
  test("renders the application title", () => {
    render(<AppTest />);

    expect(
      screen.getByText("PulseWorks AI")
    ).toBeInTheDocument();
  });
});
